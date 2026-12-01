import { getLocale, getTranslations } from 'next-intl/server';
import { Link, redirect, getPathname } from '@/i18n/navigation';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/prisma/db';
import { collect } from '@/lib/collect';
import { rupiah } from '@/lib/format/format';
import { formatPhoneDisplay } from '@/lib/format/phone';
import { ringkasanRuanganJadwal } from '@/lib/format/ruangan';
import { resolveLokasiKelas } from '@/lib/kelas-konten';
import { rencanakanSesi } from '@/lib/rencana-sesi';
import { Badge } from '@/components/ui/badge';
import { SessionRoomOverridePanel, type AdminSessionRoomRow } from '@/components/admin/session-room-override';
import { ButtonLink } from '@/components/ui/button';
import {
    StatusBadge,
    type StatusPendaftaran,
} from '@/components/common/status-badge';
import {
    DataTable,
    type TableColumn,
    type TableRowData,
} from '@/components/ui/data-table';
import {
    PageShell,
    PageHeader,
    Panel,
    FilterTabs,
} from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function AdminClassDetail({
    params,
    searchParams,
}: {
    params: Promise<{ classId: string }>;
    searchParams: Promise<{ tab?: string }>;
}) {
    const locale = await getLocale();
    const t = await getTranslations('admin');
    const tf = await getTranslations('adminForms');
    const labelKelas = (value: string) =>
        t.has(`labelKelas_${value}`)
            ? t(`labelKelas_${value}`)
            : value.replaceAll('_', ' ');
    const labelMetode = (value: string) =>
        t.has(`labelMetode_${value}`)
            ? t(`labelMetode_${value}`)
            : value.replaceAll('_', ' ');
    const dayLabel = (day: string) =>
        locale === 'en' && t.has(`day_${day.toLowerCase()}`)
            ? t(`day_${day.toLowerCase()}`)
            : day;
    const fmtTanggal = (iso: string) =>
        new Date(iso).toLocaleDateString(locale === 'en' ? 'en-GB' : 'id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Jakarta',
        });

    const session = await auth();
    if (!session?.user) {
        return redirect({
            href: {
                pathname: '/login',
                query: {
                    next: getPathname({ href: '/admin/classes', locale }),
                },
            },
            locale,
        });
    }

    const { classId } = await params;
    const { tab = 'roster' } = await searchParams;
    const kId = Number(classId);
    if (!Number.isInteger(kId) || kId <= 0) notFound();

    const [
        kelasArr,
        guruAll,
        periodeAll,
        jadwalAll,
        pendaftaranAll,
        anakAll,
        usersAll,
        pembayaranAll,
        presensiAll,
        sesiAll,
    ] = await Promise.all([
        collect(db.orm.public.Kelas.where((k) => k.id.eq(kId)).all()),
        collect(db.orm.public.User.where((u) => u.role.eq('guru')).all()),
        collect(db.orm.public.PeriodePendaftaran.all()),
        collect(db.orm.public.JadwalItem.where((j) => j.kelasId.eq(kId)).all()),
        collect(
            db.orm.public.Pendaftaran.where((p) => p.kelasId.eq(kId)).all(),
        ),
        collect(db.orm.public.Anak.all()),
        collect(db.orm.public.User.all()),
        collect(db.orm.public.Pembayaran.all()),
        collect(db.orm.public.Presensi.all()),
        collect(db.orm.public.SesiPertemuan.all()),
    ]);

    const kelas = kelasArr[0];
    if (!kelas) notFound();

    const guru = guruAll.find((g) => g.id === kelas.guruId);
    const periode = periodeAll.find((p) => p.id === kelas.periodeId);

    const anakById = new Map(anakAll.map((a) => [a.id, a]));
    const userById = new Map(usersAll.map((u) => [u.id, u]));

    // Roster pendaftaran di kelas ini
    const pendaftaranIds = new Set(pendaftaranAll.map((p) => p.id));
    const tagihanKelas = pembayaranAll.filter((b) =>
        pendaftaranIds.has(b.pendaftaranId),
    );
    const presensiKelas = presensiAll.filter((pr) =>
        pendaftaranIds.has(pr.pendaftaranId),
    );

    const terisi = kelas.kuotaTerisi;
    const pctKuota = Math.min(
        100,
        Math.round((terisi / Math.max(kelas.kuotaMaksimum, 1)) * 100),
    );

    // Data Roster Siswa
    const rosterColumns: TableColumn[] = [
        { key: 'anak', header: t('text117') },
        { key: 'wali', header: t('text30') },
        { key: 'metode', header: t('text118'), align: 'center' },
        { key: 'pembayaran', header: t('text18'), align: 'right' },
        { key: 'status', header: t('text32'), align: 'center' },
        { key: 'tanggal', header: t('text120'), align: 'right' },
    ];

    const rosterRows: TableRowData[] = pendaftaranAll
        .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => {
            const a = anakById.get(p.anakId);
            const wali = a ? userById.get(a.orangTuaId) : undefined;
            const tagihanSiswa = tagihanKelas.filter(
                (b) => b.pendaftaranId === p.id,
            );
            const tagihanBerhasil = tagihanSiswa.filter(
                (b) => b.status === 'berhasil',
            );
            const totalBayar = tagihanBerhasil.reduce(
                (sum, b) => sum + Number(b.jumlah),
                0,
            );

            const anakNama = a?.nama ?? `Siswa #${p.anakId}`;
            const waliNama = wali?.name ?? '-';

            return {
                id: p.id,
                values: {
                    anak: `${anakNama} ${a?.jenjangTerakhir ?? ''}`,
                    wali: `${waliNama} ${formatPhoneDisplay(wali?.nomorTelepon, '')}`,
                    metode: p.metodeBayar,
                    pembayaran: totalBayar,
                    status: p.status,
                    tanggal: p.createdAt,
                },
                cells: {
                    anak: (
                        <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {anakNama}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {a?.jenjangTerakhir ?? p.jenjangSaatDaftar}
                                {a?.tingkat ? ` · ${a.tingkat}` : ''}
                            </p>
                        </div>
                    ),
                    wali: (
                        <div>
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {waliNama}
                            </p>
                            <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                {formatPhoneDisplay(wali?.nomorTelepon)}
                            </p>
                        </div>
                    ),
                    metode: (
                        <div className="text-center">
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {labelMetode(p.metodeBayar)}
                            </span>
                            {p.tenorBulan ? (
                                <span className="block text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                    {t('installmentShort', { count: p.tenorBulan })}
                                </span>
                            ) : null}
                        </div>
                    ),
                    pembayaran: (
                        <div className="text-right">
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {rupiah(totalBayar)}
                            </span>
                            <span className="block text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                {t('invoicesRatio', {
                                    paid: tagihanBerhasil.length,
                                    total: tagihanSiswa.length,
                                })}
                            </span>
                        </div>
                    ),
                    status: (
                        <StatusBadge status={p.status as StatusPendaftaran} />
                    ),
                    tanggal: (
                        <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                            {fmtTanggal(p.createdAt)}
                        </span>
                    ),
                },
            };
        });

    // Rekap Presensi
    const totalPresensi = presensiKelas.length;
    const countHadir = presensiKelas.filter((x) => x.status === 'hadir').length;
    const countIzin = presensiKelas.filter((x) => x.status === 'izin').length;
    const countSakit = presensiKelas.filter((x) => x.status === 'sakit').length;
    const countAlpa = presensiKelas.filter((x) => x.status === 'alpa').length;

    const jadwalSorted = jadwalAll.toSorted(
        (a, b) =>
            a.hari.localeCompare(b.hari) ||
            a.jamMulai.localeCompare(b.jamMulai),
    );

    const mapelNama = kelas.nama || kelas.mapel || `Kelas #${kelas.id}`;
    const ruanganRingkasan = ringkasanRuanganJadwal(jadwalAll, locale);

    const jadwalById = new Map(jadwalAll.map((j) => [j.id, j]));
    const sesiKelas = sesiAll.filter((s) => jadwalById.has(s.jadwalItemId));
    const plannedSessions =
        periode && jadwalAll.length > 0
            ? rencanakanSesi(
                  periode.tanggalMulai,
                  periode.tanggalSelesai,
                  jadwalAll.map((j) => ({
                      id: j.id,
                      hari: j.hari,
                      jamMulai: j.jamMulai,
                      jamSelesai: j.jamSelesai,
                  })),
                  sesiKelas.map((s) => ({
                      jadwalItemId: s.jadwalItemId,
                      tanggalPertemuan: s.tanggalPertemuan,
                  })),
              )
            : [];
    const sessionRoomRows: AdminSessionRoomRow[] = [
        ...sesiKelas.map((s) => {
            const slot = jadwalById.get(s.jadwalItemId);
            return {
                jadwalItemId: s.jadwalItemId,
                tanggalPertemuan: s.tanggalPertemuan,
                hari: slot ? dayLabel(slot.hari) : '-',
                jamMulai: s.jamMulai.slice(0, 5),
                jamSelesai: s.jamSelesai.slice(0, 5),
                defaultRoom: slot?.tempat ?? null,
                overrideRoom: s.tempat ?? null,
                statusSesi: s.statusSesi,
            };
        }),
        ...plannedSessions.map((p) => {
            const slot = jadwalById.get(p.jadwalItemId);
            return {
                jadwalItemId: p.jadwalItemId,
                tanggalPertemuan: p.tanggalPertemuan,
                hari: slot ? dayLabel(slot.hari) : '-',
                jamMulai: p.jamMulai.slice(0, 5),
                jamSelesai: p.jamSelesai.slice(0, 5),
                defaultRoom: slot?.tempat ?? null,
                overrideRoom: null,
                statusSesi: 'terjadwal',
            };
        }),
    ].sort(
        (a, b) =>
            a.tanggalPertemuan.localeCompare(b.tanggalPertemuan) ||
            a.jamMulai.localeCompare(b.jamMulai),
    );
    const todayWib = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Jakarta',
    });

    return (
        <PageShell wide>
            <PageHeader
                backHref="/admin/classes"
                title={`${mapelNama} - ${kelas.jenjang}${kelas.tingkat ? ` · ${kelas.tingkat}` : ''}`}
                desc={t('classDetailDesc', {
                    teacher: guru?.name ?? '-',
                    room: ruanganRingkasan || t('roomNotSet'),
                })}
                meta={t('seatsFilled', {
                    filled: terisi,
                    total: kelas.kuotaMaksimum,
                })}
            >
                <div className="flex items-center gap-2">
                    <Badge
                        tone={kelas.status === 'aktif' ? 'emerald' : 'slate'}
                    >
                        {labelKelas(kelas.status)}
                    </Badge>
                    <ButtonLink
                        href={getPathname({
                            href: `/admin/classes/${kelas.id}/edit`,
                            locale,
                        })}
                        variant="secondary"
                    >
                        {t('text63')}
                    </ButtonLink>
                </div>
            </PageHeader>

            <div className="mt-5">
                <FilterTabs
                    label={t('classTabsAria')}
                    tabs={[
                        {
                            label: t('tabRoster'),
                            href: `/admin/classes/${kelas.id}?tab=roster`,
                            count: pendaftaranAll.length,
                            aktif: tab === 'roster',
                        },
                        {
                            label: t('tabScheduleAttendance'),
                            href: `/admin/classes/${kelas.id}?tab=jadwal`,
                            count: jadwalAll.length,
                            aktif: tab === 'jadwal',
                        },
                        {
                            label: t('tabInfoTeacher'),
                            href: `/admin/classes/${kelas.id}?tab=info`,
                            aktif: tab === 'info',
                        },
                    ]}
                />
            </div>

            {tab === 'roster' && (
                <Panel className="mt-4 p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                                {t('rosterTitle')}
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {t('rosterDesc')}
                            </p>
                        </div>
                        <ButtonLink
                            href={getPathname({
                                href: `/admin/enrollments?kelasId=${kelas.id}`,
                                locale,
                            })}
                            variant="ghost"
                            size="sm"
                        >
                            {t('viewInEnrollmentHub')}
                        </ButtonLink>
                    </div>
                    <DataTable
                        columns={rosterColumns}
                        rows={rosterRows}
                        empty={t('rosterEmpty')}
                        initialSort={{ key: 'tanggal', dir: 'desc' }}
                        searchPlaceholder={t('rosterSearch')}
                    />
                </Panel>
            )}

            {tab === 'jadwal' && (
                <div className="mt-4 grid gap-5 lg:grid-cols-2">
                    {/* Slot Jadwal */}
                    <Panel className="p-5">
                        <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {t('weeklyScheduleTitle')}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {t('weeklyScheduleDesc')}
                        </p>
                        {jadwalSorted.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                                {t('noScheduleSlots')}
                            </p>
                        ) : (
                            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                                {jadwalSorted.map((j) => (
                                    <li
                                        key={j.id}
                                        className="flex items-center justify-between py-3"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/40 text-xs font-bold text-blue-700 dark:text-blue-400">
                                                {j.hari.slice(0, 3)}
                                            </span>
                                            <div>
                                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                    {dayLabel(j.hari)}
                                                </p>
                                                <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                                    {j.jamMulai.slice(0, 5)} –{' '}
                                                    {j.jamSelesai.slice(0, 5)}{' '}
                                                    WIB
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-xs text-slate-600 dark:text-slate-300">
                                            {j.tempat || t('roomNotSet')}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>

                    {/* Rekap Presensi */}
                    <Panel className="p-5">
                        <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {t('attendanceRecapTitle')}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {t('attendanceRecapDesc')}
                        </p>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 text-center">
                                <p className="font-display text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                                    {countHadir}
                                </p>
                                <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    {t('labelPresensi_hadir')}
                                </p>
                            </div>
                            <div className="rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-center">
                                <p className="font-display text-xl font-bold tabular-nums text-blue-800 dark:text-blue-300">
                                    {countIzin}
                                </p>
                                <p className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                                    {t('labelPresensi_izin')}
                                </p>
                            </div>
                            <div className="rounded-xl border border-amber-100 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/30 p-3 text-center">
                                <p className="font-display text-xl font-bold tabular-nums text-amber-800 dark:text-amber-300">
                                    {countSakit}
                                </p>
                                <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                                    {t('labelPresensi_sakit')}
                                </p>
                            </div>
                            <div className="rounded-xl border border-rose-100 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/30 p-3 text-center">
                                <p className="font-display text-xl font-bold tabular-nums text-rose-800 dark:text-rose-300">
                                    {countAlpa}
                                </p>
                                <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                                    {t('labelPresensi_alpa')}
                                </p>
                            </div>
                        </div>
                        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                            {t('attendanceTotalEntries')}{' '}
                            <strong className="text-slate-700 dark:text-slate-300">
                                {t('entryCount', { count: totalPresensi })}
                            </strong>
                            .
                        </p>
                    </Panel>
                </div>
            )}

            {tab === 'jadwal' && (
                <div className="mt-5">
                    <SessionRoomOverridePanel
                        kelasId={kelas.id}
                        sessions={sessionRoomRows}
                        todayStr={todayWib}
                    />
                </div>
            )}

            {tab === 'info' && (
                <div className="mt-4 grid gap-5 lg:grid-cols-2">
                    {/* Profil Guru */}
                    <Panel className="p-5">
                        <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {t('teacherPanelTitle')}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {t('teacherPanelDesc')}
                        </p>
                        {guru ? (
                            <div className="mt-4 space-y-3">
                                <div className="flex items-center gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-100 dark:bg-blue-950/50 text-sm font-bold text-blue-800 dark:text-blue-300">
                                        {guru.name
                                            .trim()
                                            .charAt(0)
                                            .toUpperCase()}
                                    </span>
                                    <div>
                                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                                            {guru.name}
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {guru.email}
                                        </p>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                                    <p>
                                        <span className="font-medium text-slate-500 dark:text-slate-400">
                                            {tf('common.phoneNumber')}:
                                        </span>{' '}
                                        <span className="tabular-nums font-semibold">
                                            {formatPhoneDisplay(guru.nomorTelepon)}
                                        </span>
                                    </p>
                                    <p>
                                        <span className="font-medium text-slate-500 dark:text-slate-400">
                                            {tf('common.address')}:
                                        </span>{' '}
                                        <span>{guru.alamat || '-'}</span>
                                    </p>
                                </div>
                                <div>
                                    <Link
                                        href={`/admin/classes?guruId=${guru.id}`}
                                        className="inline-flex text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                                    >
                                        {t('viewAllTeacherClasses')}
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                                {t('noTeacherAssigned')}
                            </p>
                        )}
                    </Panel>

                    {/* Kuota & Biaya */}
                    <Panel className="p-5">
                        <h2 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {t('quotaFinanceTitle')}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {t('quotaFinanceDesc')}
                        </p>
                        <div className="mt-4 space-y-3 text-sm">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {t('quotaCapacity')}
                                </span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {t('quotaCapacityValue', {
                                        filled: terisi,
                                        total: kelas.kuotaMaksimum,
                                        percent: pctKuota,
                                    })}
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {tf('kelas.minQuota')}
                                </span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {t('seatsCount', { count: kelas.kuotaMinimum })}
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {t('fullPeriodFee')}
                                </span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {rupiah(Number(kelas.biayaPeriode))}
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {t('paymentTypeDp')}
                                </span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {kelas.biayaDp
                                        ? rupiah(Number(kelas.biayaDp))
                                        : t('notAvailable')}
                                </span>
                            </div>
                            <div className="flex items-center justify-between pb-1">
                                <span className="text-slate-500 dark:text-slate-400">
                                    {t('maxTenor')}
                                </span>
                                <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {kelas.tenorMaksimum
                                        ? t('monthsCount', {
                                              count: kelas.tenorMaksimum,
                                          })
                                        : '-'}
                                </span>
                            </div>
                        </div>

                        {periode ? (
                            <div className="mt-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">
                                    {periode.nama}
                                </p>
                                <p className="mt-0.5 tabular-nums">
                                    {t('periodRange', {
                                        start: fmtTanggal(periode.tanggalMulai),
                                        end: fmtTanggal(periode.tanggalSelesai),
                                    })}
                                </p>
                            </div>
                        ) : null}

                        {(() => {
                            const lokasi = resolveLokasiKelas(kelas);
                            return (
                                <div className="mt-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                                        {t('locationTitle', { name: lokasi.nama })}
                                    </p>
                                    <p className="mt-0.5 leading-relaxed">
                                        {lokasi.alamat}
                                    </p>
                                </div>
                            );
                        })()}

                        <div className="mt-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {t('classDescriptionTitle')}
                            </p>
                            <p className="mt-0.5 leading-relaxed whitespace-pre-line">
                                {kelas.deskripsi?.trim() || t('noClassDescription')}
                            </p>
                        </div>
                    </Panel>
                </div>
            )}
        </PageShell>
    );
}
