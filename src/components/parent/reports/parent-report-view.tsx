'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import type { RaporDetailData } from '@/lib/rapor.ts';
import { Printer, ArrowLeft, CheckCircle2, Clock } from 'lucide-react';

interface Props {
  rapor: RaporDetailData;
  locale: string;
}

export function ParentReportView({ rapor, locale }: Props) {
  const t = useTranslations('parent');
  const isEn = locale === 'en';

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const formattedDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-800/60 py-8 px-4 sm:px-6 lg:px-8 print:bg-white dark:print:bg-slate-900 print:p-0 print:m-0">
      <div className="max-w-4xl mx-auto space-y-6 print:max-w-none print:m-0">
        {/* Top Control Bar — Hidden when printing */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs print:hidden">
          <Link
            href={`/enrollments/${rapor.pendaftaranId}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>{t('backToEnrollment')}</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="size-4" />
              <span>{t('receiptPrintPdf')}</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* OFFICIAL ACADEMIC REPORT DOCUMENT CONTAINER (A4 PRINT READY)              */}
        {/* ========================================================================= */}
        <article className="print-doc bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 shadow-sm p-8 sm:p-12 space-y-8 print:border-none print:shadow-none print:p-6 print:rounded-none">
          {/* Header Lembaga & Rapor */}
          <header className="border-b-2 border-slate-900 dark:border-slate-200 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Image
                  src="/svg/symbol_siedu.svg"
                  alt="Siedu"
                  width={44}
                  height={44}
                  className="size-11 object-contain"
                  priority
                />
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-none uppercase">
                    SIEDU LEARNING HUB
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                    {t('reportSubtitle')}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  {t('docStatus')}
                </span>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                  <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400 print:hidden" />
                  <span>{t('officiallyIssued')}</span>
                </div>
                {rapor.raporDiterbitkanPada && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                    {formattedDate(rapor.raporDiterbitkanPada)}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 text-center">
              <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight uppercase">
                {t('reportHeading')}
              </h1>
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                {t('periodLabel', { period: rapor.periodeNama })}
              </p>
            </div>
          </header>

          {/* Data Identitas Siswa & Mata Pelajaran */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800/70 p-5 text-xs sm:text-sm print:bg-transparent print:border print:border-slate-300 dark:print:border-slate-700">
            <div className="space-y-2">
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('paymentSummaryStudent')}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">: {rapor.namaSiswa}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('levelClassLabel')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  : {rapor.jenjang} {rapor.tingkat ? `(${rapor.tingkat})` : ''}
                </span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('registrationNo')}</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">: #{rapor.pendaftaranId}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('subjectLabel')}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">: {rapor.namaMapel}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('subjectTeacherLabel')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">: {rapor.namaGuru}</span>
              </div>
              <div className="flex">
                <span className="w-32 text-slate-500 dark:text-slate-400 shrink-0 font-medium">{t('parentGuardianLabel')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">: {rapor.namaWali}</span>
              </div>
            </div>
          </section>

          {/* Ringkasan Metrik Utama (Type, not tiles) */}
          <section className="grid grid-cols-2 gap-4 border-y border-slate-200 dark:border-slate-800 py-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                {t('avgGradeLabel')}
              </p>
              <p className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums mt-1">
                {rapor.rataRataNilai != null ? rapor.rataRataNilai : '-'}
                <span className="text-base sm:text-lg font-bold text-slate-400 dark:text-slate-500 font-normal"> / 100</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                {t('calculatedFrom', { count: rapor.assessments.length })}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                {t('attendancePct')}
              </p>
              <p className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums mt-1">
                {rapor.persenKehadiran != null ? `${rapor.persenKehadiran}%` : "—"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                {t('attendanceBreakdown', { present: rapor.hadir, total: rapor.totalSesi })}
                {rapor.izin > 0 ? ` · ${t('text117')}: ${rapor.izin}` : ''}
                {rapor.sakit > 0 ? ` · ${t('text118')}: ${rapor.sakit}` : ''}
                {rapor.alpa > 0 ? ` · ${t('text119')}: ${rapor.alpa}` : ''}
              </p>
            </div>
          </section>

          {/* Tabel Rincian Asesmen / Tugas */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {t('assessmentDetailTitle')}
            </h3>

            {rapor.assessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic py-3">
                {t('noAssessmentsDetail')}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">{t('columnSeq')}</th>
                      <th className="py-2.5 px-3">{t('columnAssessment')}</th>
                      <th className="py-2.5 px-3 w-28">{t('columnDate')}</th>
                      <th className="py-2.5 px-3 w-24 text-right">{t('text191')}</th>
                      <th className="py-2.5 px-3 w-24 text-right">{t('columnMax')}</th>
                      <th className="py-2.5 px-3">{t('columnNotes')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {rapor.assessments.map((a, idx) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                        <td className="py-2.5 px-3 text-center text-slate-500 dark:text-slate-400 font-medium">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{a.nama}</td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{a.tanggal}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {a.nilai != null ? a.nilai : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400 tabular-nums">{a.nilaiMaksimum}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-xs">
                          {a.catatanSiswa || a.catatanTugas || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Evaluasi Subjektif & Catatan Rapor Guru */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {t('evaluationTitle')}
            </h3>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 p-5 text-slate-800 dark:text-slate-200 text-sm leading-relaxed print:bg-transparent print:border print:border-slate-300 dark:print:border-slate-700">
              {rapor.catatanRapor ? (
                <p className="whitespace-pre-line font-medium italic">
                  &ldquo;{rapor.catatanRapor}&rdquo;
                </p>
              ) : (
                <p className="text-slate-500 dark:text-slate-400 italic">
                  {t('noTeacherComment')}
                </p>
              )}
            </div>
          </section>

          {/* Kolom Tanda Tangan Resmi Pengesahan */}
          <footer className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-8 text-center text-xs sm:text-sm">
            <div>
              <p className="text-slate-500 dark:text-slate-400">{t('acknowledges')}</p>
              <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{t('academicCoordinator')}</p>
              <div className="h-16 sm:h-20" />
              <p className="font-bold text-slate-900 dark:text-slate-100 border-t border-slate-300 dark:border-slate-700 pt-1.5 inline-block min-w-[160px]">
                {t('academicDept')}
              </p>
            </div>

            <div>
              <p className="text-slate-500 dark:text-slate-400">{t('classTeacherRole')}</p>
              <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{t('subjectTeacherRole')}</p>
              <div className="h-16 sm:h-20" />
              <p className="font-bold text-slate-900 dark:text-slate-100 border-t border-slate-300 dark:border-slate-700 pt-1.5 inline-block min-w-[160px]">
                {rapor.namaGuru}
              </p>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

export default ParentReportView;
