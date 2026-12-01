'use client';

import { useActionState, useMemo, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, Link } from '@/i18n/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { UnderlineTabs } from '@/components/ui/underline-tabs';
import { FilterDropdown } from '@/components/ui/filter-dropdown';
import { Combobox } from '@/components/ui/combobox';
import { Field, Input, Select } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { OverflowTooltip, TruncatedText } from '@/components/ui/tooltip';
import { saveJadwalAdmin, hapusJadwalAdmin, type AdminState } from '@/app/actions/admin';
import {
  AdminPageHeader,
  AdminTableShell,
  AdminSortHeader,
  AdminModal,
  AdminDeleteModal,
  RowActionIconBtn,
  type SortDir,
} from '@/components/admin/admin-table-kit';
import { AdminCalendarView } from './admin-calendar-view';

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

export interface AdminScheduleRow {
  id: number;
  kelasId: number;
  kelasNama: string;
  kelasMapel: string;
  jenjang: string;
  guruNama: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  tempat: string;
  kuotaTerisi: number;
  kuotaMaksimum: number;
}

const initial: AdminState = {};
const ITEMS_PER_PAGE = 10;

function JadwalForm({
  jadwal,
  classOptions,
  onSuccess,
}: {
  jadwal: AdminScheduleRow | null;
  classOptions: { id: number; label: string }[];
  onSuccess: () => void;
}) {
  const [isPendingTransition, startTransition] = useTransition();
  const t = useTranslations('admin');
  const tf = useTranslations('adminForms');
  const [state, formAction, pending] = useActionState(
    async (prev: AdminState, formData: FormData) => {
      const res = await saveJadwalAdmin(prev, formData);
      if (res.ok && !res.error) onSuccess();
      return res;
    },
    initial,
  );
  const isSubmitting = pending || isPendingTransition;
  const err = (k: string) => state.fieldErrors?.[k];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => {
          formAction(formData);
        });
      }}
      className="space-y-4"
      noValidate
    >
      {jadwal ? <input type="hidden" name="jadwal_id" value={jadwal.id} /> : null}
      <Field label={t('text11')} required error={err('kelas_id')}>
        <Combobox
          name="kelas_id"
          required
          defaultValue={jadwal?.kelasId ? String(jadwal.kelasId) : ''}
          placeholder={t('classPick')}
          searchPlaceholder={t('classSearch')}
          emptyText={t('classNotFound')}
          options={classOptions.map((c) => ({
            value: String(c.id),
            label: c.label,
          }))}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('colDay')} required error={err('hari')}>
          <Select name="hari" required defaultValue={jadwal?.hari ?? 'Senin'}>
            {HARI_LIST.map((h) => (
              <option key={h} value={h}>
                {tf(`days.${h}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('startTime')} required error={err('jam_mulai')}>
          <Input type="time" name="jam_mulai" required defaultValue={jadwal?.jamMulai.slice(0, 5) ?? ''} />
        </Field>
        <Field label={t('endTime')} required error={err('jam_selesai')}>
          <Input type="time" name="jam_selesai" required defaultValue={jadwal?.jamSelesai.slice(0, 5) ?? ''} />
        </Field>
      </div>
      <Field
        label={t('colPlace')}
        hint={t('placeHint')}
        error={err('tempat')}
      >
        <Input
          name="tempat"
          maxLength={150}
          showCount
          placeholder={t('placePlaceholder')}
          defaultValue={jadwal?.tempat ?? ''}
        />
      </Field>
      {state.error ? (
        <p className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? tf('common.saving') : tf('common.save')}
        </Button>
      </div>
    </form>
  );
}

export function AdminScheduleView({
  schedules,
  classOptions,
}: {
  schedules: AdminScheduleRow[];
  classOptions: { id: number; label: string }[];
}) {
  const router = useRouter();
  const t = useTranslations('admin');
  const tf = useTranslations('adminForms');
  const [activeTab, setActiveTab] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [hariFilter, setHariFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{
    key: 'hari' | 'jamMulai' | 'jamSelesai' | 'tempat' | 'kelas';
    dir: SortDir;
  } | null>({ key: 'hari', dir: 'asc' });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminScheduleRow | null>(null);
  const [deleting, setDeleting] = useState<AdminScheduleRow | null>(null);

  const toggleSort = (key: 'hari' | 'jamMulai' | 'jamSelesai' | 'tempat' | 'kelas') => {
    setSort((prev) => {
      if (prev?.key === key) {
        return prev.dir === 'asc' ? { key, dir: 'desc' } : null;
      }
      return { key, dir: 'asc' };
    });
  };

  const filtered = useMemo(() => {
    let res = [...schedules];
    if (hariFilter !== 'all') {
      res = res.filter((s) => s.hari === hariFilter);
    }
    const q = search.toLowerCase().trim();
    if (q) {
      res = res.filter((s) =>
        `${s.hari} ${s.jamMulai} ${s.jamSelesai} ${s.tempat} ${s.kelasNama} ${s.kelasMapel} ${s.guruNama}`
          .toLowerCase()
          .includes(q),
      );
    }
    if (sort) {
      const { key, dir } = sort;
      res.sort((a, b) => {
        let cmp = 0;
        if (key === 'hari') {
          cmp =
            HARI_LIST.indexOf(a.hari as (typeof HARI_LIST)[number]) -
            HARI_LIST.indexOf(b.hari as (typeof HARI_LIST)[number]);
          if (cmp === 0) cmp = a.jamMulai.localeCompare(b.jamMulai);
        } else if (key === 'jamMulai') cmp = a.jamMulai.localeCompare(b.jamMulai);
        else if (key === 'jamSelesai') cmp = a.jamSelesai.localeCompare(b.jamSelesai);
        else if (key === 'tempat') cmp = a.tempat.localeCompare(b.tempat, 'id');
        else if (key === 'kelas') cmp = a.kelasNama.localeCompare(b.kelasNama, 'id');
        return dir === 'asc' ? cmp : -cmp;
      });
    }
    return res;
  }, [schedules, hariFilter, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t('scheduleTitle')}
        description={t('scheduleDesc')}
        noBorder
      />

      <UnderlineTabs
        tabs={[
          { id: 'table', label: t('tabScheduleList') },
          { id: 'grid', label: t('tabScheduleGrid') },
        ]}
        activeTab={activeTab}
        onChange={(val) => setActiveTab(val as 'table' | 'grid')}
        ariaLabel={t('scheduleViewAria')}
        layoutId="admin-schedule-tabs"
      />

      {activeTab === 'table' ? (
        <AdminTableShell
          searchQuery={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder={t('scheduleSearch')}
          searchAriaLabel={t('scheduleSearchAria')}
          tableAriaLabel={t('scheduleTableAria')}
          minWidthClass="min-w-[860px]"
          totalRawCount={schedules.length}
          filteredCount={filtered.length}
          currentPage={safePage}
          totalPages={totalPages}
          itemsPerPage={ITEMS_PER_PAGE}
          itemLabel={t('scheduleItemLabel')}
          onPageChange={setPage}
          onResetFilters={() => {
            setSearch('');
            setHariFilter('all');
            setPage(1);
          }}
          emptyTitle={t('scheduleEmptyTitle')}
          emptyDescription={t('scheduleEmptyDesc')}
          toolbarRight={
            <>
              <FilterDropdown
                value={hariFilter}
                onChange={(val) => {
                  setHariFilter(val);
                  setPage(1);
                }}
                size="sm"
                prefixLabel={t('dayFilter')}
                options={[
                  { value: 'all', label: t('text67') },
                  ...HARI_LIST.map((h) => ({ value: h, label: tf(`days.${h}`) })),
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
                {t('addSchedule')}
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
                className="sticky left-12 z-20 min-w-[130px] bg-blue-100 dark:bg-blue-950 p-0 border-r border-blue-200/80 dark:border-blue-900/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)]"
              >
                <AdminSortHeader
                  label={t('colDay')}
                  active={sort?.key === 'hari'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('hari')}
                />
              </th>
              <th scope="col" className="p-0 text-right whitespace-nowrap">
                <AdminSortHeader
                  label={t('startTime')}
                  align="right"
                  active={sort?.key === 'jamMulai'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('jamMulai')}
                />
              </th>
              <th scope="col" className="p-0 text-right whitespace-nowrap">
                <AdminSortHeader
                  label={t('endTime')}
                  align="right"
                  active={sort?.key === 'jamSelesai'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('jamSelesai')}
                />
              </th>
              <th scope="col" className="p-0 whitespace-nowrap">
                <AdminSortHeader
                  label={t('colPlace')}
                  active={sort?.key === 'tempat'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('tempat')}
                />
              </th>
              <th scope="col" className="p-0 whitespace-nowrap">
                <AdminSortHeader
                  label={t('colClassTeacher')}
                  active={sort?.key === 'kelas'}
                  dir={sort?.dir}
                  onClick={() => toggleSort('kelas')}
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
          tbody={paginated.map((s, idx) => (
            <tr
              key={s.id}
              className="group/row border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="sticky left-0 z-10 w-12 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 px-4 py-3 text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums text-xs">
                {(safePage - 1) * ITEMS_PER_PAGE + idx + 1}
              </td>
              <td className="sticky left-12 z-10 min-w-[130px] bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 border-r border-slate-200/80 dark:border-slate-800/80 shadow-[2px_0_5px_-2px_rgba(15,23,42,0.06)] font-semibold text-slate-900 dark:text-slate-100">
                {tf.has(`days.${s.hari}`) ? tf(`days.${s.hari}`) : s.hari}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {s.jamMulai.slice(0, 5)} WIB
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {s.jamSelesai.slice(0, 5)} WIB
              </td>
              <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 max-w-[240px]">
                <TruncatedText text={s.tempat} maxWidthClass="max-w-[220px]" />
              </td>
              <td className="px-4 py-3 text-xs max-w-[240px]">
                <OverflowTooltip content={s.kelasNama} wrapperClassName="max-w-[220px]">
                  <Link
                    href={`/admin/classes/${s.kelasId}`}
                    data-truncate
                    className="block truncate font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {s.kelasNama}
                  </Link>
                </OverflowTooltip>
                <TruncatedText
                  text={`${s.guruNama} · ${s.jenjang}`}
                  maxWidthClass="max-w-[220px]"
                  className="text-slate-500 dark:text-slate-400"
                />
              </td>
              <td className="md:sticky md:right-0 md:z-10 bg-white dark:bg-slate-900 group-hover/row:bg-slate-50/90 dark:group-hover/row:bg-slate-800/50 py-3 px-4 md:border-l md:border-slate-200/80 dark:md:border-slate-800/80 md:dark:border-slate-800/80 md:shadow-[-2px_0_5px_-2px_rgba(15,23,42,0.06)]">
                <div className="flex items-center justify-end gap-1">
                  <RowActionIconBtn
                    onClick={() => {
                      setEditing(s);
                      setFormOpen(true);
                    }}
                    ariaLabel={t('scheduleEditAria', {
                      day: tf.has(`days.${s.hari}`) ? tf(`days.${s.hari}`) : s.hari,
                      time: s.jamMulai.slice(0, 5),
                    })}
                    title={t('scheduleEdit')}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </RowActionIconBtn>
                  <RowActionIconBtn
                    onClick={() => setDeleting(s)}
                    ariaLabel={t('scheduleDeleteAria', {
                      day: tf.has(`days.${s.hari}`) ? tf(`days.${s.hari}`) : s.hari,
                      time: s.jamMulai.slice(0, 5),
                    })}
                    title={t('scheduleDelete')}
                    tone="danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </RowActionIconBtn>
                </div>
              </td>
            </tr>
          ))}
        />
      ) : (
        <AdminCalendarView
          schedules={schedules}
          classOptions={classOptions}
        />
      )}

      <AdminModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editing
            ? t('editScheduleTitle', {
                day: tf.has(`days.${editing.hari}`) ? tf(`days.${editing.hari}`) : editing.hari,
              })
            : t('addScheduleTitle')
        }
        subtitle={t('scheduleFormSubtitle')}
        maxWidthClass="sm:max-w-lg"
      >
        <JadwalForm
          key={editing?.id ?? 'new-schedule'}
          jadwal={editing}
          classOptions={classOptions}
          onSuccess={() => {
            setFormOpen(false);
            router.refresh();
          }}
        />
      </AdminModal>

      <AdminDeleteModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={t('deleteScheduleTitle')}
        itemName={
          deleting
            ? `${deleting.hari} ${deleting.jamMulai.slice(0, 5)}–${deleting.jamSelesai.slice(0, 5)} (${deleting.kelasNama})`
            : ''
        }
        onConfirm={async () => {
          if (!deleting) return { error: t('invalidData') };
          const res = await hapusJadwalAdmin(deleting.id);
          if (res.ok) router.refresh();
          return res;
        }}
      />
    </div>
  );
}
