'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { TruncatedText } from '@/components/ui/tooltip';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { hapusPeriodeAction } from '@/app/actions/admin';
import PeriodeForm from '@/components/admin/periode-form';
import {
  AdminPageHeader,
  AdminTableShell,
  AdminSortHeader,
  AdminModal,
  AdminDeleteModal,
  RowActionIconBtn,
  type SortDir,
} from '@/components/admin/admin-table-kit';

export interface AdminPeriodRow {
  id: number;
  nama: string;
  status: string;
  tanggalMulai: string;
  tanggalMulaiLabel: string;
  tanggalSelesai: string;
  tanggalSelesaiLabel: string;
  jumlahKelas: number;
}

const ITEMS_PER_PAGE = 10;

export function AdminPeriodsView({ periods }: { periods: AdminPeriodRow[] }) {
  const router = useRouter();
  const t = useTranslations('admin');
  const tf = useTranslations('adminForms');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{
    key: 'nama' | 'status' | 'mulai' | 'selesai';
    dir: SortDir;
  } | null>({ key: 'mulai', dir: 'desc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPeriodRow | null>(null);
  const [deleting, setDeleting] = useState<AdminPeriodRow | null>(null);

  const toggleSort = (key: 'nama' | 'status' | 'mulai' | 'selesai') => {
    setSort((prev) => {
      if (prev?.key === key) {
        return prev.dir === 'asc' ? { key, dir: 'desc' } : null;
      }
      return { key, dir: 'asc' };
    });
  };

  const filtered = useMemo(() => {
    let res = [...periods];
    if (statusFilter !== 'all') {
      res = res.filter((p) => p.status === statusFilter);
    }
    const q = search.toLowerCase().trim();
    if (q) {
      res = res.filter((p) =>
        `${p.nama} ${p.status} ${p.tanggalMulaiLabel} ${p.tanggalSelesaiLabel}`
          .toLowerCase()
          .includes(q),
      );
    }
    if (sort) {
      const { key, dir } = sort;
      res.sort((a, b) => {
        let cmp = 0;
        if (key === 'nama') cmp = a.nama.localeCompare(b.nama, 'id');
        else if (key === 'status') cmp = a.status.localeCompare(b.status, 'id');
        else if (key === 'mulai') cmp = a.tanggalMulai.localeCompare(b.tanggalMulai);
        else if (key === 'selesai') cmp = a.tanggalSelesai.localeCompare(b.tanggalSelesai);
        return dir === 'asc' ? cmp : -cmp;
      });
    }
    return res;
  }, [periods, statusFilter, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const statusTone = (status: string) =>
    status === 'dibuka' ? 'emerald' : status === 'ditutup' ? 'amber' : 'slate';

  const statusLabel = (status: string) =>
    status === 'dibuka'
      ? tf('periodStatus.dibuka')
      : status === 'ditutup'
        ? tf('periodStatus.ditutup')
        : tf('periodStatus.selesai');

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t('periodsTitle')}
        description={t('periodsDesc')}
      />

      <AdminTableShell
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder={t('periodsSearch')}
        searchAriaLabel={t('periodsSearchAria')}
        tableAriaLabel={t('periodsTableAria')}
        minWidthClass="min-w-[780px]"
        totalRawCount={periods.length}
        filteredCount={filtered.length}
        currentPage={safePage}
        totalPages={totalPages}
        itemsPerPage={ITEMS_PER_PAGE}
        itemLabel={t('periodsItemLabel')}
        onPageChange={setPage}
        onResetFilters={() => {
          setSearch('');
          setStatusFilter('all');
          setPage(1);
        }}
        emptyTitle={t('periodsEmptyTitle')}
        emptyDescription={t('periodsEmptyDesc')}
        toolbarRight={
          <>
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
                { value: 'dibuka', label: tf('periodStatus.dibuka') },
                { value: 'ditutup', label: tf('periodStatus.ditutup') },
                { value: 'selesai', label: tf('periodStatus.selesai') },
              ]}
            />
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-blue-700 active:scale-[0.98] transition-all cursor-pointer"
            >
              {t('addPeriod')}
            </button>
          </>
        }
        thead={
          <tr className="border-b border-blue-200 dark:border-blue-900 bg-blue-100 dark:bg-blue-950 text-xs font-semibold text-blue-900 dark:text-blue-100">
            <th scope="col" className="sticky left-0 z-20 w-12 bg-blue-100 dark:bg-blue-950 px-4 py-3 text-center">
              {t('colNo')}
            </th>
            <th
              scope="col"
              className="sticky left-12 z-20 min-w-[200px] max-w-[280px] bg-blue-100 dark:bg-blue-950 p-0 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]"
            >
              <AdminSortHeader
                label={t('text9')}
                active={sort?.key === 'nama'}
                dir={sort?.dir}
                onClick={() => toggleSort('nama')}
              />
            </th>
            <th scope="col" className="p-0 text-center whitespace-nowrap">
              <AdminSortHeader
                label={t('text32')}
                align="center"
                active={sort?.key === 'status'}
                dir={sort?.dir}
                onClick={() => toggleSort('status')}
              />
            </th>
            <th scope="col" className="p-0 text-right whitespace-nowrap">
              <AdminSortHeader
                label={tf('periode.start')}
                align="right"
                active={sort?.key === 'mulai'}
                dir={sort?.dir}
                onClick={() => toggleSort('mulai')}
              />
            </th>
            <th scope="col" className="p-0 text-right whitespace-nowrap">
              <AdminSortHeader
                label={tf('periode.end')}
                align="right"
                active={sort?.key === 'selesai'}
                dir={sort?.dir}
                onClick={() => toggleSort('selesai')}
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
        tbody={paginated.map((p, idx) => (
          <tr
            key={p.id}
            className="group/row border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs">
              {(safePage - 1) * ITEMS_PER_PAGE + idx + 1}
            </td>
            <td className="sticky left-12 z-10 min-w-[200px] max-w-[280px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">
              <TruncatedText
                text={p.nama}
                maxWidthClass="max-w-[248px]"
                className="font-semibold text-slate-900 dark:text-slate-100"
              />
            </td>
            <td className="px-4 py-3 text-center whitespace-nowrap">
              <Badge tone={statusTone(p.status)}>{statusLabel(p.status)}</Badge>
            </td>
            <td className="px-4 py-3 text-right tabular-nums text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {p.tanggalMulaiLabel}
            </td>
            <td className="px-4 py-3 text-right tabular-nums text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {p.tanggalSelesaiLabel}
            </td>
            <td className="md:sticky md:right-0 md:z-10 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 md:border-l md:border-slate-200/80 dark:md:border-slate-800/80 md:dark:border-slate-800/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">
              <div className="flex items-center justify-end gap-1">
                <RowActionIconBtn
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                  ariaLabel={t('periodEditAria', { name: p.nama })}
                  title={t('periodEdit')}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </RowActionIconBtn>
                <RowActionIconBtn
                  onClick={() => setDeleting(p)}
                  ariaLabel={t('periodDeleteAria', { name: p.nama })}
                  title={t('periodDelete')}
                  tone="danger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </RowActionIconBtn>
              </div>
            </td>
          </tr>
        ))}
      />

      <AdminModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('editPeriodTitle', { name: editing.nama }) : t('addPeriodTitle')}
        subtitle={t('periodFormSubtitle')}
        maxWidthClass="sm:max-w-lg"
      >
        <PeriodeForm
          key={editing?.id ?? 'new-period'}
          periodeId={editing?.id}
          defaults={
            editing
              ? {
                  nama: editing.nama,
                  tanggalMulai: editing.tanggalMulai,
                  tanggalSelesai: editing.tanggalSelesai,
                  status: editing.status,
                }
              : undefined
          }
          onSuccess={() => {
            setFormOpen(false);
            router.refresh();
          }}
        />
      </AdminModal>

      <AdminDeleteModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={t('deletePeriodTitle')}
        itemName={deleting?.nama ?? ''}
        onConfirm={async () => {
          if (!deleting) return { error: t('invalidData') };
          const res = await hapusPeriodeAction(deleting.id);
          if (res.ok) router.refresh();
          return res;
        }}
      />
    </div>
  );
}
