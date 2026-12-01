import { getTranslations, getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/prisma/db';
import { collect } from '@/lib/collect';
import { Card, CardPad } from '@/components/ui/card';

import { ScheduleTab } from '@/components/parent/schedule-attendance/schedule-tab';
import { AttendanceTab } from '@/components/parent/schedule-attendance/attendance-tab';
import { JadwalRecord } from '@/components/parent/schedule-attendance/schedule-context';
import { PresensiRecord } from '@/components/parent/schedule-attendance/attendance-context';
import { Award, Users } from 'lucide-react';
import { StudentAvatar } from '@/components/parent/student-avatar';

export const dynamic = 'force-dynamic';

// C7 — Schedule & Attendance (tab gabungan via ?tab=, pola shadcn Tabs server-side).
// Jadwal: JadwalItem kelas yang diikuti anak (pendaftaran aktif), dikelompokkan per hari.
// Presensi: rows Presensi pendaftaran milik anak.

const URUTAN_HARI = [
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
    'Minggu',
] as const;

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
    const tabAktif =
        tab === 'presensi'
            ? 'presensi'
            : tab === 'nilai'
              ? 'nilai'
              : tab === 'laporan'
                ? 'laporan'
                : 'jadwal';

    const anak = await collect(
        db.orm.public.Anak.where((a) => a.orangTuaId.eq(ortuId)).all(),
    );
    const anakIds = new Set(anak.map((a) => a.id));
    const namaAnak = new Map(anak.map((a) => [a.id, a.nama]));

    const pendaftaran = await collect(
        db.orm.public.Pendaftaran.include('kelas', (b) =>
            b.select('id', 'nama', 'mapel', 'guruId'),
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

    // Nama guru per kelas.
    const guruIds = [...new Set(milikSaya.map((p) => p.kelas.guruId))];
    const guruRows = guruIds.length
        ? await collect(db.orm.public.User.where((u) => u.id.in(guruIds)).all())
        : [];
    const guru = new Map(guruRows.map((g) => [g.id, g.name]));

    // Jadwal per kelas yang diikuti.
    const kelasIds = [
        ...new Set(
            milikSaya
                .map((p) => p.kelasId)
                .filter((id): id is number => typeof id === 'number'),
        ),
    ];
    const jadwalItems = kelasIds.length
        ? await collect(
              db.orm.public.JadwalItem.where((j) =>
                  j.kelasId.in(kelasIds),
              ).all(),
          )
        : [];
    const jadwalRowsRaw: {
        j: (typeof jadwalItems)[0];
        p: (typeof milikSaya)[0];
    }[] = [];
    for (const p of milikSaya) {
        for (const j of jadwalItems) {
            if (j.kelasId === p.kelasId) {
                jadwalRowsRaw.push({ j, p });
            }
        }
    }
    jadwalRowsRaw.sort(
        (x, y) =>
            URUTAN_HARI.indexOf(x.j.hari as (typeof URUTAN_HARI)[number]) -
                URUTAN_HARI.indexOf(y.j.hari as (typeof URUTAN_HARI)[number]) ||
            x.j.jamMulai.localeCompare(y.j.jamMulai),
    );

    const jadwalRecords: JadwalRecord[] = jadwalRowsRaw.map(({ j, p }) => ({
        id: `${p.id}-${j.id}`,
        hari: j.hari,
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai,
        mapel: p.kelas.mapel ?? tr('classFallback', { id: p.kelasId }),
        guru: guru.get(p.kelas.guruId) ?? '-',
        ruangan: j.tempat ?? null,
        anak: namaAnak.get(p.anakId) ?? tr('text162'),
        jenjang: p.jenjangSaatDaftar,
    }));

    // Presensi & Penilaian terbit untuk pendaftaran anak milik saya (diproses paralel)
    const pendaftaranIds = milikSaya.map((p) => p.id);
    const milikSayaIds = new Set(pendaftaranIds);
    const [presensiItems, penilaianTerbit, semuaHasilPenilaian] =
        await Promise.all([
            pendaftaranIds.length
                ? collect(
                      db.orm.public.Presensi.where((s) =>
                          s.pendaftaranId.in(pendaftaranIds),
                      )
                          .orderBy((s) => s.tanggalPertemuan.desc())
                          .all(),
                  )
                : Promise.resolve([]),
            collect(
                db.orm.public.Penilaian.where((p) => p.draf.eq(false)).all(),
            ),
            collect(db.orm.public.HasilPenilaian.all()),
        ]);

    const pendaftaranMap = new Map(milikSaya.map((p) => [p.id, p]));
    const presensiRaw: {
        s: (typeof presensiItems)[0];
        p: (typeof milikSaya)[0];
    }[] = [];
    for (const s of presensiItems) {
        const p = pendaftaranMap.get(s.pendaftaranId);
        if (p) presensiRaw.push({ s, p });
    }

    // Catatan pertemuan terbit (materi & PR) dan sesi untuk penilaian
    const sesiIds = [
        ...new Set([
            ...presensiRaw
                .map(({ s }) => s.sesiPertemuanId)
                .filter((id): id is number => typeof id === 'number'),
            ...penilaianTerbit
                .map((pen) => pen.sesiPertemuanId)
                .filter((id): id is number => typeof id === 'number'),
        ]),
    ];
    const sesiPertemuanList =
        sesiIds.length > 0
            ? await collect(
                  db.orm.public.SesiPertemuan.where((s) =>
                      s.id.in(sesiIds),
                  ).all(),
              )
            : [];
    const sesiById = new Map(sesiPertemuanList.map((s) => [s.id, s]));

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

    const penilaianById = new Map(penilaianTerbit.map((p) => [p.id, p]));
    const hasilMilikSaya = semuaHasilPenilaian
        .filter(
            (h) =>
                milikSayaIds.has(h.pendaftaranId) &&
                penilaianById.has(h.penilaianId),
        )
        .map((h) => {
            const pen = penilaianById.get(h.penilaianId)!;
            const pend = milikSaya.find((p) => p.id === h.pendaftaranId)!;
            const sesi = pen.sesiPertemuanId
                ? sesiById.get(pen.sesiPertemuanId)
                : null;
            return {
                h,
                pen,
                pend,
                sesi,
                anakNama: namaAnak.get(pend.anakId) ?? tr('text162'),
                mapelNama:
                    pend.kelas.mapel ??
                    tr('classFallback', { id: pend.kelasId }),
            };
        })
        .sort((a, b) => b.pen.tanggal.localeCompare(a.pen.tanggal));

    return (
        <div className="min-h-full bg-white dark:bg-slate-950 pb-16 transition-colors duration-200">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-6">
                    <div className="space-y-1">
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {tr('saHeroTitle')}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                            {tr('saHeroDesc')}
                        </p>
                    </div>

                    {/* Ringkasan metrik bersih (tipografi, tanpa kartu biru) */}
                    <dl className="flex flex-wrap items-center gap-6 shrink-0">
                        <div>
                            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {tr('saStatClasses')}
                            </dt>
                            <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                                {milikSaya.length}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {tr('saStatSessions')}
                            </dt>
                            <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                                {jadwalRecords.length}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {tr('saStatAttendance')}
                            </dt>
                            <dd className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                                {presensiRecords.length}
                            </dd>
                        </div>
                    </dl>
                </header>

                {/* Filter Per Anak jika ada anak terdaftar */}
                {anak.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100/80 dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 pl-3 pr-1 flex items-center gap-1.5">
                            <Users className="size-3.5" aria-hidden="true" />
                            {tr('saFilterStudent')}
                        </span>
                        <Link
                            href={`/schedule-attendance?tab=${tabAktif}`}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                !anakTerpilihId
                                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs border border-slate-200/80 dark:border-slate-700'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                        >
                            {tr('saAllChildren')}
                        </Link>
                        {anak.map((a) => (
                            <Link
                                key={a.id}
                                href={`/schedule-attendance?tab=${tabAktif}&anakId=${a.id}`}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-2 ${
                                    anakTerpilihId === a.id
                                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs border border-slate-200/80 dark:border-slate-700'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <StudentAvatar
                                    nama={a.nama}
                                    jenjang={a.jenjangTerakhir}
                                    size="xs"
                                    showRing={false}
                                    className="size-5 shrink-0"
                                />
                                <span>{a.nama}</span>
                                {a.jenjangTerakhir && (
                                    <span className="opacity-70 text-[10px]">
                                        ({a.jenjangTerakhir})
                                    </span>
                                )}
                            </Link>
                        ))}
                    </div>
                )}

                {/* Navigasi Seksi (Underline Tabs bersih ala modern-web) */}
                <nav
                    aria-label={tr('saHeroTitle')}
                    className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800 overflow-x-auto"
                >
                    {[
                        {
                            key: 'jadwal',
                            label: tr('saTabSchedule'),
                            count: jadwalRecords.length,
                        },
                        {
                            key: 'presensi',
                            label: tr('saTabAttendance'),
                            count: presensiRecords.length,
                        },
                        {
                            key: 'nilai',
                            label: tr('classAssessmentsTitle'),
                            count: hasilMilikSaya.length,
                        },
                    ].map(({ key, label, count }) => {
                        const isActive = tabAktif === key;
                        const queryParams = new URLSearchParams();
                        queryParams.set('tab', key);
                        if (anakTerpilihId)
                            queryParams.set('anakId', String(anakTerpilihId));

                        return (
                            <Link
                                key={key}
                                href={`/schedule-attendance?${queryParams.toString()}`}
                                aria-current={isActive ? 'page' : undefined}
                                className={`relative shrink-0 pb-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                                    isActive
                                        ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                                }`}
                            >
                                <span>{label}</span>
                                <span className="ml-1.5 text-xs tabular-nums opacity-75">
                                    ({count})
                                </span>
                            </Link>
                        );
                    })}
                </nav>

                {tabAktif === 'jadwal' ? (
                    <ScheduleTab records={jadwalRecords} />
                ) : tabAktif === 'presensi' ? (
                    <AttendanceTab records={presensiRecords} />
                ) : (
                    <div className="space-y-4">
                        {hasilMilikSaya.length === 0 ? (
                            <Card className="mt-4 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                                <CardPad className="py-14 text-center">
                                    <div className="mx-auto size-12 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                                        <Award className="size-6" />
                                    </div>
                                    <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                                        {tr('classAssessmentsTitle')}
                                    </p>
                                    <p className="mx-auto mt-1 max-w-sm text-xs sm:text-sm text-muted leading-relaxed">
                                        {tr('saNoAssessments')}
                                    </p>
                                </CardPad>
                            </Card>
                        ) : (
                            <ul className="grid gap-3.5">
                                {hasilMilikSaya.map(
                                    ({ h, pen, anakNama, mapelNama, sesi }) => {
                                        const statusLabel =
                                            h.statusHasil === 'dinilai'
                                                ? String(h.nilai)
                                                : h.statusHasil === 'tidak_ikut'
                                                  ? tr('notParticipated')
                                                  : tr('notGraded');

                                        return (
                                            <li key={h.id}>
                                                <Card className="hover:shadow-xs transition-shadow">
                                                    <CardPad className="py-4">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                                                                    {pen.nama}
                                                                </p>
                                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                                                    <span className="font-semibold text-blue-700 dark:text-blue-300">
                                                                        {
                                                                            mapelNama
                                                                        }
                                                                    </span>
                                                                    <span>
                                                                        •
                                                                    </span>
                                                                    <span className="font-medium text-slate-700 dark:text-slate-300">
                                                                        {
                                                                            anakNama
                                                                        }
                                                                    </span>
                                                                    <span>
                                                                        •
                                                                    </span>
                                                                    <span className="tabular-nums">
                                                                        {new Date(
                                                                            `${pen.tanggal}T00:00:00+07:00`,
                                                                        ).toLocaleDateString(
                                                                            locale ===
                                                                                'en'
                                                                                ? 'en-GB'
                                                                                : 'id-ID',
                                                                            {
                                                                                day: 'numeric',
                                                                                month: 'short',
                                                                                year: 'numeric',
                                                                                timeZone:
                                                                                    'Asia/Jakarta',
                                                                            },
                                                                        )}
                                                                    </span>
                                                                    {sesi ? (
                                                                        <>
                                                                            <span>
                                                                                •
                                                                            </span>
                                                                            <span className="font-medium text-slate-600 dark:text-slate-400">
                                                                                {tr('sessionWord')}
                                                                                :{' '}
                                                                                {new Date(
                                                                                    `${sesi.tanggalPertemuan}T00:00:00+07:00`,
                                                                                ).toLocaleDateString(
                                                                                    locale ===
                                                                                        'en'
                                                                                        ? 'en-GB'
                                                                                        : 'id-ID',
                                                                                    {
                                                                                        day: 'numeric',
                                                                                        month: 'short',
                                                                                        timeZone:
                                                                                            'Asia/Jakarta',
                                                                                    },
                                                                                )}
                                                                            </span>
                                                                        </>
                                                                    ) : null}
                                                                </p>
                                                            </div>
                                                            <div className="shrink-0 text-right">
                                                                <span
                                                                    className={`inline-flex rounded-xl px-3 py-1 text-xs font-bold tabular-nums ${
                                                                        h.statusHasil ===
                                                                        'dinilai'
                                                                            ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                                                                            : h.statusHasil ===
                                                                                'tidak_ikut'
                                                                              ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                                                                              : 'bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                                                                    }`}
                                                                >
                                                                    {
                                                                        statusLabel
                                                                    }
                                                                </span>
                                                            </div>
                                                        </div>
                                                        {h.catatan ? (
                                                            <div className="mt-3 rounded-xl border border-slate-200/70 dark:border-slate-800/70 bg-slate-50 dark:bg-slate-900/40 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                                                                <span className="font-semibold text-slate-600 dark:text-slate-400 mr-1.5">
                                                                    💬{' '}
                                                                    {tr(
                                                                        'teacherNote',
                                                                    )}
                                                                </span>
                                                                <span className="leading-relaxed">
                                                                    {h.catatan}
                                                                </span>
                                                            </div>
                                                        ) : null}
                                                    </CardPad>
                                                </Card>
                                            </li>
                                        );
                                    },
                                )}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
