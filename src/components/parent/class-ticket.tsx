"use client";

import { useTranslations } from "next-intl";
import {
  MapPin,
  Calendar,
  User,
  GraduationCap,
  Sparkles,
  Printer,
  MessageCircle,
  ExternalLink,
  DoorOpen,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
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

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 1. TIKET MASUK KELAS (Admission Pass Style) */}
      <div className="print-doc relative overflow-hidden rounded-3xl border-2 border-blue-200 dark:border-blue-500/30 bg-white dark:bg-slate-900 shadow-md print:shadow-none print:border-slate-400 dark:print:border-slate-600">
        {/* Top Header Banner Tiket */}
        <div className="relative bg-blue-700 px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 dark:bg-slate-900/15 backdrop-blur-xs">
                <Sparkles className="size-5 text-amber-300" />
              </span>
              <div>
                <span className="text-xs font-medium text-blue-100 dark:text-blue-200">
                  {tr("ticketTitle")}
                </span>
                <h2 className="text-lg font-black tracking-tight text-white sm:text-xl">
                  {subjectName}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 border border-emerald-300/40 dark:border-emerald-500/40 px-2.5 py-1 text-xs font-bold text-emerald-200 backdrop-blur-xs">
                <ShieldCheck className="size-3.5" />
                {tr("ticketBadgeActive")}
              </span>
              <span className="hidden sm:inline-block rounded-xl bg-white/10 dark:bg-slate-900/10 px-3 py-1 font-mono text-xs font-bold tracking-wider text-white">
                {formattedRegNumber}
              </span>
            </div>
          </div>
        </div>

        {/* Isi Tiket (Grid 2 Kolom) */}
        <div className="p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
            {/* Kolom Kiri: Siswa & Pengajar */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40 p-4">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {tr("ticketStudentLabel")}
                </span>
                <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
                  {childName}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <GraduationCap className="size-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{tr("levelInline", { level: grade })}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40 p-4">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {tr("ticketTeacherLabel")}
                </span>
                <div className="mt-1 flex items-center gap-2">
                  <User className="size-4 text-blue-600 dark:text-blue-400" />
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{teacherName}</p>
                </div>
              </div>

              {/* Jadwal Pertemuan */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40 p-4">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {tr("ticketScheduleLabel")}
                </span>
                <div className="mt-2 space-y-1.5">
                  {jadwal.length > 0 ? (
                    jadwal.map((j, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        <span className="font-semibold text-blue-700 dark:text-blue-300">
                          {j.hari}
                          {j.ruangan ? (
                            <span className="ml-1.5 font-normal text-slate-500 dark:text-slate-400">
                              ({j.ruangan})
                            </span>
                          ) : null}
                        </span>
                        <span className="tabular-nums text-slate-600 dark:text-slate-400">
                          {j.mulai.slice(0, 5)} - {j.selesai.slice(0, 5)} WIB
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">-</p>
                  )}
                </div>
              </div>
            </div>

            {/* Kolom Kanan: LOKASI & RUANG KELAS (Fokus Utama Pertanyaan User) */}
            <div className="space-y-4 flex flex-col justify-between">
              {/* Highlight Ruang Kelas */}
              <div className="rounded-2xl border-2 border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 p-5 shadow-xs">
                <div className="flex items-center gap-2 text-blue-800 dark:text-blue-300">
                  <DoorOpen className="size-5 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-semibold">
                    {tr("ticketRoomLabel")}
                  </span>
                </div>
                <p className="mt-2 text-lg font-black text-blue-950 dark:text-blue-200 sm:text-xl">
                  {ruangan && ruangan.trim() !== ""
                    ? ruangan
                    : tr("ticketRoomTbd")}
                </p>
                <p className="mt-1 text-xs text-blue-700/80 dark:text-blue-300/80">
                  {tr("roomDirections")}
                </p>
              </div>

              {/* Lokasi Gedung Cabang */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40 p-4">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <MapPin className="size-4 text-rose-500" />
                  <span className="text-xs font-semibold">
                    {tr("ticketLocationLabel")}: {branchName}
                  </span>
                </div>
                <div className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {branchAddress.map((baris, idx) => (
                    <p key={idx}>{baris}</p>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-2 pt-1">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-blue-700"
                  >
                    <MapPin className="size-3" />
                    <span>{tr("ticketMapsButton")}</span>
                    <ExternalLink className="size-2.5 opacity-80" />
                  </a>
                </div>
              </div>

              {/* Sesi Perdana (jika ada) */}
              {firstSessionDate && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-4">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                    <Calendar className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold">
                      {tr("ticketFirstSessionLabel")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-emerald-950 dark:text-emerald-200">
                    {firstSessionDate}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Action Footer Tiket: Cetak & WhatsApp */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/70 pt-5 print:hidden">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span>{tr("ticketEnrollmentNumber")}:</span>
              <strong className="text-slate-900 dark:text-slate-100">{formattedRegNumber}</strong>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <Printer className="size-3.5 text-slate-500 dark:text-slate-400" />
                <span>{tr("ticketPrintButton")}</span>
              </button>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                <MessageCircle className="size-3.5" />
                <span>{tr("ticketWhatsappContact")}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PANDUAN HARI PERTAMA BELAJAR (Checklist Onboarding Referensi GO, Kumon, Brain Academy) */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 mb-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <CheckCircle2 className="size-4.5" />
          </span>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
            {tr("ticketChecklistTitle")}
          </h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm max-w-2xl mb-6">
          {tr("ticketChecklistSubtitle")}
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Langkah 1 */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-4 transition-all hover:bg-white dark:hover:bg-slate-900 hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-xs">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-xs mb-3">
              1
            </div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {tr("ticketStep1Title")}
            </h4>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {tr("ticketStep1Desc")}
            </p>
          </div>

          {/* Langkah 2 */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-4 transition-all hover:bg-white dark:hover:bg-slate-900 hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-xs">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-xs mb-3">
              2
            </div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {tr("ticketStep2Title")}
            </h4>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {tr("ticketStep2Desc")}
            </p>
          </div>

          {/* Langkah 3 */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-4 transition-all hover:bg-white dark:hover:bg-slate-900 hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-xs">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-xs mb-3">
              3
            </div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {tr("ticketStep3Title")}
            </h4>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {tr("ticketStep3Desc")}
            </p>
          </div>

          {/* Langkah 4 */}
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-4 transition-all hover:bg-white dark:hover:bg-slate-900 hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-xs">
            <div className="flex size-7 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold text-xs mb-3">
              4
            </div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {tr("ticketStep4Title")}
            </h4>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              {tr("ticketStep4Desc")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
