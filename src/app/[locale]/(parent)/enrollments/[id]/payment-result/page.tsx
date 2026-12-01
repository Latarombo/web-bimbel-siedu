import { getTranslations, getLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { redirect } from '@/i18n/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/prisma/db';
import { collect } from '@/lib/collect';
import { Card, CardPad } from '@/components/ui/card';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { rupiah, fmtTanggal } from '@/lib/format/format';
import { SITE } from '@/lib/site';
import { ringkasanRuanganJadwal } from '@/lib/format/ruangan';
import { resolveLokasiKelas } from '@/lib/kelas-konten';
import { midtransConfigured, snapStatus, isFinalStatus } from '@/lib/midtrans';
import {
    terapkanStatusMidtrans,
    tagihanBerikutinya,
} from '@/lib/services/pembayaran';
import { ClassTicket } from '@/components/parent/class-ticket';

export const dynamic = 'force-dynamic';

// C5 — Halaman kembali (finish URL Midtrans) + ringkasan status & Tiket Kelas. Webhook adalah
// sumber kebenaran; halaman ini hanya menyegarkan satu transaksi lewat lookup status ke
// gateway (webhook bisa tertunda beberapa detik). Order id diambil dari baris tagihan dan
// status hanya dari respons gateway: query string tidak boleh menentukan status apa pun.
// Lookup sekali per halaman, bukan polling.

type Props = {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ pembayaran?: string }>;
};

export default async function PaymentResultPage({
    params,
    searchParams,
}: Props) {
    const tr = await getTranslations('parent');

    function labelBerikutnya(b: { tipe: string; cicilanKe: number | null }) {
        if (b.tipe === 'cicilan') return tr('billTypeInstallment', { n: b.cicilanKe ?? 1 });
        return b.tipe === 'dp' ? tr('text077') : tr('paymentNoun');
    }

    const locale = await getLocale();
    const session = await auth();
    if (!session?.user) {
        return redirect({ href: '/login?next=/home', locale });
    }
    const { id } = await params;
    const pid = Number(id);
    if (!Number.isInteger(pid)) notFound();
    const sp = await searchParams;
    const { pembayaran } = sp;

    const [p] = await collect(
        db.orm.public.Pendaftaran.where((x) => x.id.eq(pid)).all(),
    );
    if (!p) notFound();
    const [anak] = await collect(
        db.orm.public.Anak.where((x) => x.id.eq(p.anakId)).all(),
    );
    if (!anak || anak.orangTuaId !== Number(session.user.id)) notFound();

    const pembayaranId = Number(pembayaran);
    const bills = Number.isInteger(pembayaranId)
        ? await collect(
              db.orm.public.Pembayaran.where((b) =>
                  b.pendaftaranId.eq(pid),
              ).all(),
          )
        : [];
    const bill = bills.find((b) => b.id === pembayaranId) ?? bills[0] ?? null;
    if (!bill) redirect({ href: `/enrollments/${pid}`, locale });

    // Order id HANYA dari baris tagihan yang kepemilikannya sudah dicek di atas, dan status
    // HANYA dari respons gateway. Query string (?order_id, ?transaction_status) tidak
    // menentukan apa pun: order_id sembarang bisa menyentuh tagihan keluarga lain, sedangkan
    // status kiriman klien bisa melunaskan tagihan tanpa uang berpindah.
    const orderId = bill.referensiGateway;
    if (midtransConfigured() && orderId) {
        try {
            const st = await snapStatus(orderId);
            if (st && isFinalStatus(st))
                await terapkanStatusMidtrans(orderId, st);
        } catch (e) {
            // Lookup gagal bukan akhir dunia — webhook tetap menyusul.
            console.error('[payment-result] lookup status gagal:', e);
        }
    }

    const [segar] = await collect(
        db.orm.public.Pembayaran.where((b) => b.id.eq(bill.id)).all(),
    );
    const tagihanLagi = await tagihanBerikutinya(pid);
    const [pSegar] = await collect(
        db.orm.public.Pendaftaran.where((x) => x.id.eq(pid)).all(),
    );

    const ok = segar.status === 'berhasil';
    const gagal = segar.status === 'gagal';
    const isTerdaftar = pSegar?.status === 'terdaftar';
    const label =
        segar.tipe === 'cicilan'
            ? tr('billTypeInstallment', { n: segar.cicilanKe ?? 1 })
            : segar.tipe === 'dp'
              ? tr('text045')
              : tr('text046');

    // Jika pembayaran berhasil & terdaftar, ambil detail kelas, pengajar, dan jadwal untuk ClassTicket
    const [kelasRows, jadwalRows] = isTerdaftar
        ? await Promise.all([
              collect(
                  db.orm.public.Kelas.where((k) => k.id.eq(p.kelasId)).all(),
              ),
              collect(
                  db.orm.public.JadwalItem.where((j) =>
                      j.kelasId.eq(p.kelasId),
                  ).all(),
              ),
          ])
        : [[], []];

    const kelasItem = kelasRows[0];
    const guruRows = kelasItem
        ? await collect(
              db.orm.public.User.where((u) =>
                  u.id.eq(kelasItem.guruId),
              ).all(),
          )
        : [];

    const subjectName = kelasItem?.mapel ?? tr('classFallback', { id: p.kelasId });
    const teacherName = guruRows[0]?.name ?? tr('teacherFallback');

    return (
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            {/* 1. Status Card Ringkas */}
            <Card>
                <CardPad className="text-center">
                    <p
                        className={`mx-auto grid size-12 place-items-center rounded-full text-2xl font-black ${
                            ok
                                ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : gagal
                                  ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                        aria-hidden="true"
                    >
                        {ok ? '✓' : gagal ? '✕' : '…'}
                    </p>
                    <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                        {ok
                            ? tr('text062')
                            : gagal
                              ? tr('text063')
                              : tr('text064')}
                    </h1>
                    <p className="mt-2 text-sm text-muted">
                        {label} {rupiah(Number(segar.jumlah))} {tr('text065')}{' '}
                        {anak.nama}.{' '}
                        {ok
                            ? isTerdaftar
                                ? tr('text066')
                                : tr('text067')
                            : gagal
                              ? tr('text068')
                              : tr('text069')}
                    </p>
                    <div className="mt-3 flex justify-center">
                        {ok ? (
                            <Badge tone="emerald">{tr('text070')}</Badge>
                        ) : null}
                        {gagal ? (
                            <Badge tone="red">{tr('text071')}</Badge>
                        ) : null}
                        {!ok && !gagal ? (
                            <Badge tone="amber">
                                {tr('text072')} {segar.status}
                            </Badge>
                        ) : null}
                    </div>

                    {/* Penjelasan tenang untuk tagihan cicilan berikutnya (jika ada) */}
                    {ok && isTerdaftar && tagihanLagi ? (
                        <div className="mt-5 rounded-2xl border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10 p-4 text-left max-w-lg mx-auto">
                            <div className="flex items-center gap-2">
                                <span className="size-2 rounded-full bg-blue-600 shrink-0" />
                                <p className="text-xs font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                                    {tr('nextInstallmentTitle')}
                                </p>
                            </div>
                            <p className="mt-1.5 text-xs text-blue-900 dark:text-blue-300 leading-relaxed">
                                {tr('nextInstallmentNote', {
                                    installment: labelBerikutnya(tagihanLagi),
                                    amount: rupiah(Number(tagihanLagi.jumlah)),
                                    date: tagihanLagi.jatuhTempo
                                        ? fmtTanggal(
                                              tagihanLagi.jatuhTempo,
                                              locale,
                                          )
                                        : '-',
                                })}
                            </p>
                        </div>
                    ) : null}

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                        <ButtonLink
                            href={`/enrollments/${pid}`}
                            variant="default"
                            className="min-h-10 px-5"
                        >
                            {tr('viewClassTicket')}
                        </ButtonLink>
                        <ButtonLink
                            href="/home"
                            variant="outline"
                            className="min-h-10 px-5"
                        >
                            {tr('text075')}
                        </ButtonLink>
                        {ok && tagihanLagi ? (
                            <ButtonLink
                                href={`/enrollments/${pid}`}
                                variant="ghost"
                                className="text-xs text-muted hover:text-foreground"
                            >
                                {tr('payNextInstallmentEarly', {
                                    installment: labelBerikutnya(tagihanLagi),
                                })}
                            </ButtonLink>
                        ) : null}
                    </div>
                </CardPad>
            </Card>

            {/* 2. TIKET KELAS & PANDUAN RUANGAN (Tampil saat pembayaran berhasil & terdaftar) */}
            {ok && isTerdaftar && kelasItem && (() => {
                const lokasi = resolveLokasiKelas(kelasItem);
                return (
                    <div className="pt-2">
                        <ClassTicket
                            enrollmentId={p.id}
                            childName={anak.nama}
                            subjectName={subjectName}
                            grade={kelasItem.jenjang}
                            teacherName={teacherName}
                            ruangan={ringkasanRuanganJadwal(jadwalRows, locale)}
                            branchName={lokasi.nama}
                            branchAddress={lokasi.alamatLines}
                            mapsUrl={lokasi.mapsUrl}
                            jadwal={jadwalRows.map((j) => ({
                                hari: j.hari,
                                mulai: j.jamMulai,
                                selesai: j.jamSelesai,
                                ruangan: j.tempat ?? null,
                            }))}
                        />
                    </div>
                );
            })()}

            <p className="text-center text-xs text-muted print:hidden">
                {tr('text076')} {SITE.email} / {SITE.telepon}.
            </p>
        </div>
    );
}
