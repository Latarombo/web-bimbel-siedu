import { rupiah, fmtTanggal } from "@/lib/format/format";
import { formatPhoneToWA } from "@/lib/format/phone";
import type { TranslateFn } from "@/i18n/translate";

/**
 * WhatsApp generator — teks pesan berasal dari kamus `parent` (penerima pesan
 * adalah orang tua/wali). Fungsi ini murni string builder: `t` diserahkan
 * pemanggil agar server action memakai getTranslations dan komponen client
 * memakai useTranslations tanpa memaksa fungsi jadi async.
 */

/**
 * Format nomor telepon Indonesia ke format internasional (mis. 0812... -> 62812...)
 */
export function formatPhoneNumberToWA(phone?: string | null): string {
  if (!phone) return "";
  return formatPhoneToWA(phone);
}

function greeting(t: TranslateFn, parentName?: string): string {
  const sapaan = parentName
    ? `Bapak/Ibu ${parentName}`
    : t("wa.parentFallback");
  return t("wa.greeting", { name: sapaan });
}

function waUrl(targetPhone: string, message: string): string {
  const encoded = encodeURIComponent(message);
  return targetPhone
    ? `https://wa.me/${targetPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * URL WhatsApp Generator untuk Pengingat Tagihan Pembayaran
 */
export function createBillingReminderWaLink(params: {
  phone?: string | null;
  parentName?: string;
  studentName: string;
  className: string;
  amount: number;
  dueDate?: string | null;
  paymentUrl: string;
  t: TranslateFn;
}): string {
  const targetPhone = formatPhoneNumberToWA(params.phone);
  const t = params.t;
  const jatuhTempoStr = params.dueDate
    ? fmtTanggal(params.dueDate, "id")
    : t("wa.billing.dueSoon");

  const message = [
    greeting(t, params.parentName),
    "",
    t("wa.billing.intro"),
    t("wa.billing.student", { name: params.studentName }),
    t("wa.billing.class", { name: params.className }),
    t("wa.billing.amount", { amount: rupiah(params.amount) }),
    t("wa.billing.due", { date: jatuhTempoStr }),
    "",
    t("wa.billing.payIntro"),
    params.paymentUrl,
    "",
    t("wa.billing.thanks"),
    t("wa.signOff"),
    t("wa.brand"),
  ].join("\n");

  return waUrl(targetPhone, message);
}

/**
 * URL WhatsApp Generator untuk Pembagian Materi & PR Sesi
 */
export function createSessionNotesWaLink(params: {
  phone?: string | null;
  className: string;
  sessionDate: string;
  materi: string;
  pr?: string | null;
  portalUrl?: string;
  t: TranslateFn;
}): string {
  const targetPhone = formatPhoneNumberToWA(params.phone);
  const t = params.t;

  const lines = [
    t("wa.notes.greeting", { className: params.className }),
    "",
    t("wa.notes.intro", { date: params.sessionDate }),
    "",
    t("wa.notes.topic"),
    params.materi.trim(),
  ];

  if (params.pr && params.pr.trim().length > 0) {
    lines.push("", t("wa.notes.homework"), params.pr.trim());
  }

  if (params.portalUrl) {
    lines.push("", t("wa.notes.portal"), params.portalUrl);
  }

  lines.push("", t("wa.notes.thanks"), t("wa.notes.signOff"));

  return waUrl(targetPhone, lines.join("\n"));
}

/**
 * URL WhatsApp Generator untuk Pembagian E-Rapor Siswa
 */
export function createReportCardWaLink(params: {
  phone?: string | null;
  parentName?: string;
  studentName: string;
  className: string;
  averageScore?: number | null;
  attendancePercent?: number;
  reportUrl: string;
  t: TranslateFn;
}): string {
  const targetPhone = formatPhoneNumberToWA(params.phone);
  const t = params.t;

  const lines = [
    greeting(t, params.parentName),
    "",
    t("wa.report.intro", {
      student: params.studentName,
      className: params.className,
    }),
  ];

  if (params.attendancePercent != null) {
    lines.push(t("wa.report.attendance", { percent: params.attendancePercent }));
  }
  if (params.averageScore != null) {
    lines.push(t("wa.report.average", { score: params.averageScore }));
  }

  lines.push(
    "",
    t("wa.report.download"),
    params.reportUrl,
    "",
    t("wa.report.thanks"),
    t("wa.signOff"),
    t("wa.brand"),
  );

  return waUrl(targetPhone, lines.join("\n"));
}

/**
 * URL WhatsApp Generator untuk Pembagian Kuitansi Pembayaran Sah
 */
export function createReceiptPaidWaLink(params: {
  phone?: string | null;
  parentName?: string;
  studentName: string;
  className: string;
  receiptNumber: string;
  amount: number;
  paidDate: string;
  receiptUrl: string;
  t: TranslateFn;
}): string {
  const targetPhone = formatPhoneNumberToWA(params.phone);
  const t = params.t;

  const lines = [
    greeting(t, params.parentName),
    "",
    t("wa.receipt.intro"),
    t("wa.receipt.number", { number: params.receiptNumber }),
    t("wa.receipt.student", { name: params.studentName }),
    t("wa.receipt.class", { name: params.className }),
    t("wa.receipt.amount", { amount: rupiah(params.amount) }),
    t("wa.receipt.date", { date: params.paidDate }),
    "",
    t("wa.receipt.link"),
    params.receiptUrl,
    "",
    t("wa.receipt.thanks"),
    t("wa.signOff"),
    t("wa.brand"),
  ];

  return waUrl(targetPhone, lines.join("\n"));
}
