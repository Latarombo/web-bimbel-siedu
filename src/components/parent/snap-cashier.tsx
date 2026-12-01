"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Script from "next/script";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { mulaiPembayaran, konfirmasiManual, type PayState } from "@/app/actions/pembayaran";
import { rupiah } from "@/lib/format/format";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

export interface SnapCashierProps {
  pendaftaranId: number;
  pembayaranId: number;
  nominal: number;
  tipe: string;
  cicilanKe: number | null;
  jatuhTempo: string | null;
  batasWaktuTimeoutIso: string;
  clientKey: string;
  snapScriptUrl: string;
  midtransReady: boolean;
  finishUrl: string;
}

export function SnapCashier({
  pendaftaranId,
  pembayaranId,
  nominal,
  tipe,
  cicilanKe,
  batasWaktuTimeoutIso,
  clientKey,
  snapScriptUrl,
  midtransReady,
  finishUrl,
}: SnapCashierProps) {
  const t = useTranslations("parent");
  const [payState, formAction, isPending] = useActionState<PayState, FormData>(
    mulaiPembayaran,
    { ok: false, error: "" },
  );
  const [isAutoTransition, startTransition] = useTransition();

  const [sisaWaktu, setSisaWaktu] = useState<{ jam: number; menit: number; detik: number; expired: boolean } | null>(null);
  const [menungguBayar, setMenungguBayar] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [snapScriptState, setSnapScriptState] = useState<"loading" | "ready" | "error">("loading");
  const tokenDiproses = useRef<string | null>(null);
  const autoTriggeredRef = useRef(false);
  const loadingCashier = isPending || isAutoTransition;

  // Cek apakah snap.js sudah tersedia di window (mis. dari navigasi sebelumnya)
  useEffect(() => {
    if (!clientKey || !snapScriptUrl) {
      setSnapScriptState("error");
      return;
    }
    if (typeof window !== "undefined" && window.snap?.pay) {
      setSnapScriptState("ready");
    }
  }, [clientKey, snapScriptUrl]);

  // Otomatis panggil mulaiPembayaran & buka popup Snap saat halaman kasir siap
  useEffect(() => {
    if (!midtransReady || autoTriggeredRef.current) return;
    if (snapScriptState === "loading") return;
    if (new Date(batasWaktuTimeoutIso).getTime() <= Date.now()) return;
    autoTriggeredRef.current = true;
    startTransition(() => {
      const fd = new FormData();
      fd.set("pembayaran_id", String(pembayaranId));
      formAction(fd);
    });
  }, [midtransReady, snapScriptState, batasWaktuTimeoutIso, pembayaranId, formAction]);

  // Countdown timer 1x24 jam (BR#2)
  useEffect(() => {
    const target = new Date(batasWaktuTimeoutIso).getTime();

    function updateTimer() {
      const now = Date.now();
      const diff = target - now;
      if (diff <= 0) {
        setSisaWaktu({ jam: 0, menit: 0, detik: 0, expired: true });
        return;
      }
      const jam = Math.floor(diff / (1000 * 60 * 60));
      const menit = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const detik = Math.floor((diff % (1000 * 60)) / 1000);
      setSisaWaktu({ jam, menit, detik, expired: false });
    }

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [batasWaktuTimeoutIso]);

  // Efek memicu popup Snap begitu token berhasil diperoleh
  useEffect(() => {
    if (payState.ok && payState.token && tokenDiproses.current !== payState.token) {
      tokenDiproses.current = payState.token;

      if (window.snap?.pay) {
        window.snap.pay(payState.token, {
          onSuccess: () => {
            window.location.assign(finishUrl);
          },
          onPending: () => {
            setMenungguBayar(true);
          },
          onError: () => {
            setClientError(t("gatewayFailed"));
          },
          onClose: () => {
            // Pengguna menutup modal tanpa bayar; tetap di kasir
            setMenungguBayar(true);
          },
        });
      } else {
        // Fallback jika skrip snap.js terhalang blocker
        window.location.assign(payState.redirectUrl || payState.url);
      }
    }
  }, [payState, finishUrl]);

  const labelTipe =
    tipe === "dp"
      ? t("billTypeDp")
      : tipe === "cicilan"
        ? t("billTypeInstallment", { n: cicilanKe ?? 1 })
        : t("billTypeFull");

  return (
    <>
      {clientKey && snapScriptUrl ? (
        <Script
          src={snapScriptUrl}
          data-client-key={clientKey}
          strategy="afterInteractive"
          onLoad={() => setSnapScriptState("ready")}
          onError={() => setSnapScriptState("error")}
        />
      ) : null}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        {/* Ringkasan Nominal */}
        <div className="border-b border-slate-100 dark:border-slate-800/70 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t("totalBillWithType", { type: labelTipe })}
          </p>
          <p className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {rupiah(nominal)}
          </p>
        </div>

        {/* Timer Batas Waktu 1x24 Jam */}
        {sisaWaktu ? (
          <div className="mt-4 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/30 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-amber-900 dark:text-amber-300">{t("paymentDeadlineLabel")}</span>
              <span className="font-semibold text-amber-950 dark:text-amber-200 tabular-nums">
                {sisaWaktu.expired ? (
                  <span className="text-rose-600 dark:text-rose-400">{t("paymentTimeExpired")}</span>
                ) : (
                  `${String(sisaWaktu.jam).padStart(2, "0")}:${String(sisaWaktu.menit).padStart(2, "0")}:${String(sisaWaktu.detik).padStart(2, "0")}`
                )}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
              {t("snapDeadlineDesc")}
            </p>
          </div>
        ) : null}

        {/* Status Menunggu / Instruksi VA */}
        {menungguBayar ? (
          <div className="mt-4 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-4 text-xs text-blue-900 dark:text-blue-300">
            <p className="font-semibold">{t("pendingPaymentTitle")}</p>
            <p className="mt-1 leading-relaxed text-blue-800 dark:text-blue-300">
              {t("vaInstruction")}
            </p>
          </div>
        ) : null}

        {/* Pesan Error */}
        {(!payState.ok && payState.error) || clientError ? (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-300" role="alert">
            {clientError || (!payState.ok ? payState.error : "")}
          </div>
        ) : null}

        {/* Form Aksi Bayar */}
        <div className="mt-6">
          {midtransReady ? (
            <form action={formAction}>
              <input type="hidden" name="pembayaran_id" value={pembayaranId} />
              <Button
                type="submit"
                disabled={loadingCashier || (sisaWaktu?.expired ?? false)}
                className="w-full min-h-12 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-all shadow-sm"
              >
                {loadingCashier ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>{t("connectingCashier")}</span>
                  </span>
                ) : (
                  menungguBayar ? t("reopenCashier") : t("continueMidtrans")
                )}
              </Button>
            </form>
          ) : (
            /* Fallback Mode Dev: Konfirmasi Manual */
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-3.5 text-xs text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{t("devModeTitle")}</p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {t("devModeDesc")}
                </p>
              </div>
              <form action={konfirmasiManual}>
                <input type="hidden" name="pembayaran_id" value={pembayaranId} />
                <input type="hidden" name="pendaftaran_id" value={pendaftaranId} />
                <input type="hidden" name="redirect_to" value={finishUrl} />
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full min-h-11 rounded-lg font-medium text-xs border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40"
                >
                  {t("devSimulatePaid")}
                </Button>
              </form>
            </div>
          )}
        </div>

        {/* Garansi Keamanan & Kanal Info */}
        <div className="mt-5 border-t border-slate-100 dark:border-slate-800/70 pt-4 text-center">
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {t("officialChannels")}
          </p>
        </div>
      </div>
    </>
  );
}
