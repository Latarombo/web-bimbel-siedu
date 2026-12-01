import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/prisma/db";
import {
  hashTokenEmail,
  sekarangIso,
  tokenKedaluwarsa,
} from "@/lib/email-verification";

// Halaman hasil verifikasi email. Token sekali pakai, berlaku 24 jam.
export const dynamic = "force-dynamic";

export const metadata = { robots: { index: false, follow: false } };

export default async function VerifyEmailPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations("auth");

  const tokenHash = hashTokenEmail(token);
  const user = await db.orm.public.User.where({
    emailVerificationTokenHash: tokenHash,
  }).first();

  let ok = false;
  if (user && !tokenKedaluwarsa(user.emailVerificationExpiresAt)) {
    await db.orm.public.User.where({ id: user.id }).update({
      emailVerifiedAt: sekarangIso(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    });
    ok = true;
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md items-center px-4 py-10">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="font-display text-xl font-bold text-slate-950 dark:text-slate-50">
          {t("verifyEmail.title")}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {ok ? t("verifyEmail.success") : t("verifyEmail.failed")}
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          {t("verifyEmail.back")}
        </Link>
      </div>
    </main>
  );
}
