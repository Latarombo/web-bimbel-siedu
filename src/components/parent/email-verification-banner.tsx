"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { kirimUlangVerifikasiEmail } from "@/app/actions/email-verification";

/** Bar tipis di atas konten untuk akun yang emailnya belum diverifikasi. */
export function EmailVerificationBanner({ show }: { show: boolean }) {
  const t = useTranslations("auth");
  const [status, setStatus] = useState<"idle" | "sent" | "failed">("idle");
  const [isPending, startTransition] = useTransition();

  if (!show) return null;

  const kirim = () => {
    startTransition(async () => {
      const res = await kirimUlangVerifikasiEmail();
      setStatus(res.ok ? "sent" : "failed");
    });
  };

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3">
        <span>{status === "sent" ? t("verifyBanner.sent") : t("verifyBanner.text")}</span>
        {status === "failed" ? <span>{t("verifyBanner.failed")}</span> : null}
        {status === "idle" ? (
          <button
            type="button"
            onClick={kirim}
            disabled={isPending}
            className="font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-60"
          >
            {t("verifyBanner.action")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
