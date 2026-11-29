'use client';

import { useActionState, useMemo, useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { AdminModal } from '@/components/admin/admin-table-kit';
import { simpanRuangSesiPertemuan, type AdminState } from '@/app/actions/admin';

export interface AdminSessionRoomRow {
  jadwalItemId: number;
  tanggalPertemuan: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  defaultRoom: string | null;
  overrideRoom: string | null;
  statusSesi: string;
}

const initialState: AdminState = {};
const PAGE_SIZE = 8;

function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function RoomOverrideForm({
  kelasId,
  session,
  onSuccess,
}: {
  kelasId: number;
  session: AdminSessionRoomRow;
  onSuccess: () => void;
}) {
  const [roomValue, setRoomValue] = useState(session.overrideRoom ?? '');
  const [isPendingTransition, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(
    async (prev: AdminState, formData: FormData) => {
      const res = await simpanRuangSesiPertemuan(prev, formData);
      if (res.ok && !res.error) onSuccess();
      return res;
    },
    initialState,
  );
  const isSubmitting = pending || isPendingTransition;

  function submitRoom(nextValue: string) {
    const fd = new FormData();
    fd.set('kelas_id', String(kelasId));
    fd.set('jadwal_item_id', String(session.jadwalItemId));
    fd.set('tanggal_pertemuan', session.tanggalPertemuan);
    fd.set('tempat', nextValue);
    startTransition(() => {
      formAction(fd);
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitRoom(roomValue);
      }}
      className="space-y-4"
      noValidate
    >
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs space-y-1">
        <p className="font-semibold text-slate-900 dark:text-slate-100">
          {session.hari}, {formatTanggal(session.tanggalPertemuan)}
        </p>
        <p className="tabular-nums text-slate-500 dark:text-slate-400">
          {session.jamMulai} – {session.jamSelesai} WIB
        </p>
        <p className="text-slate-600 dark:text-slate-300">
          Ruang bawaan jadwal mingguan:{' '}
          <span className="font-semibold">
            {session.defaultRoom || 'Belum ditentukan'}
          </span>
        </p>
      </div>

      <Field
        label="Ruang Kelas Khusus Tanggal Ini"
        hint="Kosongkan untuk kembali mengikuti ruang jadwal mingguan."
      >
        <Input
          name="tempat"
          maxLength={150}
          placeholder={
            session.defaultRoom
              ? `cth. Gedung B (bawaan: ${session.defaultRoom})`
              : 'cth. Gedung B - Aula Lt. 2'
          }
          value={roomValue}
          onChange={(e) => setRoomValue(e.target.value)}
        />
      </Field>

      {state.error ? (
        <p
          className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        {session.overrideRoom ? (
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={() => {
              setRoomValue('');
              submitRoom('');
            }}
          >
            Reset ke Jadwal
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Menyimpan…' : 'Simpan Ruang Sesi'}
        </Button>
      </div>
    </form>
  );
}

export function SessionRoomOverridePanel({
  kelasId,
  sessions,
  todayStr,
}: {
  kelasId: number;
  sessions: AdminSessionRoomRow[];
  todayStr: string;
}) {
  const router = useRouter();
  const [scope, setScope] = useState<'upcoming' | 'all'>('upcoming');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminSessionRoomRow | null>(null);

  const visibleSessions = useMemo(() => {
    const base =
      scope === 'upcoming'
        ? sessions.filter((s) => s.tanggalPertemuan >= todayStr)
        : sessions;
    return base.length > 0 || scope === 'all' ? base : sessions;
  }, [sessions, scope, todayStr]);

  const totalPages = Math.max(1, Math.ceil(visibleSessions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = visibleSessions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.10),0_4px_12px_-6px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Penyesuaian Ruang per Tanggal Sesi
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Atur ruang khusus untuk tanggal pertemuan tertentu bila berbeda dari jadwal mingguan.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setScope('upcoming');
              setPage(1);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              scope === 'upcoming'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Mendatang
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setPage(1);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Semua Tanggal
          </button>
        </div>
      </div>

      {visibleSessions.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Belum ada tanggal pertemuan dalam rentang periode kelas ini.
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 font-semibold">Jadwal</th>
                  <th className="py-2.5 px-3 font-semibold">Ruang Efektif</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {paginated.map((s) => {
                  const effective = s.overrideRoom ?? s.defaultRoom;
                  return (
                    <tr
                      key={`${s.jadwalItemId}:${s.tanggalPertemuan}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 pr-3 font-medium tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatTanggal(s.tanggalPertemuan)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {s.hari}
                        </span>{' '}
                        <span className="tabular-nums text-slate-500 dark:text-slate-400">
                          {s.jamMulai}–{s.jamSelesai}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                        {effective ? (
                          <span>{effective}</span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            Belum ditentukan
                          </span>
                        )}
                        {s.overrideRoom ? (
                          <span className="ml-2 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                            (Khusus sesi ini)
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditing(s)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          {s.overrideRoom ? 'Ubah Override' : 'Atur Ruang'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                Halaman {safePage} dari {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <AdminModal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Penyesuaian Ruang Sesi Pertemuan"
        subtitle="Override ruang berlaku khusus untuk tanggal pertemuan yang dipilih."
        maxWidthClass="sm:max-w-md"
      >
        {editing ? (
          <RoomOverrideForm
            key={`${editing.jadwalItemId}:${editing.tanggalPertemuan}:${editing.overrideRoom ?? ''}`}
            kelasId={kelasId}
            session={editing}
            onSuccess={() => {
              setEditing(null);
              router.refresh();
            }}
          />
        ) : null}
      </AdminModal>
    </div>
  );
}
