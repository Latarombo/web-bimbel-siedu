import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { storageConfigured } from "@/lib/storage";
import { midtransConfigured } from "@/lib/midtrans";
import { getClientIp } from "@/lib/rate-limit";
import { consumeRateLimit } from "@/lib/rate-limit-server";

// Health check untuk uptime monitor. Tanpa data sensitif, tanpa cache:
// status DB + kesiapan storage/midtrans + commit yang sedang berjalan.
// Dibatasi 30 permintaan/menit per IP supaya tidak jadi jalur gratis ke query DB.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ip = getClientIp(request.headers);
  if (!(await consumeRateLimit(`health:${ip}`, 30, 60_000)).allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { "cache-control": "no-store" } },
    );
  }

  const mulai = Date.now();
  let dbOk = false;
  try {
    await db.orm.public.PeriodePendaftaran.first();
    dbOk = true;
  } catch (err) {
    console.error("[health] db gagal", err instanceof Error ? err.message : err);
  }
  const body = {
    ok: dbOk,
    db: { ok: dbOk, ms: Date.now() - mulai },
    storage: storageConfigured(),
    midtrans: midtransConfigured(),
    uptime: Math.round(process.uptime()),
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  };
  return NextResponse.json(body, {
    status: dbOk ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
