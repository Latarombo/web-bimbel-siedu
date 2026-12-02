import { getTranslations, getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/prisma/db';
import { collect } from '@/lib/collect';
import { UnderlineTabs } from '@/components/ui/underline-tabs';

import { ScheduleTab } from '@/components/parent/schedule-attendance/schedule-tab';
import { AttendanceTab } from '@/components/parent/schedule-attendance/attendance-tab';
import type {
    ParentCalendarClassOption,
    ParentCalendarSessionItem,
} from '@/components/parent/schedule-attendance/schedule-context';
import { PresensiRecord } from '@/components/parent/schedule-attendance/attendance-context';
import { ParentChildFilter } from '@/components/parent/parent-child-filter';
import { kelasMemenuhiKuota } from '@/lib/kelas-kuota';
import { rencanakanSesi } from '@/lib/rencana-sesi';
import { tanggalWIB } from '@/lib/format/hari';

export const dynamic = 'force-dynamic';

// C7 — Schedule & Attendance (tab gabungan via ?tab=, pola shadcn Tabs server-side).
// Jadwal: Kalender sesi belajar aktual per anak berdasarkan PeriodePendaftaran, JadwalItem, dan SesiPertemuan.
// Presensi: rows Presensi pendaftaran milik anak.

export default async function ScheduleAttendancePage({
    searchParams,
}: {
    searchParams: Promise<{ tab?: string; status?: string; anakId?: string }>;
}) {
    const tr = await getTranslations('parent');
    const locale = await getLocale();
    const session = await auth();
    if (!session?.user) {
        return redirect({ href: '/login?next=/schedule-attendance', locale });
    }
    const ortuId = Number(session.user.id);
    const { tab, anakId: anakIdParam } = await searchParams;
    const anakTerpilihId = anakIdParam ? Number(anakIdParam) : null;
    if (tab === 'nilai') {
        const target = anakTerpilihId
            ? `/assessments?anakId=${anakTerpilihId}`
            : '/assessments';
        return redirect({ href: target, locale });
    }
    const tabAktif = tab === 'presensi' ? 'presensi' : 'jadwal';

    const anak = await collect(
        db.orm.public.Anak.where((a) => a.orangTuaId.eq(ortuId)).all(),
    );
    const anakIds = new Set(anak.map((a) => a.id));
    const namaAnak = new Map(anak.map((a) => [a.id, a.nama]));

    const pendaftaran = await collect(
        db.orm.public.Pendaftaran.include('kelas', (b) =>
            b.select(
                'id',
                'nama',
                'mapel',
                'guruId',
                'periodeId',
                'jenjang',
                'tingkat',
                'kuotaTerisi',
                'kuotaMinimum',
                'status',
            ),
        ).all(),
    );
    const pendaftaranAktifSemua = pendaftaran.filter(
        (p) =>
            anakIds.has(p.anakId) &&
            ['menunggu_pembayaran', 'terdaftar', 'tertunggak'].includes(
                p.status,
            ),
    );
    const milikSaya = anakTerpilihId
        ? pendaftaranAktifSemua.filter((p) => p.anakId === anakTerpilihId)
        : pendaftaranAktifSemua;

    const guruIds = [...new Set(milikSaya.map((p) => p.kelas.guruId))];
    const kelasIds = [
        ...new Set(
            milikSaya
                .map((p) => p.kelasId)
                .filter((id): id is number => typeof id === 'number'),
        ),
    ];
    const periodeIds = [
        ...new Set(
            milikSaya
                .map((p) => p.kelas.periodeId)
                .filter((id): id is number => typeof id === 'number'),
        ),
    ];
    const pendaftaranIds = milikSaya.map((p) => p.id);

    // Ambil data guru, jadwal, periode, dan presensi secara paralel
    const [
        guruRows,
        jadwalItems,
        periodeRows,
        presensiItems,
    ] = await Promise.all([
        guruIds.length
            ? collect(db.orm.public.User.where((u) => u.id.in(guruIds)).all())
            : Promise.resolve([]),
        kelasIds.length
            ? collect(
                  db.orm.public.JadwalItem.where((j) =>
                      j.kelasId.in(kelasIds),
                  ).all(),
              )
            : Promise.resolve([]),
        periodeIds.length
            ? collect(
                  db.orm.public.PeriodePendaftaran.where((per) =>
                      per.id.in(periodeIds),
                  ).all(),
              )
            : Promise.resolve([]),
        pendaftaranIds.length
            ? collect(
                  db.orm.public.Presensi.where((s) =>
                      s.pendaftaranId.in(pendaftaranIds),
                  )
                      .orderBy((s) => s.tanggalPertemuan.desc())
                      .all(),
              )
            : Promise.resolve([]),
    ]);

    const guru = new Map(guruRows.map((g) => [g.id, g.name]));
    const periodeMap = new Map(periodeRows.map((per) => [per.id, per]));
    const slotMap = new Map(jadwalItems.map((j) => [j.id, j]));
    const slotIds = jadwalItems.map((j) => j.id);

    let jadwalSlotCount = 0;
    for (const p of milikSaya) {
        for (const j of jadwalItems) {
            if (j.kelasId === p.kelasId) jadwalSlotCount++;
        }
    }

    const pendaftaranMap = new Map(milikSaya.map((p) => [p.id, p]));
    const presensiRaw: {
        s: (typeof presensiItems)[0];
        p: (typeof milikSaya)[0];
    }[] = [];
    for (const s of presensiItems) {
        const p = pendaftaranMap.get(s.pendaftaranId);
        if (p && kelasMemenuhiKuota(p.kelas)) presensiRaw.push({ s, p });
    }

    // Catatan pertemuan terbit (materi & PR) serta sesi kalender per slot jadwal
    const sesiIds = [
        ...new Set(
            presensiRaw
                .map(({ s }) => s.sesiPertemuanId)
                .filter((id): id is number => typeof id === 'number'),
        ),
    ];
    const [sesiPertemuanList, sesiJadwalList] = await Promise.all([
        sesiIds.length > 0
            ? collect(
                  db.orm.public.SesiPertemuan.where((s) =>
                      s.id.in(sesiIds),
                  ).all(),
              )
            : Promise.resolve([]),
        slotIds.length > 0
            ? collect(
                  db.orm.public.SesiPertemuan.where((s) =>
                      s.jadwalItemId.in(slotIds),
                  ).all(),
              )
            : Promise.resolve([]),
    ]);
    const sesiById = new Map(sesiPertemuanList.map((s) => [s.id, s]));

    // Bangun daftar sesi kalender berbasis tanggal periode & override SesiPertemuan
    const hariIni = tanggalWIB(new Date());
    const calendarSessions: ParentCalendarSessionItem[] = [];
    const classOptionMap = new Map<number, string>();

    for (const p of milikSaya) {
        const mapelNama = p.kelas.mapel ?? tr('classFallback', { id: p.kelasId });
        const jenjangStr = String(p.kelas.jenjang || p.jenjangSaatDaftar);
        const formatTingkat = p.kelas.tingkat
            ? p.kelas.tingkat.toLowerCase().startsWith('kelas')
                ? p.kelas.tingkat
                : `Kelas ${p.kelas.tingkat}`
            : null;
        if (!classOptionMap.has(p.kelas.id)) {
            classOptionMap.set(
                p.kelas.id,
                `${mapelNama} · ${jenjangStr}${formatTingkat ? ` (${formatTingkat})` : ''}`,
            );
        }

        const periode = periodeMap.get(p.kelas.periodeId);
        if (!periode || periode.tanggalMulai > periode.tanggalSelesai) continue;

        const classSlots = jadwalItems.filter((j) => j.kelasId === p.kelasId);
        if (classSlots.length === 0) continue;

        const classSlotIds = new Set(classSlots.map((j) => j.id));
        const storedForClass = sesiJadwalList.filter((s) =>
            classSlotIds.has(s.jadwalItemId),
        );
        const planned = rencanakanSesi(
            periode.tanggalMulai,
            periode.tanggalSelesai,
            classSlots,
            storedForClass,
        );

        const merged = [
            ...storedForClass.map((s) => ({
                jadwalItemId: s.jadwalItemId,
                tanggalPertemuan: s.tanggalPertemuan,
                jamMulai: s.jamMulai,
                jamSelesai: s.jamSelesai,
                ruangan: s.tempat ?? slotMap.get(s.jadwalItemId)?.tempat ?? null,
                statusSesi: String(s.statusSesi),
            })),
            ...planned.map((plan) => ({
                jadwalItemId: plan.jadwalItemId,
                tanggalPertemuan: plan.tanggalPertemuan,
                jamMulai: plan.jamMulai,
                jamSelesai: plan.jamSelesai,
                ruangan: slotMap.get(plan.jadwalItemId)?.tempat ?? null,
                statusSesi: 'terjadwal',
            })),
        ];

        const guruNama = guru.get(p.kelas.guruId) ?? '-';
        const anakNama = namaAnak.get(p.anakId) ?? tr('text162');

        for (const item of merged) {
            calendarSessions.push({
                id: `${p.id}-${item.jadwalItemId}-${item.tanggalPertemuan}`,
                pendaftaranId: p.id,
                kelasId: p.kelas.id,
                jadwalItemId: item.jadwalItemId,
                tanggalPertemuan: item.tanggalPertemuan,
                jamMulai: item.jamMulai.slice(0, 5),
                jamSelesai: item.jamSelesai.slice(0, 5),
                mapel: mapelNama,
                kelasNama: p.kelas.nama,
                guru: guruNama,
                ruangan: item.ruangan,
                anak: anakNama,
                jenjang: jenjangStr,
                tingkat: p.kelas.tingkat ?? null,
                statusSesi: item.statusSesi,
            });
        }
    }

    calendarSessions.sort((a, b) => {
        if (a.tanggalPertemuan !== b.tanggalPertemuan) {
            return a.tanggalPertemuan.localeCompare(b.tanggalPertemuan);
        }
        return a.jamMulai.localeCompare(b.jamMulai) || a.mapel.localeCompare(b.mapel);
    });

    const classOptions: ParentCalendarClassOption[] = [...classOptionMap.entries()]
        .map(([id, label]) => ({ id, label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'id'));

    const presensiRecords: PresensiRecord[] = presensiRaw.map(({ s, p }) => {
        const sesi = s.sesiPertemuanId ? sesiById.get(s.sesiPertemuanId) : null;
        return {
            id: `${p.id}-${s.id}`,
            tanggal: s.tanggalPertemuan,
            status: s.status as 'hadir' | 'izin' | 'sakit' | 'alpa',
            mapel: p.kelas.mapel ?? tr('classFallback', { id: p.kelasId }),
            anak: namaAnak.get(p.anakId) ?? tr('text162'),
            catatan: s.catatan,
            materi: sesi && !sesi.catatanDraf ? sesi.catatanMateri : null,
            pr: sesi && !sesi.catatanDraf ? sesi.catatanPr : null,
        };
    });

    return (
        <div className="min-h-full bg-white dark:bg-slate-950 pb-16 transition-colors duration-200">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                <header className="border-b border-slate-200/80 dark:border-slate-800 pb-6">
                    <div className="space-y-1">
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {tr('saHeroTitle')}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                            {tr('saHeroDesc')}
                        </p>
                    </div>
                </header>

                {/* Navigasi Seksi + Filter Anak Dropdown */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
                    <UnderlineTabs
                        tabs={[
                            {
                                id: 'jadwal',
                                label: tr('saTabSchedule'),
                                href: `/schedule-attendance?${new URLSearchParams({
                                    tab: 'jadwal',
                                    ...(anakTerpilihId ? { anakId: String(anakTerpilihId) } : {}),
                                }).toString()}`,
                                count: jadwalSlotCount,
                            },
                            {
                                id: 'presensi',
                                label: tr('saTabAttendance'),
                                href: `/schedule-attendance?${new URLSearchParams({
                                    tab: 'presensi',
                                    ...(anakTerpilihId ? { anakId: String(anakTerpilihId) } : {}),
                                }).toString()}`,
                                count: presensiRecords.length,
                            },
                        ]}
                        activeTab={tabAktif}
                        ariaLabel={tr('saHeroTitle')}
                        layoutId="parent-schedule-attendance-tabs"
                        className="border-b-0 overflow-visible"
                    />

                    {anak.length > 1 ? (
                        <div className="pb-2 shrink-0">
                            <ParentChildFilter
                                anakList={anak}
                                selectedAnakId={anakTerpilihId}
                                basePath="/schedule-attendance"
                                preserveParams={{ tab: tabAktif }}
                                align="end"
                            />
                        </div>
                    ) : null}
                </div>

                {tabAktif === 'jadwal' ? (
                    <ScheduleTab
                        sessions={calendarSessions}
                        classes={classOptions}
                        todayStr={hariIni}
                        locale={locale}
                    />
                ) : (
                    <AttendanceTab records={presensiRecords} />
                )}
            </div>
        </div>
    );
}
