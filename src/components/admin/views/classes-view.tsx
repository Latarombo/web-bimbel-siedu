'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, Link } from '@/i18n/navigation';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { rupiah } from '@/lib/format/format';
import { OverflowTooltip, SimpleTooltip, TruncatedText } from '@/components/ui/tooltip';
import { hapusKelasAction } from '@/app/actions/admin';
import type { KetentuanItem } from '@/lib/kelas-konten';
import KelasForm from '@/components/admin/kelas-form';
import {
  AdminPageHeader,
  AdminTableShell,
  AdminSortHeader,
  AdminModal,
  AdminDeleteModal,
  RowActionIconBtn,
  type SortDir,
} from '@/components/admin/admin-table-kit';

export interface AdminClassRow {
  id: number;
  nama: string;
  mapel: string;
  guruId: number;
  guruNama: string;
  periodeId: number;
  periodeNama: string;
  jenjang: string;
  tingkat: string | null;
  deskripsi?: string | null;
  kuotaTerisi: number;
  kuotaMinimum: number;
  kuotaMaksimum: number;
  biayaPeriode: string;
  biayaDp: string | null;
  tenorMaksimum: number | null;
  lokasiNama?: string | null;
  lokasiAlamat?: string | null;
  lokasiLat?: string | null;
  lokasiLng?: string | null;
  lokasiMapsUrl?: string | null;
  targetPembelajaran?: string[];
  fasilitas?: KetentuanItem[];
  ketentuan?: KetentuanItem[];
  status: string;
  jadwal: {
    hari: string;
    jamMulai: string;
    jamSelesai: string;
    tempat: string | null;
  }[];
  jadwalSummary: string;
}

const ITEMS_PER_PAGE = 10;

export function AdminClassesView({
  classes,
  guruOptions,
  periodeOptions,
  initialStatusFilter = 'all',
  initialGuruId,
  initialPeriodeId,
}: {
  classes: AdminClassRow[];
  guruOptions: { id: number; nama: string }[];
  periodeOptions: { id: number; nama: string; status: string }[];
  initialStatusFilter?: string;
  initialGuruId?: number;
  initialPeriodeId?: number;
}) {
  const router = useRouter();
  const t = useTranslations('admin');
  const tf = useTranslations('adminForms');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{
    key: 'nama' | 'mapel' | 'guru' | 'kuota' | 'biaya' | 'status';
    dir: SortDir;
  } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminClassRow | null>(null);
  const [deleting, setDeleting] = useState<AdminClassRow | null>(null);

  const toggleSort = (key: 'nama' | 'mapel' | 'guru' | 'kuota' | 'biaya' | 'status') => {
    setSort((prev) => {
      if (prev?.key === key) {
        return prev.dir === 'asc' ? { key, dir: 'desc' } : null;
      }
      return { key, dir: 'asc' };
    });
  };

  const filtered = useMemo(() => {
    let res = [...classes];
    if (initialGuruId) {
      res = res.filter((c) => c.guruId === initialGuruId);
    }
    if (initialPeriodeId) {
      res = res.filter((c) => c.periodeId === initialPeriodeId);
    }
    if (statusFilter !== 'all') {
      res = res.filter((c) => c.status === statusFilter);
    }
    const q = search.toLowerCase().trim();
    if (q) {
      res = res.filter((c) =>
        `${c.nama} ${c.mapel} ${c.guruNama} ${c.jenjang} ${c.tingkat ?? ''} ${c.jadwalSummary}`
          .toLowerCase()
          .includes(q),
      );
    }
    if (sort) {
      const { key, dir } = sort;
      res.sort((a, b) => {
        let cmp = 0;
        if (key === 'nama') cmp = a.nama.localeCompare(b.nama, 'id');
        else if (key === 'mapel') cmp = a.mapel.localeCompare(b.mapel, 'id');
        else if (key === 'guru') cmp = a.guruNama.localeCompare(b.guruNama, 'id');
        else if (key === 'kuota') {
          const ratioA = a.kuotaTerisi / Math.max(a.kuotaMaksimum, 1);
          const ratioB = b.kuotaTerisi / Math.max(b.kuotaMaksimum, 1);
          cmp = ratioA !== ratioB ? ratioA - ratioB : a.kuotaTerisi - b.kuotaTerisi;
        }
        else if (key === 'biaya') cmp = Number(a.biayaPeriode) - Number(b.biayaPeriode);
        else if (key === 'status') cmp = a.status.localeCompare(b.status, 'id');
        return dir === 'asc' ? cmp : -cmp;
      });
    }
    return res;
  }, [classes, statusFilter, search, sort, initialGuruId, initialPeriodeId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (row: AdminClassRow) => {
    setEditing(row);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t('classesTitle')}
        description={t('classesDesc')}
      />

      <AdminTableShell
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder={t('classesSearch')}
        searchAriaLabel={t('classesSearchAria')}
        tableAriaLabel={t('classesTableAria')}
        minWidthClass="min-w-[980px]"
        totalRawCount={classes.length}
        filteredCount={filtered.length}
        currentPage={safePage}
        totalPages={totalPages}
        itemsPerPage={ITEMS_PER_PAGE}
        itemLabel={t('classesItemLabel')}
        onPageChange={setPage}
        onResetFilters={() => {
          setSearch('');
          setStatusFilter('all');
          setPage(1);
        }}
        emptyTitle={t('classesEmptyTitle')}
        emptyDescription={t('classesEmptyDesc')}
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
                { value: 'aktif', label: t('text68') },
                { value: 'dibatalkan', label: t('text69') },
              ]}
            />
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-blue-700 active:scale-[0.98] transition-all cursor-pointer"
            >
              {t('text35')}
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
              className="sticky left-12 z-20 min-w-[200px] max-w-[260px] bg-blue-100 dark:bg-blue-950 p-0 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]"
            >
              <AdminSortHeader
                label={tf('kelas.name')}
                active={sort?.key === 'nama'}
                dir={sort?.dir}
                onClick={() => toggleSort('nama')}
              />
            </th>
            <th scope="col" className="p-0 whitespace-nowrap">
              <AdminSortHeader
                label={t('colSubject')}
                active={sort?.key === 'mapel'}
                dir={sort?.dir}
                onClick={() => toggleSort('mapel')}
              />
            </th>
            <th scope="col" className="p-0 whitespace-nowrap">
              <AdminSortHeader
                label={t('text10')}
                active={sort?.key === 'guru'}
                dir={sort?.dir}
                onClick={() => toggleSort('guru')}
              />
            </th>
            <th scope="col" className="p-0 text-right whitespace-nowrap">
              <AdminSortHeader
                label={t('text59')}
                align="right"
                active={sort?.key === 'kuota'}
                dir={sort?.dir}
                onClick={() => toggleSort('kuota')}
              />
            </th>
            <th scope="col" className="p-0 text-right whitespace-nowrap">
              <AdminSortHeader
                label={t('text60')}
                align="right"
                active={sort?.key === 'biaya'}
                dir={sort?.dir}
                onClick={() => toggleSort('biaya')}
              />
            </th>
            <th scope="col" className="py-3 px-4 whitespace-nowrap">
              {t('text58')}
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
            <th
              scope="col"
              className="md:sticky md:right-0 md:z-20 py-3 px-4 text-right bg-blue-100 dark:bg-blue-950 md:border-l md:border-blue-200/80 dark:md:border-blue-500/30 md:dark:border-blue-900/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]"
            >
              {t('text61')}
            </th>
          </tr>
        }
        tbody={paginated.map((c, idx) => {
          const pct = Math.min(100, Math.round((c.kuotaTerisi / Math.max(c.kuotaMaksimum, 1)) * 100));
          return (
            <tr
              key={c.id}
              className="group/row border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs">
                {(safePage - 1) * ITEMS_PER_PAGE + idx + 1}
              </td>
              <td className="sticky left-12 z-10 min-w-[200px] max-w-[260px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]">
                <OverflowTooltip content={c.nama} wrapperClassName="max-w-[228px]">
                  <Link
                    href={`/admin/classes/${c.id}`}
                    data-truncate
                    className="block truncate font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400"
                  >
                    {c.nama}
                  </Link>
                </OverflowTooltip>
                <TruncatedText
                  text={`${c.jenjang}${c.tingkat ? ` · ${c.tingkat}` : ''}${c.periodeNama ? ` · ${c.periodeNama}` : ''}`}
                  maxWidthClass="max-w-[228px]"
                  className="text-xs text-slate-500 dark:text-slate-400"
                />
              </td>
              <td className="px-4 py-3 text-slate-700 dark:text-slate-300 font-medium max-w-[190px]">
                <TruncatedText text={c.mapel} maxWidthClass="max-w-[170px]" />
              </td>
              <td className="px-4 py-3 text-slate-700 dark:text-slate-300 max-w-[190px]">
                <TruncatedText text={c.guruNama} maxWidthClass="max-w-[170px]" />
              </td>
              <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {t('seatsRatio', { filled: c.kuotaTerisi, total: c.kuotaMaksimum })}
                </span>
                <span
                  className={`block text-[11px] ${
                    c.kuotaTerisi < c.kuotaMinimum
                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {c.kuotaTerisi < c.kuotaMinimum
                    ? t('awaitingMinQuota', {
                        filled: c.kuotaTerisi,
                        min: c.kuotaMinimum,
                      })
                    : c.kuotaTerisi >= c.kuotaMaksimum
                      ? t('quotaFull')
                      : t('percentFilled', { percent: pct })}
                </span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {rupiah(Number(c.biayaPeriode))}
                </span>
                {c.biayaDp ? (
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {t('depositAmount', { amount: rupiah(Number(c.biayaDp)) })}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-[220px]">
                <TruncatedText
                  text={c.jadwalSummary}
                  fallback={t('scheduleEmptyTitle')}
                  maxWidthClass="max-w-[200px]"
                />
              </td>
              <td className="px-4 py-3 text-center whitespace-nowrap">
                <Badge tone={c.status === 'aktif' ? 'emerald' : 'slate'}>
                  {c.status === 'aktif' ? t('text68') : t('text69')}
                </Badge>
              </td>
              <td className="md:sticky md:right-0 md:z-10 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 md:border-l md:border-slate-200/80 dark:md:border-slate-800/80 md:dark:border-slate-800/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">
                <div className="flex items-center justify-end gap-1">
                  <SimpleTooltip content={t('classView')}>
                    <Link
                      href={`/admin/classes/${c.id}`}
                      aria-label={t('classViewAria', { name: c.nama })}
                      className="grid size-8 place-items-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <Eye className="size-4" aria-hidden="true" />
                    </Link>
                  </SimpleTooltip>
                  <RowActionIconBtn
                    onClick={() => openEdit(c)}
                    ariaLabel={t('classEditAria', { name: c.nama })}
                    title={t('classEdit')}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </RowActionIconBtn>
                  <RowActionIconBtn
                    onClick={() => setDeleting(c)}
                    ariaLabel={t('classDeleteAria', { name: c.nama })}
                    title={t('classDelete')}
                    tone="danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </RowActionIconBtn>
                </div>
              </td>
            </tr>
          );
        })}
      />

      <AdminModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('editClassTitle', { name: editing.nama }) : t('addClassTitle')}
        subtitle={t('classFormSubtitle')}
        maxWidthClass="sm:max-w-3xl"
      >
        <KelasForm
          key={editing?.id ?? 'new-class'}
          kelasId={editing?.id}
          guruOptions={guruOptions}
          periodeOptions={periodeOptions}
          defaults={
            editing
              ? {
                  nama: editing.nama,
                  mapel: editing.mapel,
                  guruId: editing.guruId,
                  periodeId: editing.periodeId,
                  jenjang: editing.jenjang,
                  tingkat: editing.tingkat ?? '',
                  deskripsi: editing.deskripsi ?? '',
                  kuotaMaksimum: editing.kuotaMaksimum,
                  kuotaMinimum: editing.kuotaMinimum,
                  biayaPeriode: editing.biayaPeriode,
                  biayaDp: editing.biayaDp ?? '',
                  tenorMaksimum: editing.tenorMaksimum ? String(editing.tenorMaksimum) : '',
                  status: editing.status,
                  lokasiNama: editing.lokasiNama ?? '',
                  lokasiAlamat: editing.lokasiAlamat ?? '',
                  lokasiLat: editing.lokasiLat ?? '',
                  lokasiLng: editing.lokasiLng ?? '',
                  lokasiMapsUrl: editing.lokasiMapsUrl ?? '',
                  targetPembelajaran: editing.targetPembelajaran,
                  fasilitas: editing.fasilitas,
                  ketentuan: editing.ketentuan,
                }
              : undefined
          }
          defaultJadwal={
            editing
              ? editing.jadwal.map((j) => ({
                  hari: j.hari,
                  jamMulai: j.jamMulai.slice(0, 5),
                  jamSelesai: j.jamSelesai.slice(0, 5),
                  tempat: j.tempat ?? '',
                }))
              : []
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
        title={t('deleteClassTitle')}
        itemName={deleting?.nama ?? ''}
        onConfirm={async () => {
          if (!deleting) return { error: t('invalidData') };
          const res = await hapusKelasAction(deleting.id);
          if (res.ok) router.refresh();
          return res;
        }}
      />
    </div>
  );
}
