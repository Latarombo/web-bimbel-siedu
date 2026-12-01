"use server";

import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { getLocaleDariCookie } from "@/i18n/locale";
import { buatTokenEmail } from "@/lib/email-verification";
import { sendVerificationEmail } from "@/lib/mail";
import { consumeRateLimit } from "@/lib/rate-limit-server";
import { SITE_URL } from "@/lib/metadata";

/**
 * Kirim ulang email verifikasi untuk akun yang sedang login.
 * Dibatasi 3 kali per jam per akun; akun yang sudah terverifikasi tidak dikirimi.
 */
export async function kirimUlangVerifikasiEmail(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "session" };
  const userId = Number(session.user.id);

  const rate = await consumeRateLimit(`verify_resend:${userId}`, 3, 60 * 60 * 1000);
  if (!rate.allowed) return { ok: false, error: "rate" };

  const user = await db.orm.public.User.where({ id: userId }).first();
  if (!user) return { ok: false, error: "user" };
  if (user.emailVerifiedAt) return { ok: true };

  const { token, hash, expiresAt } = buatTokenEmail();
  await db.orm.public.User.where({ id: userId }).update({
    emailVerificationTokenHash: hash,
    emailVerificationExpiresAt: expiresAt,
  });

  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "auth" });
  const result = await sendVerificationEmail({
    to: user.email,
    verifyUrl: `${SITE_URL}/${locale}/verify-email/${token}`,
    locale,
  });
  if (!result.success && !result.simulated) {
    console.error("[verifikasi] gagal kirim:", t("verifyBanner.failed"));
    return { ok: false, error: "smtp" };
  }
  return { ok: true };
}
