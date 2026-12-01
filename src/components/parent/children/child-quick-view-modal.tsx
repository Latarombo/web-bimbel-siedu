'use client';

import { useState, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  X,
  Calendar,
  BookOpen,
  Phone,
  Mail,
  Lock,
  CheckCircle2,
  GraduationCap,
  Clock,
  ArrowRight,
  UserCheck,
  Sparkles,
  Pencil,
} from 'lucide-react';
import { ChildData, JENJANG_STYLES } from './types';
import { StudentAvatar } from '@/components/parent/student-avatar';
import { NativeDialog } from '@/components/common/native-dialog';
import { formatPhoneDisplay } from '@/lib/format/phone';

interface ChildQuickViewModalProps {
  child: ChildData | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (child: ChildData) => void;
}

function hitungUmur(
  tanggalLahir: string,
  t: (key: string, values?: Record<string, string | number>) => string
): string {
  try {
    const lahir = new Date(tanggalLahir);
    const now = new Date();
    let umur = now.getFullYear() - lahir.getFullYear();
    const m = now.getMonth() - lahir.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < lahir.getDate())) {
      umur--;
    }
    if (umur <= 0) return t('ageBaby');
    return t('ageYears', { age: umur });
  } catch {
    return '';
  }
}

function formatTanggal(tanggalLahir: string, locale: string): string {
  try {
    const d = new Date(tanggalLahir);
    return d.toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return tanggalLahir;
  }
}

export function ChildQuickViewModal({
  child,
  isOpen,
  onClose,
  onEdit,
}: ChildQuickViewModalProps) {
  const t = useTranslations('parent');
  const locale = useLocale();
  const isEn = locale === 'en';
  const [activeTab, setActiveTab] = useState<'overview' | 'classes'>('overview');
  const modalRef = useRef<HTMLDivElement>(null);

  // Reset tab saat child berganti atau modal dibuka
  const [prevTabSync, setPrevTabSync] = useState({ isOpen, childId: child?.id });
  if (isOpen !== prevTabSync.isOpen || child?.id !== prevTabSync.childId) {
    setPrevTabSync({ isOpen, childId: child?.id });
    if (isOpen) {
      setActiveTab('overview');
    }
  }

  if (!isOpen || !child) return null;

  const jenjangKey = (child.jenjangTerakhir?.toUpperCase() ?? 'DEFAULT') in JENJANG_STYLES
    ? (child.jenjangTerakhir?.toUpperCase() as keyof typeof JENJANG_STYLES)
    : 'DEFAULT';
  const style = JENJANG_STYLES[jenjangKey] ?? JENJANG_STYLES.DEFAULT;
  const umur = hitungUmur(child.tanggalLahir, t);

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="modal-child-name"
      className="m-auto w-full sm:max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0 shadow-2xl overflow-hidden"
    >
      {/* Modal Card */}
      <div
        ref={modalRef}
        className="relative flex max-h-[90vh] flex-col overflow-hidden bg-white dark:bg-slate-900"
      >
        {/* Header dengan background aksen Jenjang */}
        <div className="relative px-6 pt-6 pb-5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close modal' : 'Tutup jendela'}
            className="absolute top-4 right-4 grid size-8 sm:size-9 place-items-center rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-900 shadow-xs transition-all active:scale-95"
          >
            <X className="size-4.5" />
          </button>

          <div className="flex items-center gap-4 pr-10">
            <StudentAvatar
              nama={child.nama}
              jenjang={child.jenjangTerakhir}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${style.badgeBg} ${style.badgeText} ${style.badgeBorder}`}
                >
                  <BookOpen className="size-3" />
                  {child.jenjangTerakhir ?? t('text011')}
                  {child.tingkat ? ` • ${child.tingkat}` : ''}
                </span>

                {child.jumlahKelasAktif > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-500/30">
                    <GraduationCap className="size-3" />
                    {child.jumlahKelasAktif} {t('bentoActiveClasses', { count: child.jumlahKelasAktif })}
                  </span>
                ) : null}
              </div>

              <h2
                id="modal-child-name"
                className="mt-1 text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight truncate"
              >
                {child.nama}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {umur} · {formatTanggal(child.tanggalLahir, locale)}
              </p>
            </div>
          </div>

          {/* Segmented Tab Controls */}
          <div
            className="mt-5 flex rounded-xl bg-slate-100/90 dark:bg-slate-800/60 p-1 border border-slate-200/60 dark:border-slate-800/60"
            role="tablist"
            aria-label={isEn ? "Child details tabs" : "Tab detail anak"}
          >
            <button
              type="button"
              role="tab"
              id="tab-overview"
              aria-selected={activeTab === 'overview'}
              aria-controls="panel-overview"
              onClick={() => setActiveTab('overview')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                activeTab === 'overview'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <UserCheck className="size-3.5 sm:size-4" />
              {t('modalTabOverview')}
            </button>
            <button
              type="button"
              role="tab"
              id="tab-classes"
              aria-selected={activeTab === 'classes'}
              aria-controls="panel-classes"
              onClick={() => setActiveTab('classes')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                activeTab === 'classes'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <GraduationCap className="size-3.5 sm:size-4" />
              {t('modalTabClasses')}
              {child.jumlahKelasAktif > 0 && (
                <span className="ml-0.5 size-2 rounded-full bg-blue-600" />
              )}
            </button>
          </div>
        </div>

        {/* Modal Body (Scrollable) */}
        <div data-lenis-prevent className="p-6 overflow-y-auto grow space-y-5 text-slate-700 dark:text-slate-300">
          {activeTab === 'overview' ? (
            <div
              id="panel-overview"
              role="tabpanel"
              aria-labelledby="tab-overview"
              className="space-y-4"
            >
              {/* Status Keterkuncian */}
              {child.isLocked ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                  <Lock className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">{t('bentoLockedNotice')}</p>
                    <p className="text-amber-700/90 dark:text-amber-300/90 leading-relaxed">
                      {t('modalLockInfo')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t('bentoEditableNotice')}</span>
                </div>
              )}

              {/* Grid Data Biodata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Tanggal Lahir & Usia */}
                <div className="rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Calendar className="size-3.5 text-slate-600 dark:text-slate-400" />
                    <span>{t('modalDobAge')}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {formatTanggal(child.tanggalLahir, locale)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {umur}
                  </p>
                </div>

                {/* Jenjang & Tingkat */}
                <div className="rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <BookOpen className="size-3.5 text-slate-600 dark:text-slate-400" />
                    <span>{t('modalLevel')}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {child.jenjangTerakhir ?? t('text011')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {child.tingkat ?? '-'}
                  </p>
                </div>

                {/* Nomor Telepon */}
                <div className="rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Phone className="size-3.5 text-slate-600 dark:text-slate-400" />
                    <span>{t('modalPhone')}</span>
                  </div>
                  <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">
                    {formatPhoneDisplay(child.nomorTelepon, '') || (
                      <span className="text-slate-600 dark:text-slate-400 font-normal italic">
                        {t('modalNotSet')}
                      </span>
                    )}
                  </p>
                </div>

                {/* Email Notifikasi */}
                <div className="rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Mail className="size-3.5 text-slate-600 dark:text-slate-400" />
                    <span>{t('modalEmail')}</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {child.emailNotifikasi ?? (
                      <span className="text-slate-600 dark:text-slate-400 font-normal italic">
                        {t('modalNotSet')}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              id="panel-classes"
              role="tabpanel"
              aria-labelledby="tab-classes"
              className="space-y-4"
            >
              {/* Tab Kelas & Jadwal */}
              {child.jumlahKelasAktif > 0 && child.kelasAktif ? (
                <div className="space-y-4">
                  {/* Card Kelas Utama */}
                  <div className="rounded-2xl border border-blue-100 dark:border-blue-500/20 bg-blue-50/40 dark:bg-blue-500/10 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                          {child.jenjangTerakhir ?? 'Bimbel'}
                        </span>
                        <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                          {child.kelasAktif.mapel}
                        </h4>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                        {t('bentoActiveClasses', { count: child.jumlahKelasAktif })}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{t('modalTeacher')}:</span>
                      <span>{child.kelasAktif.guru}</span>
                    </div>
                  </div>

                  {/* Jadwal Belajar */}
                  {child.jadwal && child.jadwal.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Clock className="size-3.5 text-slate-600 dark:text-slate-400" />
                        {t('modalClassSchedule')}
                      </h4>
                      <div className="grid grid-cols-1 gap-2">
                        {child.jadwal.map((j, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/80 dark:bg-slate-900/40 px-3.5 py-2.5 text-xs"
                          >
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {j.hari}
                            </div>
                            <div className="font-mono text-slate-600 dark:text-slate-400">
                              {j.mulai} - {j.selesai} WIB
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Ringkasan Presensi */}
                  {child.presensi && child.presensi.total > 0 && (
                    <div className="rounded-xl border border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {t('modalAttendanceSummary')}
                        </span>
                        {child.persenHadir !== null && child.persenHadir !== undefined && (
                          <span className="text-xs font-extrabold text-blue-700 dark:text-blue-300">
                            {child.persenHadir}% {t('dashHeroKehadiran')}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-center text-xs">
                        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-500/10 py-1.5 border border-emerald-100 dark:border-emerald-500/20">
                          <span className="block font-bold text-emerald-700 dark:text-emerald-300">{child.presensi.hadir}</span>
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400">{t('text116')}</span>
                        </div>
                        <div className="rounded-lg bg-blue-50 dark:bg-blue-500/10 py-1.5 border border-blue-100 dark:border-blue-500/20">
                          <span className="block font-bold text-blue-700 dark:text-blue-300">{child.presensi.izin}</span>
                          <span className="text-[10px] text-blue-600 dark:text-blue-400">{t('text117')}</span>
                        </div>
                        <div className="rounded-lg bg-amber-50 dark:bg-amber-500/10 py-1.5 border border-amber-100 dark:border-amber-500/20">
                          <span className="block font-bold text-amber-700 dark:text-amber-300">{child.presensi.sakit}</span>
                          <span className="text-[10px] text-amber-600 dark:text-amber-400">{t('text118')}</span>
                        </div>
                        <div className="rounded-lg bg-rose-50 dark:bg-rose-500/10 py-1.5 border border-rose-100 dark:border-rose-500/20">
                          <span className="block font-bold text-rose-700 dark:text-rose-300">{child.presensi.alpa}</span>
                          <span className="text-[10px] text-rose-600 dark:text-rose-400">{t('text119')}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-8 text-center space-y-3">
                  <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <GraduationCap className="size-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      {t('modalNoClassesYet')}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                      {t('modalNoClassesYetDesc')}
                    </p>
                  </div>
                  <div className="pt-2">
                    <Link
                      href="/classes"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:text-brand-strong bg-white dark:bg-slate-900 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs hover:border-brand/40 transition-colors"
                    >
                      <Sparkles className="size-3.5 text-amber-500" />
                      {t('modalEnrollClass')}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer (Action CTAs) */}
        <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(child);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-900/40 active:scale-[0.98] transition-all cursor-pointer"
          >
            {child.isLocked ? (
              <Lock className="size-3.5 text-amber-500" />
            ) : (
              <Pencil className="size-3.5 text-brand" />
            )}
            {t('modalEditProfile')}
          </button>

          <Link
            href={`/home?anak=${child.id}`}
            className="inline-flex items-center gap-2 text-xs font-bold text-white bg-brand hover:bg-brand-strong px-4 py-2.5 rounded-lg shadow-xs active:scale-[0.98] transition-all ml-auto"
          >
            <span>{t('modalGoToDashboard')}</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </NativeDialog>
  );
}
