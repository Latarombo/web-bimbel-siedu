import NextAuth from 'next-auth';
import { after } from 'next/server';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import { db } from '@/prisma/db';
import { authConfig } from '@/lib/auth/auth.config';
import { prismaNextAdapter } from '@/lib/auth/auth-adapter';
import { DUMMY_BCRYPT_HASH, hasPasswordHash } from '@/lib/auth/password';
import { getClientIp } from '@/lib/rate-limit';
import { consumeRateLimit } from '@/lib/rate-limit-server';

// Google hanya aktif kalau kredensial OAuth tersedia — dev tanpa .env Google
// tetap jalan (tombol Google di UI membaca GOOGLE_ENABLED untuk fallback disabled).
const googleEnabled = Boolean(
    process.env['AUTH_GOOGLE_ID'] && process.env['AUTH_GOOGLE_SECRET'],
);

// Diagnostik sementara: Auth.js menyamarkan error callback menjadi
// "Configuration". Simpan error asli agar penyebabnya terbaca dari database.
function ringkasError(v: unknown, depth = 0): string {
    if (v instanceof Error) {
        return JSON.stringify({
            name: v.name,
            message: v.message,
            stack: v.stack?.split('\n').slice(0, 6).join('\n'),
            cause: v.cause ? ringkasError(v.cause, depth + 1) : undefined,
        });
    }
    if (v && typeof v === 'object') {
        if (depth > 3) return '[deep]';
        const out: Record<string, unknown> = Array.isArray(v) ? {} : {};
        for (const k of Object.getOwnPropertyNames(v)) {
            const val = (v as Record<string, unknown>)[k];
            if (val instanceof Error) {
                out[k] = {
                    name: val.name,
                    message: val.message,
                    cause: val.cause ? ringkasError(val.cause, depth + 1) : undefined,
                };
            } else if (val && typeof val === 'object') {
                out[k] = ringkasError(val, depth + 1);
            } else {
                out[k] = val;
            }
        }
        try {
            return JSON.stringify(out);
        } catch {
            return String(v);
        }
    }
    return String(v);
}

async function catatAuthError(error: unknown) {
    try {
        const e = error as Error & { type?: string; cause?: unknown };
        const cause = e.cause ? ringkasError(e.cause).slice(0, 6000) : null;
        await db.transaction(async (tx) => {
            await tx.execute(
                db.raw.sql`insert into auth_error_log (type, message, stack, cause)
                    values (${e.type ?? e.name ?? 'Error'}, ${e.message ?? ringkasError(error)}, ${e.stack ?? ''}, ${cause ?? ''})`
                    .affectedCount()
                    .build(),
            );
        });
    } catch {
        // logging tidak boleh memicu error baru
    }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    ...authConfig,
    logger: {
        error(error) {
            // after() menjaga function tetap hidup sampai insert selesai,
            // tanpa menunda respons Auth.js.
            try {
                after(() => catatAuthError(error));
            } catch {
                void catatAuthError(error);
            }
        },
    },
    // Adapter hanya dipakai alur OAuth (cabang credentials TIDAK menyentuh
    // adapter — diverifikasi dari @auth/core/lib/actions/callback/index.js).
    adapter: googleEnabled ? prismaNextAdapter : undefined,
    pages: {
        ...authConfig.pages,
        // User Google PERTAMA kali: sesi sudah dibuat, dialihkan ke step 2 wizard
        // registrasi (step 1 kredensial dilewati). Redirect dari callback signIn
        // TIDAK dipakai — itu terjadi sebelum sesi dibuat (user nyasar tanpa login).
        newUser: '/register/account-info',
    },
    providers: [
        Credentials({
            credentials: { email: {}, password: {} },
            async authorize(creds, request) {
                const email = String(creds?.email ?? '')
                    .trim()
                    .toLowerCase();
                const password = String(creds?.password ?? '');
                if (!email || !password) return null;

                // Batas percobaan ditegakkan di titik keputusan ini, bukan hanya di
                // server action login(), supaya jalur framework
                // POST /api/auth/callback/credentials (yang memanggil authorize
                // langsung) tidak menjadi pintu tanpa batas. Per-email yang
                // menegakkan (5 / 15 menit) mencakup semua jalur; per-IP (10 / 15
                // menit) membatasi satu klien. Tolak sebelum bcrypt supaya
                // percobaan yang diblokir tidak membakar CPU.
                const clientIp = getClientIp(
                    request?.headers ?? new Headers(),
                );
                const emailRate = await consumeRateLimit(
                    `auth_email:${email}`,
                    5,
                    15 * 60 * 1000,
                );
                const ipRate = await consumeRateLimit(
                    `auth_ip:${clientIp}`,
                    10,
                    15 * 60 * 1000,
                );
                if (!emailRate.allowed || !ipRate.allowed) return null;

                const user = await db.orm.public.User.where((u) =>
                    u.email.eq(email),
                ).first();
                const hasRealPassword = Boolean(user && hasPasswordHash(user.password));
                const targetHash =
                    user && hasRealPassword ? user.password : DUMMY_BCRYPT_HASH;
                const passwordMatches = await bcrypt.compare(password, targetHash);
                if (!user || !hasRealPassword || !passwordMatches) return null;
                // Mode keras opsional: aktifkan REQUIRE_EMAIL_VERIFICATION=true
                // untuk menolak login sebelum email diverifikasi.
                if (
                    process.env['REQUIRE_EMAIL_VERIFICATION'] === 'true' &&
                    !user.emailVerifiedAt
                )
                    return null;
                return {
                    id: String(user.id),
                    role: user.role,
                    name: user.name,
                    email: user.email,
                    tokenVersion: user.tokenVersion ?? 0,
                };
            },
        }),
        ...(googleEnabled
            ? [
                  Google({
                      clientId: process.env['AUTH_GOOGLE_ID'],
                      clientSecret: process.env['AUTH_GOOGLE_SECRET'],
                      // JANGAN diaktifkan: auto-link akun Google ke akun password existing
                      // dengan email sama = vektor takeover. Email bentrok ditolak core
                      // dengan OAuthAccountNotLinked → user diarahkan login password.
                      allowDangerousEmailAccountLinking: false,
                  }),
              ]
            : []),
    ],
    callbacks: {
        ...authConfig.callbacks,
        // Profil AdapterUser (OAuth) TIDAK membawa role — tanpa ini JWT user Google
        // tanpa role selamanya, dan proxy menendangnya bolak-balik (redirect loop).
        // Role diambil dari DB hanya saat event sign-in; decode biasa (proxy) tidak
        // menyentuh DB karena cabang `if (user)` tidak jalan.
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.ver = user.tokenVersion ?? 0;
                const withRole = user as { role?: string };
                if (withRole.role) {
                    token.role = withRole.role as
                        'admin' | 'guru' | 'orang_tua';
                } else {
                    const row = await db.orm.public.User.where({
                        id: Number(user.id),
                    }).first();
                    token.role =
                        (row?.role as 'admin' | 'guru' | 'orang_tua') ??
                        'orang_tua';
                    token.ver = row?.tokenVersion ?? 0;
                }
            } else if (token.sub) {
                // Pencabutan sesi: token hanya sah bila versinya sama dengan
                // versi di DB. Reset password menaikkan token_version, sehingga
                // semua sesi lama langsung mati pada permintaan berikutnya.
                const row = await db.orm.public.User.where({
                    id: Number(token.id ?? token.sub),
                }).first();
                if (!row || row.tokenVersion !== (token.ver ?? 0)) return null;
            }
            return token;
        },
    },
});
