import { getLocale, getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { auth } from '@/lib/auth';
import { getRaporKelas } from '@/lib/rapor';
import { ArrowLeft, Eye, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { TableActionIconLink } from '@/components/ui/table-action-button';
import { WaitingQuotaNotice } from '@/components/teacher/waiting-quota-notice';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function TeacherClassReportsPage({
    params,
}: {
    params: Promise<{ classId: string }>;
}) {
    const locale = await getLocale();
    const t = await getTranslations('teacher');
    const session = await auth();
    if (!session?.user) return redirect('/login?next=/teacher/dashboard');

    const { classId } = await params;
    const kid = Number(classId);
    if (!Number.isInteger(kid)) notFound();
    const guruId = Number(session.user.id);

    const raporData = await getRaporKelas(kid, guruId);
    if (!raporData) notFound();

    if (raporData.kelasBelumMulai) {
        return (
            <WaitingQuotaNotice
                backHref={`/teacher/classes/${kid}`}
                backLabel={t('reportListBack')}
                title={t('classDetailWaitingQuotaTitle')}
                description={t('classDetailWaitingQuotaReportDesc', {
                    filled: raporData.kuotaTerisi,
                    minimum: raporData.kuotaMinimum,
                })}
            />
        );
    }

    const totalSiswa = raporData.students.length;
    const totalDiterbitkan = raporData.students.filter(
        (s) => s.statusRapor === 'diterbitkan',
    ).length;

    const validAverages = raporData.students
        .map((s) => s.rataRataNilai)
        .filter((v): v is number => v !== null);
    const rataRataKelas =
        validAverages.length > 0
            ? Math.round(
                  validAverages.reduce((a, b) => a + b, 0) /
                      validAverages.length,
              )
            : null;

    const validKehadiran = raporData.students
        .map((s) => s.persenKehadiran)
        .filter((p): p is number => p != null);
    const rataKehadiranKelas =
        validKehadiran.length > 0
            ? Math.round(
                  validKehadiran.reduce((a, b) => a + b, 0) /
                      validKehadiran.length,
              )
            : null;

    return (
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
            {/* Top Header */}
            <div>
                <Link
                    href={`/teacher/classes/${kid}`}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                >
                    <ArrowLeft className="size-4" />
                    <span>{t('reportListBack')}</span>
                </Link>
                <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                            {t('reportListTitle', { subject: raporData.namaMapel })}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                            {raporData.jenjang}{' '}
                            {raporData.tingkat ? `· ${raporData.tingkat}` : ''}{' '}
                            {t('reportListPeriod', { period: raporData.namaPeriode })}
                        </p>
                    </div>
                </div>
            </div>

            {/* KPI Cards (KPIs are type, not tiles per CONSTRAINTS.md) */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reportListTotalStudents')}
                    </span>
                    <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-50 tabular-nums">
                        {totalSiswa}
                    </p>
                    <span className="mt-1 block text-2xs text-slate-500 dark:text-slate-400">
                        {t('reportListRegistered')}
                    </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reportListPublished')}
                    </span>
                    <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-50 tabular-nums">
                        {totalDiterbitkan}/{totalSiswa}
                    </p>
                    <span className="mt-1 block text-2xs text-slate-500 dark:text-slate-400">
                        {t('reportListPublishedDesc')}
                    </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reportListAverage')}
                    </span>
                    <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-50 tabular-nums">
                        {rataRataKelas != null ? rataRataKelas : "—"}
                    </p>
                    <span className="mt-1 block text-2xs text-slate-500 dark:text-slate-400">
                        {t('reportListAverageDesc')}
                    </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reportListAttendance')}
                    </span>
                    <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-slate-50 tabular-nums">
                        {rataKehadiranKelas != null ? `${rataKehadiranKelas}%` : "—"}
                    </p>
                    <span className="mt-1 block text-2xs text-slate-500 dark:text-slate-400">
                        {t('reportListAttendanceDesc')}
                    </span>
                </div>
            </div>

            {/* Roster Rapor Table */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                        {t('reportListTableTitle')}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('reportListTableDesc')}
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                        <thead className="bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100 border-b border-blue-200 dark:border-blue-900">
                            <tr>
                                <th className="py-3 px-4 text-center w-12">
                                    {t('classDetailTableNo')}
                                </th>
                                <th className="py-3 px-4 text-left">
                                    {t('reportListStudentName')}
                                </th>
                                <th className="py-3 px-4 text-right">
                                    {t('classDetailAttendanceColumn')}
                                </th>
                                <th className="py-3 px-4 text-right">
                                    {t('gradesViewGradedTasksColumn')}
                                </th>
                                <th className="py-3 px-4 text-right">
                                    {t('reportListAverage')}
                                </th>
                                <th className="py-3 px-4 text-center">
                                    {t('reportListStatusColumn')}
                                </th>
                                <th className="py-3 px-4 text-right">{t('actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {raporData.students.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-12 text-center text-slate-500 dark:text-slate-400"
                                    >
                                        {t('reportListEmpty')}
                                    </td>
                                </tr>
                            ) : (
                                raporData.students.map((s, idx) => (
                                    <tr
                                        key={s.pendaftaranId}
                                        className="group/row border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                                    >
                                        <td className="py-3 px-4 text-center text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                            {idx + 1}
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                                            {s.nama}
                                        </td>
                                        <td className="py-3 px-4 text-right tabular-nums text-xs sm:text-sm">
                                            <span className="font-medium text-slate-900 dark:text-slate-100">
                                                {s.totalSesi > 0 ? `${s.hadir}/${s.totalSesi}` : "—"}
                                            </span>
                                            {s.persenKehadiran != null ? (
                                                <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                                                    ({s.persenKehadiran}%)
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="py-3 px-4 text-right tabular-nums text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                                            {t('gradesViewTaskCount', { count: s.totalTugasDinilai })}
                                        </td>
                                        <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums text-sm">
                                            {s.rataRataNilai != null
                                                ? s.rataRataNilai
                                                : '—'}
                                        </td>
                                        <td className="py-3 px-4 text-center whitespace-nowrap">
                                            <Badge
                                                tone={
                                                    s.statusRapor ===
                                                    'diterbitkan'
                                                        ? 'emerald'
                                                        : s.statusRapor ===
                                                            'draf'
                                                          ? 'amber'
                                                          : 'slate'
                                                }
                                            >
                                                {s.statusRapor === 'diterbitkan'
                                                    ? t('gradesViewPublishedLabel')
                                                    : s.statusRapor === 'draf'
                                                      ? t('reportListBadgeDraft')
                                                      : t('reportListBadgeEmpty')}
                                            </Badge>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <TableActionIconLink
                                                    href={`/teacher/classes/${kid}/reports/${s.pendaftaranId}`}
                                                    ariaLabel={
                                                        s.statusRapor === 'belum_diisi'
                                                            ? t('reportListFillAria', { name: s.nama })
                                                            : t('reportListOpenAria', { name: s.nama })
                                                    }
                                                    tooltip={
                                                        s.statusRapor ===
                                                        'belum_diisi'
                                                            ? t('reportListFill')
                                                            : t('reportListOpen')
                                                    }
                                                    tone="primary"
                                                >
                                                    {s.statusRapor ===
                                                    'belum_diisi' ? (
                                                        <Pencil
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <Eye
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </TableActionIconLink>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
