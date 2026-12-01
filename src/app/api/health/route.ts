import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { storageConfigured } from "@/lib/storage";
import { midtransConfigured } from "@/lib/midtrans";

// Health check untuk uptime monitor. Tanpa data sensitif, tanpa cache:
// status DB + kesiapan storage/midtrans + commit yang sedang berjalan.
export const dynamic = "force-dynamic";

export async function GET() {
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
