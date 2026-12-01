import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { checkRateLimit, type RateLimitResult } from "@/lib/rate-limit";
/**
 * Rate limiter dengan store bersama di Postgres, supaya batas berlaku lintas
 * instance serverless (in-memory hanya per proses dan hilang saat cold start).
 *
 * Satu statement atomik: baris dibuat/di-reset bila jendelanya sudah lewat,
 * atau di-increment bila masih dalam jendela. Kalau DB sedang bermasalah,
 * limiter turun ke mode in-memory supaya autentikasi tidak ikut mati.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  try {
    const rows = await db.transaction(async (tx) =>
      collect(
        tx.query(
          db.raw.sql`
            insert into rate_limit_hits as r (key, count, expires_at)
            values (${key}, 1, now() + (${windowMs}::int * interval '1 millisecond'))
            on conflict (key) do update set
              count = case when r.expires_at <= now() then 1 else r.count + 1 end,
              expires_at = case when r.expires_at <= now() then excluded.expires_at else r.expires_at end
            returning count, expires_at::text as expires_at`
            .returnsRow({
              count: "pg/int4@1",
              expires_at: "pg/text@1",
            })
            .build(),
        ),
      ),
    );

    const row = rows[0];
    if (!row) return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };

    const allowed = row.count <= limit;
    const sisaDetik = Math.max(
      0,
      Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 1000),
    );
    return {
      allowed,
      remaining: Math.max(0, limit - row.count),
      retryAfterSeconds: allowed ? 0 : sisaDetik,
    };
  } catch (err) {
    console.error(
      "[rate-limit] store DB gagal, fallback in-memory:",
      err instanceof Error ? err.message : err,
    );
    return checkRateLimit(key, limit, windowMs);
  }
}
