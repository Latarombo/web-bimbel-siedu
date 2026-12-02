"use client";

import { useTranslations } from "next-intl";
import { SITE, MAPS_SEARCH_URL } from "@/lib/site";

export interface ClassTicketProps {
  enrollmentId: number;
  childName: string;
  subjectName: string;
  grade: string;
  teacherName: string;
  ruangan?: string | null;
  jadwal: { hari: string; mulai: string; selesai: string; ruangan?: string | null }[];
  firstSessionDate?: string | null;
  branchName?: string;
  branchAddress?: readonly string[];
  mapsUrl?: string;
  whatsappNumber?: string;
  className?: string;
}

export function ClassTicket({
  enrollmentId,
  childName,
  subjectName,
  grade,
  teacherName,
  ruangan,
  jadwal,
  firstSessionDate,
  branchName = SITE.nama,
  branchAddress = SITE.alamat,
  mapsUrl = MAPS_SEARCH_URL,
  whatsappNumber = SITE.whatsapp,
  className = "",
}: ClassTicketProps) {
  const tr = useTranslations("parent");

  const formattedRegNumber = `SIEDU-${String(enrollmentId).padStart(5, "0")}`;

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const waHref = `https://wa.me/${whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(
    tr("waTextClassTicket", {
      child: childName,
      number: formattedRegNumber,
      subject: subjectName,
    }),
  )}`;

  const steps = [
    { num: "01", title: tr("ticketStep1Title"), desc: tr("ticketStep1Desc") },
    { num: "02", title: tr("ticketStep2Title"), desc: tr("ticketStep2Desc") },
    { num: "03", title: tr("ticketStep3Title"), desc: tr("ticketStep3Desc") },
    { num: "04", title: tr("ticketStep4Title"), desc: tr("ticketStep4Desc") },
  ];

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 1. TIKET MASUK KELAS (Clean Admission Pass) */}
      <div className="print-doc overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:border-slate-400">
        {/* Header Tiket */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {tr("ticketTitle")}
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {subjectName}
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              {tr("ticketBadgeActive")}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              {formattedRegNumber}
            </span>
          </div>
        </div>

        {/* Isi Tiket (2 Kolom Hairline) */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
          {/* Kolom Kiri: Siswa, Pengajar & Jadwal */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 px-6 py-2">
            <div className="py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr("ticketStudentLabel")}
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                {childName}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {tr("levelInline", { level: grade })}
              </p>
            </div>

            <div className="py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr("ticketTeacherLabel")}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {teacherName}
              </p>
            </div>

            <div className="py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr("ticketScheduleLabel")}
              </p>
              <div className="mt-2 space-y-2">
                {jadwal.length > 0 ? (
                  jadwal.map((j, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 text-sm text-slate-800 dark:text-slate-200"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {j.hari}
                        {j.ruangan ? (
                          <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                            ({j.ruangan})
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular-nums text-xs font-medium text-slate-600 dark:text-slate-400">
                        {j.mulai.slice(0, 5)} – {j.selesai.slice(0, 5)} WIB
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">-</p>
                )}
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Ruang Kelas, Sesi Perdana & Lokasi */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 px-6 py-2">
            <div className="py-4 border-l-2 border-blue-600 dark:border-blue-400 pl-4 my-2">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                {tr("ticketRoomLabel")}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                {ruangan && ruangan.trim() !== "" ? ruangan : tr("ticketRoomTbd")}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {tr("roomDirections")}
              </p>
            </div>

            {firstSessionDate ? (
              <div className="py-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {tr("ticketFirstSessionLabel")}
                </p>
                <p className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {firstSessionDate}
                </p>
              </div>
            ) : null}

            <div className="py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr("ticketLocationLabel")}: {branchName}
              </p>
              <div className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {branchAddress.map((baris, idx) => (
                  <p key={idx}>{baris}</p>
                ))}
              </div>
              <div className="mt-3">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 sm:min-h-0 items-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {tr("ticketMapsButton")} →
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Action Footer Tiket: Cetak & WhatsApp */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 px-6 py-4 print:hidden">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{tr("ticketEnrollmentNumber")}:</span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formattedRegNumber}
            </strong>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-11 sm:min-h-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {tr("ticketPrintButton")}
            </button>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 sm:min-h-9 items-center justify-center rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              {tr("ticketWhatsappContact")}
            </a>
          </div>
        </div>
      </div>

      {/* 2. PANDUAN HARI PERTAMA BELAJAR */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          {tr("ticketChecklistTitle")}
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          {tr("ticketChecklistSubtitle")}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div
              key={step.num}
              className="border-t-2 border-slate-200 dark:border-slate-800 pt-3.5"
            >
              <span className="font-mono text-xs font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {step.num}
              </span>
              <h4 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {step.title}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
