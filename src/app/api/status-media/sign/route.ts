import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit-server";
import {
  createSignedUploadUrl,
  newStatusMediaPath,
  storageConfigured,
} from "@/lib/storage";
import { isPhotoExt } from "@/lib/status-media";

// Guru meminta izin unggah satu foto status. Byte gambar TIDAK melewati server:
// browser memakai uploadUrl untuk PUT langsung ke Supabase Storage.
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "guru") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const guruId = Number(session.user.id);

  const rate = await consumeRateLimit(`status_upload:${guruId}`, 40, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak unggahan, coba lagi nanti." },
      { status: 429 },
    );
  }

  if (!storageConfigured()) {
    return NextResponse.json(
      { error: "storage_not_configured" },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    ext?: unknown;
  } | null;
  const ext = String(body?.ext ?? "jpg").toLowerCase();
  if (!isPhotoExt(ext)) {
    return NextResponse.json({ error: "invalid_ext" }, { status: 400 });
  }

  const path = newStatusMediaPath(guruId, ext);
  const target = await createSignedUploadUrl(path);
  if (!target) {
    return NextResponse.json({ error: "sign_failed" }, { status: 502 });
  }

  return NextResponse.json({
    path,
    uploadUrl: target.uploadUrl,
    token: target.token,
  });
}
