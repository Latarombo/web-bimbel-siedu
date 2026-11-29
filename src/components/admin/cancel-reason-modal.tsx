'use client';

import { useState, useTransition } from 'react';
import { useRouter } from '@/i18n/navigation';
import { AdminModal } from '@/components/admin/admin-table-kit';
import {
  batalkanPembayaranAdmin,
  batalkanPendaftaranAdmin,
} from '@/app/actions/admin';
import { rupiah } from '@/lib/format/format';

export function AdminCancelReasonModal({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  warningNote,
  confirmLabel,
  pendingLabel = 'Memproses…',
  placeholder = 'Tuliskan alasan pembatalan (minimal 3 karakter)…',
  onConfirm,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  description: React.ReactNode;
  warningNote?: string;
  confirmLabel: string;
  pendingLabel?: string;
  placeholder?: string;
  onConfirm: (alasan: string) => Promise<{ ok?: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [alasan, setAlasan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setAlasan('');
      setError(null);
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = alasan.trim();
    if (clean.length < 3) {
      setError('Alasan pembatalan wajib diisi minimal 3 karakter.');
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await onConfirm(clean);
      if (res?.error) {
        setError(res.error);
      } else {
        onClose();
        router.refresh();
      }
    });
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        {warningNote ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            {warningNote}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {error}
          </div>
        ) : null}

        <div>
          <label
            htmlFor="cancel-reason-input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Alasan Pembatalan <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="cancel-reason-input"
            rows={3}
            required
            minLength={3}
            maxLength={500}
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder={placeholder}
            className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-600/20"
          />
          <p className="mt-1 text-right text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
            {alasan.trim().length}/500
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Kembali
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
          >
            {isPending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}

export function CancelEnrollmentButton({
  pendaftaranId,
  anakNama,
  kelasNama,
}: {
  pendaftaranId: number;
  anakNama: string;
  kelasNama: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
      >
        Batalkan Pendaftaran
      </button>

      <AdminCancelReasonModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Batalkan Pendaftaran"
        subtitle={`Pendaftaran #${pendaftaranId} · ${anakNama}`}
        description={
          <>
            Pendaftaran siswa <strong>{anakNama}</strong> pada kelas{' '}
            <strong>{kelasNama}</strong> akan diubah menjadi{' '}
            <strong>Dibatalkan</strong>.
          </>
        }
        warningNote="Tagihan yang masih berstatus pending akan dibatalkan otomatis (gagal) dan 1 kuota kelas akan dilepaskan."
        confirmLabel="Ya, Batalkan Pendaftaran"
        placeholder="Contoh: Permintaan wali murid pindah jadwal / pembatalan administratif"
        onConfirm={(alasan) => batalkanPendaftaranAdmin(pendaftaranId, alasan)}
      />
    </>
  );
}

export function CancelPaymentButton({
  pembayaranId,
  labelTermin,
  nominal,
  status,
}: {
  pembayaranId: number;
  labelTermin: string;
  nominal: number;
  status: 'pending' | 'berhasil';
}) {
  const [open, setOpen] = useState(false);
  const isPaid = status === 'berhasil';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/60 cursor-pointer"
      >
        {isPaid ? 'Void' : 'Batalkan'}
      </button>

      <AdminCancelReasonModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={isPaid ? 'Void Pembayaran Berhasil' : 'Batalkan Tagihan Pembayaran'}
        subtitle={`${labelTermin} · ${rupiah(nominal)}`}
        description={
          isPaid ? (
            <>
              Pembayaran <strong>{labelTermin}</strong> sebesar{' '}
              <strong>{rupiah(nominal)}</strong> yang sudah berhasil akan
              dibatalkan (status menjadi <strong>gagal</strong>).
            </>
          ) : (
            <>
              Tagihan <strong>{labelTermin}</strong> sebesar{' '}
              <strong>{rupiah(nominal)}</strong> akan dibatalkan (status menjadi{' '}
              <strong>gagal</strong>).
            </>
          )
        }
        warningNote={
          isPaid
            ? 'Nominal masuk akan berkurang dan status pendaftaran terkait akan dievaluasi ulang secara otomatis.'
            : undefined
        }
        confirmLabel={isPaid ? 'Ya, Void Pembayaran' : 'Ya, Batalkan Tagihan'}
        placeholder={
          isPaid
            ? 'Contoh: Kesalahan konfirmasi manual pada termin yang salah'
            : 'Contoh: Tagihan diganti atau dibatalkan oleh admin'
        }
        onConfirm={(alasan) => batalkanPembayaranAdmin(pembayaranId, alasan)}
      />
    </>
  );
}
