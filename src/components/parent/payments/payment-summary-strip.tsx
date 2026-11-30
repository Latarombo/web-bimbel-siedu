"use client";

import { rupiah } from "@/lib/format/format";
import type { PaymentStats } from "./payment-types";

interface Props {
  stats: PaymentStats;
}

export function PaymentSummaryStrip({ stats }: Props) {
  const hasOverdue = stats.overdueCount > 0;
  const isUrgent =
    stats.daysUntilEarliestDue !== null && stats.daysUntilEarliestDue <= 3;

  const dueLabel = stats.earliestDueDate
    ? new Date(stats.earliestDueDate).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "-";

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {/* 1. Total Tagihan Aktif */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Total Tagihan Aktif
        </span>
        <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
          {rupiah(stats.totalPendingAmount)}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {stats.totalPendingCount} tagihan belum lunas
        </p>
      </div>

      {/* 2. Jatuh Tempo Terdekat */}
      <div
        className={`rounded-2xl border p-5 shadow-2xs ${
          hasOverdue
            ? "border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20"
            : isUrgent
              ? "border-amber-200 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/20"
              : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900"
        }`}
      >
        <span
          className={`text-xs font-semibold ${
            hasOverdue
              ? "text-rose-700 dark:text-rose-400"
              : isUrgent
                ? "text-amber-700 dark:text-amber-400"
                : "text-slate-500 dark:text-slate-400"
          }`}
        >
          Jatuh Tempo Terdekat
        </span>
        <p
          className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${
            hasOverdue
              ? "text-rose-900 dark:text-rose-200"
              : isUrgent
                ? "text-amber-900 dark:text-amber-200"
                : "text-slate-900 dark:text-slate-100"
          }`}
        >
          {hasOverdue
            ? `${stats.overdueCount} Tagihan Terlambat`
            : stats.earliestDueDate
              ? dueLabel
              : "Semua Aman"}
        </p>
        <p
          className={`mt-1 text-xs ${
            hasOverdue
              ? "font-semibold text-rose-700 dark:text-rose-400"
              : isUrgent
                ? "font-semibold text-amber-700 dark:text-amber-400"
                : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {hasOverdue
            ? "Segera selesaikan untuk menghindari pembatalan kelas"
            : isUrgent && stats.daysUntilEarliestDue !== null
              ? stats.daysUntilEarliestDue === 0
                ? "Jatuh tempo hari ini"
                : `Jatuh tempo dalam ${stats.daysUntilEarliestDue} hari lagi`
              : stats.earliestDueDate
                ? `Batas waktu: ${dueLabel}`
                : "Tidak ada tagihan mendesak saat ini"}
        </p>
      </div>

      {/* 3. Total Terbayar */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs">
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          Total Terbayar
        </span>
        <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
          {rupiah(stats.totalPaidAmount)}
        </p>
        <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
          {stats.totalPaidCount} pembayaran selesai
        </p>
      </div>
    </section>
  );
}
