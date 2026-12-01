'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Eye, Ban } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { OverflowTooltip, SimpleTooltip, TruncatedText } from '@/components/ui/tooltip';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { formatPhoneDisplay } from '@/lib/format/phone';
import { batalkanPendaftaranAdmin } from '@/app/actions/admin';
import { AdminCancelReasonModal } from '@/components/admin/cancel-reason-modal';
import {
  AdminPageHeader,
  AdminTableShell,
  AdminSortHeader,
  RowActionIconBtn,
  type SortDir,
} from '@/components/admin/admin-table-kit';

export interface AdminEnrollmentRow {
  id: number;
  orangTuaNama: string;
  orangTuaTelepon: string;
  anakNama: string;
  jenjangLabel: string;
  kelasId: number;
  kelasNama: string;
  mapelNama: string;
  metodeBayar: 'lunas' | 'dp_cicilan';
  tenorBulan: number | null;
  paymentStatusLabel: string;
  paymentStatusTone: 'emerald' | 'brand' | 'amber' | 'red' | 'slate';
  rawStatus: string;
  tanggalDaftar: string;
  tanggalDaftarLabel: string;
}

const ITEMS_PER_PAGE = 10;

export function AdminEnrollmentsView({
  enrollments,
  initialStatusFilter = 'all',
  initialKelasId,
}: {
  enrollments: AdminEnrollmentRow[];
  initialStatusFilter?: string;
  initialKelasId?: number;
}) {
  const t = useTranslations('admin');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<AdminEnrollmentRow | null>(null);
  const [sort, setSort] = useState<{
    key: 'orangTua' | 'anak' | 'kelas' | 'mapel' | 'metode' | 'status' | 'tanggal';
    dir: SortDir;
  } | null>({ key: 'tanggal', dir: 'desc' });

  const toggleSort = (
    key: 'orangTua' | 'anak' | 'kelas' | 'mapel' | 'metode' | 'status' | 'tanggal',
  ) => {
    setSort((prev) => {
      if (prev?.key === key) {
        return prev.dir === 'asc' ? { key, dir: 'desc' } : null;
      }
      return { key, dir: 'asc' };
    });
  };

  const filtered = useMemo(() => {
    let res = [...enrollments];
    if (initialKelasId) {
      res = res.filter((e) => e.kelasId === initialKelasId);
    }
    if (statusFilter === 'terdaftar') {
      res = res.filter((e) => e.rawStatus === 'terdaftar');
    } else if (statusFilter === 'menunggu_pembayaran') {
      res = res.filter((e) => e.rawStatus === 'menunggu_pembayaran');
    } else if (statusFilter === 'bermasalah') {
      res = res.filter((e) => ['tertunggak', 'dibatalkan'].includes(e.rawStatus));
    }

    const q = search.toLowerCase().trim();
    if (q) {
      res = res.filter((e) =>
        `${e.orangTuaNama} ${e.orangTuaTelepon} ${e.anakNama} ${e.kelasNama} ${e.mapelNama} ${e.paymentStatusLabel}`
          .toLowerCase()
          .includes(q),
      );
    }

    if (sort) {
      const { key, dir } = sort;
      res.sort((a, b) => {
        let cmp = 0;
        if (key === 'orangTua') cmp = a.orangTuaNama.localeCompare(b.orangTuaNama, 'id');
        else if (key === 'anak') cmp = a.anakNama.localeCompare(b.anakNama, 'id');
        else if (key === 'kelas') cmp = a.kelasNama.localeCompare(b.kelasNama, 'id');
        else if (key === 'mapel') cmp = a.mapelNama.localeCompare(b.mapelNama, 'id');
        else if (key === 'metode') cmp = a.metodeBayar.localeCompare(b.metodeBayar, 'id');
        else if (key === 'status') cmp = a.paymentStatusLabel.localeCompare(b.paymentStatusLabel, 'id');
        else if (key === 'tanggal') cmp = a.tanggalDaftar.localeCompare(b.tanggalDaftar);
        return dir === 'asc' ? cmp : -cmp;
      });
    }
    return res;
  }, [enrollments, statusFilter, search, sort, initialKelasId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t('enrollmentsTitle')}
        description={t('enrollmentsDesc')}
      />

      <AdminTableShell
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder={t('enrollmentsSearch')}
        searchAriaLabel={t('enrollmentsSearchAria')}
        tableAriaLabel={t('enrollmentsTableAria')}
        minWidthClass="min-w-[1040px]"
        totalRawCount={enrollments.length}
        filteredCount={filtered.length}
        currentPage={safePage}
        totalPages={totalPages}
        itemsPerPage={ITEMS_PER_PAGE}
        itemLabel={t('enrollmentsItemLabel')}
        onPageChange={setPage}
        onResetFilters={() => {
          setSearch('');
          setStatusFilter('all');
          setPage(1);
        }}
        emptyTitle={t('enrollmentsEmptyTitle')}
        emptyDescription={t('enrollmentsEmptyDesc')}
        toolbarRight={
          <FilterDropdown
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            size="sm"
            prefixLabel={t('statusFilter')}
            options={[
              { value: 'all', label: t('text67') },
              { value: 'terdaftar', label: t('labelPendaftaran_terdaftar') },
              { value: 'menunggu_pembayaran', label: t('enrollmentAwaitingPay') },
              { value: 'bermasalah', label: t('enrollmentProblem') },
            ]}
          />
        }
        thead={
          <tr className="border-b border-blue-200 dark:border-blue-900 bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100">
            <th scope="col" className="sticky left-0 z-20 w-12 bg-blue-100 dark:bg-blue-950 px-4 py-3 text-center">
              {t('colNo')}
            </th>
            <th
              scope="col"
              className="sticky left-12 z-20 min-w-[175px] max-w-[230px] bg-blue-100 dark:bg-blue-950 p-0 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]"
            >
              <AdminSortHeader
                label={t('parentName')}
                active={sort?.key === 'orangTua'}
                dir={sort?.dir}
                onClick={() => toggleSort('orangTua')}
              />
            </th>
            <th scope="col" className="p-0 whitespace-nowrap">
              <AdminSortHeader
                label={t('studentName')}
                active={sort?.key === 'anak'}
                dir={sort?.dir}
                onClick={() => toggleSort('anak')}
              />
            </th>
            <th scope="col" className="p-0 whitespace-nowrap">
              <AdminSortHeader
                label={t('colClassTaken')}
                active={sort?.key === 'kelas'}
                dir={sort?.dir}
                onClick={() => toggleSort('kelas')}
              />
            </th>
            <th scope="col" className="p-0 whitespace-nowrap">
              <AdminSortHeader
                label={t('colSubjectTaken')}
                active={sort?.key === 'mapel'}
                dir={sort?.dir}
                onClick={() => toggleSort('mapel')}
              />
            </th>
            <th scope="col" className="p-0 text-center whitespace-nowrap">
              <AdminSortHeader
                label={t('colPaymentMethod')}
                align="center"
                active={sort?.key === 'metode'}
                dir={sort?.dir}
                onClick={() => toggleSort('metode')}
              />
            </th>
            <th scope="col" className="p-0 text-center whitespace-nowrap">
              <AdminSortHeader
                label={t('colPaymentStatus')}
                align="center"
                active={sort?.key === 'status'}
                dir={sort?.dir}
                onClick={() => toggleSort('status')}
              />
            </th>
            <th scope="col" className="p-0 text-right whitespace-nowrap">
              <AdminSortHeader
                label={t('colRegisteredAt')}
                align="right"
                active={sort?.key === 'tanggal'}
                dir={sort?.dir}
                onClick={() => toggleSort('tanggal')}
              />
            </th>
            <th
              scope="col"
              className="md:sticky md:right-0 md:z-20 py-3 px-4 text-right bg-blue-100 dark:bg-blue-950 md:border-l md:border-blue-200/80 dark:md:border-blue-500/30 md:dark:border-blue-900/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]"
            >
              {t('text61')}
            </th>
          </tr>
        }
        tbody={paginated.map((e, idx) => (
          <tr
            key={e.id}
            className="group/row border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs">
              {(safePage - 1) * ITEMS_PER_PAGE + idx + 1}
            </td>
            <td className="sticky left-12 z-10 min-w-[175px] max-w-[230px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">
              <TruncatedText
                text={e.orangTuaNama}
                maxWidthClass="max-w-[198px]"
                className="font-semibold text-slate-900 dark:text-slate-100"
              />
              <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {formatPhoneDisplay(e.orangTuaTelepon)}
              </p>
            </td>
            <td className="px-4 py-3 max-w-[190px]">
              <TruncatedText
                text={e.anakNama}
                maxWidthClass="max-w-[170px]"
                className="font-medium text-slate-900 dark:text-slate-100"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">{e.jenjangLabel}</p>
            </td>
            <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 max-w-[220px]">
              <OverflowTooltip content={e.kelasNama} wrapperClassName="max-w-[200px]">
                <Link
                  href={`/admin/classes/${e.kelasId}`}
                  data-truncate
                  className="block truncate hover:text-blue-700 dark:hover:text-blue-400 hover:underline"
                >
                  {e.kelasNama}
                </Link>
              </OverflowTooltip>
            </td>
            <td className="px-4 py-3 text-slate-700 dark:text-slate-300 max-w-[190px]">
              <TruncatedText text={e.mapelNama} maxWidthClass="max-w-[170px]" />
            </td>
            <td className="px-4 py-3 text-center whitespace-nowrap">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {e.metodeBayar === 'dp_cicilan' ? t('labelMetode_dp_cicilan') : t('labelMetode_lunas')}
              </span>
              {e.tenorBulan ? (
                <span className="block text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {e.tenorBulan}x
                </span>
              ) : null}
            </td>
            <td className="px-4 py-3 text-center whitespace-nowrap">
              <Badge tone={e.paymentStatusTone}>{e.paymentStatusLabel}</Badge>
            </td>
            <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {e.tanggalDaftarLabel}
            </td>
            <td className="md:sticky md:right-0 md:z-10 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 md:border-l md:border-slate-200/80 dark:md:border-slate-800/80 md:dark:border-slate-800/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-end gap-1">
                <SimpleTooltip content={t('viewEnrollmentDetail')}>
                  <Link
                    href={`/admin/enrollments/${e.id}`}
                    aria-label={t('viewEnrollmentDetailAria', { name: e.anakNama })}
                    className="grid size-8 place-items-center rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Eye className="size-4" aria-hidden="true" />
                  </Link>
                </SimpleTooltip>
                {e.rawStatus !== 'dibatalkan' ? (
                  <RowActionIconBtn
                    onClick={() => setCancelling(e)}
                    ariaLabel={t('cancelEnrollmentAria', { name: e.anakNama })}
                    title={t('cancelEnrollment')}
                    tone="danger"
                  >
                    <Ban className="size-4" aria-hidden="true" />
                  </RowActionIconBtn>
                ) : null}
              </div>
            </td>
          </tr>
        ))}
      />

      <AdminCancelReasonModal
        isOpen={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title={t('cancelEnrollmentTitle')}
        subtitle={
          cancelling
            ? `Pendaftaran #${cancelling.id} · ${cancelling.anakNama} (${cancelling.kelasNama})`
            : undefined
        }
        description={
          cancelling ? (
            t.rich('cancelEnrollmentBody', {
              anak: cancelling.anakNama,
              kelas: cancelling.kelasNama,
              b: (chunks) => <strong>{chunks}</strong>,
            })
          ) : null
        }
        warningNote={t('cancelEnrollmentWarning')}
        confirmLabel={t('confirmCancelEnrollment')}
        placeholder={t('cancelEnrollmentReasonPlaceholder')}
        onConfirm={(alasan) =>
          cancelling
            ? batalkanPendaftaranAdmin(cancelling.id, alasan)
            : Promise.resolve({ error: t('enrollmentNotFound') })
        }
      />
    </div>
  );
}
