"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { rupiah } from "@/lib/format/format";
import type { EnrollmentBillingGroup, PaymentItem } from "./payment-types";
import { PaymentCardItem } from "./payment-card-item";
import { ArrowUpRight, CheckCircle, Clock } from "lucide-react";
import { StudentAvatar } from "@/components/parent/student-avatar";

interface Props {
  group: EnrollmentBillingGroup;
  onPayClick: (bill: PaymentItem) => void;
  onReceiptClick: (bill: PaymentItem) => void;
}

export function EnrollmentGroupCard({
  group,
  onPayClick,
  onReceiptClick,
}: Props) {
  const t = useTranslations("parent");
  const isInstallment = group.metodeBayar === "dp_cicilan";
  const allPaid = group.countLunas === group.countTotal && group.countTotal > 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-slate-900 shadow-xs transition-all hover:shadow-sm">
      {/* Header Grup Pendaftaran */}
      <div className="border-b border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Foto anak — StudentAvatar, komponen sama dgn halaman home */}
            <StudentAvatar
              nama={group.namaAnak}
              jenjang={group.jenjang}
              size="sm"
            />

            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 tracking-tight text-sm sm:text-base">
                  {group.namaAnak}
                </h3>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  · {group.namaMapel}
                  {group.tingkat ? ` (${group.tingkat})` : ""}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("groupMethodLabel")}{" "}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {isInstallment
                    ? t("groupMethodInstallment", { tenor: group.tenorBulan ?? "-" })
                    : t("groupMethodFull")}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/enrollments/${group.pendaftaranId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              <span>{t("text074")}</span>
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Progress Bar Cicilan */}
        {isInstallment && (
          <div className="mt-3.5 pt-3 border-t border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                {allPaid ? (
                  <CheckCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Clock className="size-3.5 text-blue-600 dark:text-blue-400" />
                )}
                <span>
                  {t("groupPaymentProgress", {
                    done: group.countLunas,
                    total: group.countTotal,
                  })}
                </span>
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {group.percentLunas}% ({rupiah(group.totalLunas)} / {rupiah(group.totalBiaya)})
              </span>
            </div>
            {/* Progress Track */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700/60">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  allPaid ? "bg-emerald-500" : "bg-blue-600"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, group.percentLunas))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bill Items List */}
      <div className="p-4 sm:p-6 space-y-3">
        {group.tagihan.map((bill) => (
          <PaymentCardItem
            key={bill.id}
            bill={bill}
            onPayClick={onPayClick}
            onReceiptClick={onReceiptClick}
          />
        ))}
      </div>
    </div>
  );
}
