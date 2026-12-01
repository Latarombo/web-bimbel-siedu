import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { collect } from "@/lib/collect";
import { tanggalWIB } from "@/lib/format/hari";
import { rencanakanSesi } from "@/lib/rencana-sesi";
import { kelasMemenuhiKuota, kelasMenungguKuota } from "@/lib/kelas-kuota";
import {
  ClassDetailView,
  type StudentRosterItem,
  type ScheduleSlotItem,
  type ClassAssessmentItem,
} from "@/components/teacher/classes/class-detail-view";
import type { TeacherCalendarSessionItem } from "@/components/teacher/calendar/teacher-calendar-view";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TeacherClassDetail({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const locale = await getLocale();
  const t = await getTranslations("teacher");
  const session = await auth();
  if (!session?.user) return redirect("/login?next=/teacher/dashboard");
  const { classId } = await params;
  const kid = Number(classId);
  if (!Number.isInteger(kid)) notFound();
  const guruId = Number(session.user.id);

  const [kelas] = await collect(
    db.orm.public.Kelas.where((k) => k.id.eq(kid))
      .where((k) => k.guruId.eq(guruId))
      .all(),
  );
  if (!kelas) notFound();

  const isWaitingQuota = kelasMenungguKuota(kelas);
  const kelasBerjalan = kelasMemenuhiKuota(kelas);

  const [jadwal, pendaftaran, semuaAnak, semuaWali, presensiByGuru, penilaianRaw] = await Promise.all([
    collect(db.orm.public.JadwalItem.where((j) => j.kelasId.eq(kid)).all()),
    collect(
      db.orm.public.Pendaftaran.where((p) => p.kelasId.eq(kid))
        .where((p) => p.status.in(["terdaftar", "tertunggak"]))
        .all(),
    ),
    collect(db.orm.public.Anak.all()),
    collect(db.orm.public.User.where((u) => u.role.eq("orang_tua")).all()),
    collect(
      db.orm.public.Presensi.where((x) => x.dicatatOleh.eq(guruId))
        .include("sesiPertemuan", (b) => b.select("jadwalItemId"))
        .all(),
    ),
    collect(db.orm.public.Penilaian.where((p) => p.kelasId.eq(kid)).all()),
  ]);

  const penilaianList = [...penilaianRaw].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const penilaianIds = penilaianList.map((p) => p.id);
  const hasilPenilaianList = penilaianIds.length
    ? await collect(
        db.orm.public.HasilPenilaian.where((h) => h.penilaianId.in([...penilaianIds])).all(),
      )
    : [];

  const jadwalIds = jadwal.map((j) => j.id);
  const semuaSesiKelas = jadwalIds.length
    ? await collect(
        db.orm.public.SesiPertemuan.where((s) => s.jadwalItemId.in(jadwalIds)).all(),
      )
    : [];
  semuaSesiKelas.sort((a, b) => a.tanggalPertemuan.localeCompare(b.tanggalPertemuan));
  const sesiMap = new Map(semuaSesiKelas.map((s, idx) => [s.id, {
    ...s,
    label: `Pertemuan #${idx + 1} (${s.tanggalPertemuan})`,
  }]));
  const sessionOptions = isWaitingQuota
    ? []
    : semuaSesiKelas.map((s, idx) => ({
        id: s.id,
        label: `Pertemuan #${idx + 1} (${s.tanggalPertemuan} · ${s.jamMulai.slice(0, 5)}-${s.jamSelesai.slice(0, 5)})`,
        tanggalPertemuan: s.tanggalPertemuan,
      }));

  const hasilByPenilaian = new Map<number, typeof hasilPenilaianList>();
  for (const h of hasilPenilaianList) {
    const arr = hasilByPenilaian.get(h.penilaianId) ?? [];
    arr.push(h);
    hasilByPenilaian.set(h.penilaianId, arr);
  }

  const assessmentItems: ClassAssessmentItem[] = isWaitingQuota
    ? []
    : penilaianList.map((p) => {
        const hList = hasilByPenilaian.get(p.id) ?? [];
        const countDinilai = hList.filter((x) => x.statusHasil === "dinilai").length;
        const countTidakIkut = hList.filter((x) => x.statusHasil === "tidak_ikut").length;
        const countBelum = hList.filter((x) => x.statusHasil === "belum_dinilai").length;
        const sesiInfo = p.sesiPertemuanId ? sesiMap.get(p.sesiPertemuanId) : null;

        return {
          id: p.id,
          nama: p.nama,
          tanggal: p.tanggal,
          nilaiMaksimum: Number(p.nilaiMaksimum),
          draf: p.draf,
          diterbitkanPada: p.diterbitkanPada,
          countDinilai,
          countTidakIkut,
          countBelum,
          totalSiswa: pendaftaran.length > 0 ? pendaftaran.length : hList.length,
          sesiPertemuanId: p.sesiPertemuanId,
          sesiLabel: sesiInfo ? sesiInfo.label : null,
          tanggalPertemuan: sesiInfo ? sesiInfo.tanggalPertemuan : null,
          catatan: p.catatan ?? null,
        };
      });

  const anakById = new Map(semuaAnak.map((a) => [a.id, a]));
  const waliById = new Map(semuaWali.map((w) => [w.id, w]));
  const sesiIds = new Set(jadwal.map((j) => j.id));
  const hariIniStr = tanggalWIB(new Date());

  const [periode] = await collect(
    db.orm.public.PeriodePendaftaran.where((p) => p.id.eq(kelas.periodeId)).all(),
  );

  const tersimpan = jadwal.length
    ? await collect(
        db.orm.public.SesiPertemuan.where((s) => s.jadwalItemId.in([...sesiIds]))
          .where((s) => s.tanggalPertemuan.gte(hariIniStr))
          .all(),
      )
    : [];

  const awal = periode && periode.tanggalMulai > hariIniStr ? periode.tanggalMulai : hariIniStr;
  const rencana =
    kelasBerjalan && periode && awal <= periode.tanggalSelesai
      ? rencanakanSesi(awal, periode.tanggalSelesai, jadwal)
      : [];

  const byKey = new Map(tersimpan.map((s) => [`${s.jadwalItemId}:${s.tanggalPertemuan}`, s]));
  const berikutBySlot = new Map<number, (typeof rencana)[number]>();
  const kandidat =
    kelasBerjalan && periode
      ? [
          ...tersimpan.filter(
            (s) => s.tanggalPertemuan >= awal && s.tanggalPertemuan <= periode.tanggalSelesai,
          ),
          ...rencana,
        ].sort(
          (a, b) =>
            a.tanggalPertemuan.localeCompare(b.tanggalPertemuan) ||
            a.jamMulai.localeCompare(b.jamMulai),
        )
      : [];

  for (const calon of kandidat) {
    if (berikutBySlot.has(calon.jadwalItemId)) continue;
    const sesi = byKey.get(`${calon.jadwalItemId}:${calon.tanggalPertemuan}`);
    if (sesi?.statusSesi === "dibatalkan") continue;
    berikutBySlot.set(calon.jadwalItemId, {
      ...calon,
      jamMulai: sesi?.jamMulai ?? calon.jamMulai,
      jamSelesai: sesi?.jamSelesai ?? calon.jamSelesai,
    });
  }

  const pertamaHariIni = [...berikutBySlot.values()]
    .filter((s) => s.tanggalPertemuan === hariIniStr)
    .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai))[0];

  const sesiTerdekat = [...berikutBySlot.values()].sort(
    (a, b) =>
      a.tanggalPertemuan.localeCompare(b.tanggalPertemuan) ||
      a.jamMulai.localeCompare(b.jamMulai),
  )[0];

  let targetSesi = pertamaHariIni ?? sesiTerdekat;
  if (!targetSesi && kelasBerjalan && jadwal.length > 0 && periode) {
    const semuaRencana = rencanakanSesi(periode.tanggalMulai, periode.tanggalSelesai, jadwal);
    const sesiTerakhir = semuaRencana[semuaRencana.length - 1];
    if (sesiTerakhir) {
      targetSesi = {
        jadwalItemId: sesiTerakhir.jadwalItemId,
        tanggalPertemuan: sesiTerakhir.tanggalPertemuan,
        jamMulai: sesiTerakhir.jamMulai,
        jamSelesai: sesiTerakhir.jamSelesai,
      };
    }
  }

  const activeAttendanceSession = targetSesi
    ? {
        jadwalItemId: targetSesi.jadwalItemId,
        tanggalPertemuan: targetSesi.tanggalPertemuan,
        jamMulai: targetSesi.jamMulai,
        jamSelesai: targetSesi.jamSelesai,
        isToday: targetSesi.tanggalPertemuan === hariIniStr,
      }
    : null;

  const nHadir = new Map<number, number>();
  for (const x of presensiByGuru) {
    const slotId = x.sesiPertemuan.jadwalItemId;
    if (!sesiIds.has(slotId) || x.status !== "hadir") continue;
    nHadir.set(x.pendaftaranId, (nHadir.get(x.pendaftaranId) ?? 0) + 1);
  }

  const nSesiHadir = new Map<number, number>();
  for (const p of pendaftaran) {
    nSesiHadir.set(p.id, presensiByGuru.filter((x) => x.pendaftaranId === p.id).length);
  }

  const penilaianMap = new Map(penilaianList.map((pen) => [pen.id, pen]));
  const hasilByPendaftaran = new Map<number, typeof hasilPenilaianList>();
  for (const h of hasilPenilaianList) {
    const arr = hasilByPendaftaran.get(h.pendaftaranId) ?? [];
    arr.push(h);
    hasilByPendaftaran.set(h.pendaftaranId, arr);
  }

  const rows = pendaftaran.map((p) => {
    if (isWaitingQuota) {
      return {
        p,
        anak: anakById.get(p.anakId),
        nNilai: 0,
        rata: null,
        hadir: 0,
        tercatat: 0,
      };
    }
    const hasilSiswa = hasilByPendaftaran.get(p.id) ?? [];
    const dinilaiList = hasilSiswa.filter(
      (h) => h.statusHasil === "dinilai" && h.nilai != null,
    );
    // Normalisasi skala 100 per tugas terbit
    const skor100 = dinilaiList.map((h) => {
      const pen = penilaianMap.get(h.penilaianId);
      const maxScore = pen ? Number(pen.nilaiMaksimum) : 100;
      return (Number(h.nilai) / (maxScore > 0 ? maxScore : 100)) * 100;
    });

    const rata = skor100.length
      ? Math.round(skor100.reduce((s, v) => s + v, 0) / skor100.length)
      : null;

    return {
      p,
      anak: anakById.get(p.anakId),
      nNilai: dinilaiList.length,
      rata,
      hadir: nHadir.get(p.id) ?? 0,
      tercatat: nSesiHadir.get(p.id) ?? 0,
    };
  });
  rows.sort((a, b) => (a.anak?.nama ?? "").localeCompare(b.anak?.nama ?? ""));

  const sesi = jadwal.sort(
    (a, b) => a.hari.localeCompare(b.hari) || a.jamMulai.localeCompare(b.jamMulai),
  );

  const studentItems: StudentRosterItem[] = rows.map(
    ({ p, anak, nNilai, rata, hadir, tercatat }) => {
      const wali = anak ? waliById.get(anak.orangTuaId) : null;
      return {
        id: p.id,
        anakId: p.anakId,
      nama: anakById.get(p.anakId)?.nama ?? t("childFallback", { id: p.anakId }),
        status: p.status,
        nNilai,
        rata,
        hadir,
        tercatat,
        tingkat: anak?.tingkat ?? null,
        tanggalLahir: anak?.tanggalLahir ?? null,
        nomorTelepon: anak?.nomorTelepon ?? null,
        emailNotifikasi: anak?.email ?? null,
        namaWali: wali?.name ?? null,
        teleponWali: wali?.nomorTelepon ?? null,
        alamatWali: wali?.alamat ?? null,
      };
    },
  );

  const scheduleSlotItems: ScheduleSlotItem[] = sesi.map((j) => {
    const berikut = berikutBySlot.get(j.id);
    const nextSessionTime = berikut
      ? `${berikut.jamMulai.slice(0, 5)} - ${berikut.jamSelesai.slice(0, 5)} WIB`
      : undefined;

    return {
      id: j.id,
      hari: j.hari,
      jamMulai: j.jamMulai,
      jamSelesai: j.jamSelesai,
      nextSessionDate: berikut?.tanggalPertemuan,
      nextSessionTime,
    };
  });

  // Generate calendar sessions for this class (Google Classroom format)
  const storedBySlotAndDate = new Map(
    semuaSesiKelas.map((s) => [`${s.jadwalItemId}:${s.tanggalPertemuan}`, s]),
  );

  const attendanceBySlotAndDate = new Map<string, number>();
  for (const pres of presensiByGuru) {
    const slotId = pres.sesiPertemuan.jadwalItemId;
    if (sesiIds.has(slotId)) {
      const key = `${slotId}:${pres.tanggalPertemuan}`;
      attendanceBySlotAndDate.set(key, (attendanceBySlotAndDate.get(key) ?? 0) + 1);
    }
  }

  const calendarSessions: TeacherCalendarSessionItem[] = [];
  if (!isWaitingQuota && periode && jadwal.length > 0) {
    const planned = rencanakanSesi(
      periode.tanggalMulai,
      periode.tanggalSelesai,
      jadwal,
      semuaSesiKelas,
    );

    const merged = [
      ...semuaSesiKelas.map((s) => ({
        jadwalItemId: s.jadwalItemId,
        tanggalPertemuan: s.tanggalPertemuan,
        jamMulai: s.jamMulai,
        jamSelesai: s.jamSelesai,
        statusSesi: s.statusSesi,
      })),
      ...planned.map((p) => ({
        jadwalItemId: p.jadwalItemId,
        tanggalPertemuan: p.tanggalPertemuan,
        jamMulai: p.jamMulai,
        jamSelesai: p.jamSelesai,
        statusSesi: "terjadwal",
      })),
    ];

    const namaMapel = kelas.mapel || kelas.nama || t("class");
    const formatTingkat = kelas.tingkat
      ? (kelas.tingkat.toLowerCase().startsWith("kelas") ? kelas.tingkat : t("classDetailLevelPrefix", { level: kelas.tingkat }))
      : null;
    const kelasDisplayName = `${namaMapel} · ${kelas.jenjang}${formatTingkat ? ` (${formatTingkat})` : ""}`;
    const pesertaCount = pendaftaran.length;

    for (const sessionItem of merged) {
      const key = `${sessionItem.jadwalItemId}:${sessionItem.tanggalPertemuan}`;
      const stored = storedBySlotAndDate.get(key);
      const isPast = sessionItem.tanggalPertemuan < hariIniStr;
      const isToday = sessionItem.tanggalPertemuan === hariIniStr;

      const relatedPenilaian = penilaianRaw.filter((p) =>
        (stored?.id !== undefined && p.sesiPertemuanId === stored.id) ||
        p.tanggal === sessionItem.tanggalPertemuan
      );

      const tugasList = relatedPenilaian.map((p) => ({
        id: p.id,
        nama: p.nama,
        nilaiMaksimum: Number(p.nilaiMaksimum),
        draf: p.draf,
      }));

      calendarSessions.push({
        kelasId: kid,
        sesiPertemuanId: stored?.id,
        jadwalItemId: sessionItem.jadwalItemId,
        tanggalPertemuan: sessionItem.tanggalPertemuan,
        jamMulai: (stored?.jamMulai ?? sessionItem.jamMulai).slice(0, 5),
        jamSelesai: (stored?.jamSelesai ?? sessionItem.jamSelesai).slice(0, 5),
        kelasNama: namaMapel,
        kelasDisplayName,
        jenjang: kelas.jenjang,
        tingkat: kelas.tingkat,
        statusSesi: stored?.statusSesi ?? sessionItem.statusSesi,
        pesertaCount,
        presensiCount: attendanceBySlotAndDate.get(key) ?? 0,
        isPast,
        isToday,
        catatanMateri: stored?.catatanMateri ?? null,
        catatanPr: stored?.catatanPr ?? null,
        tugasList,
      });
    }

    calendarSessions.sort((a, b) => {
      if (a.tanggalPertemuan !== b.tanggalPertemuan) {
        return a.tanggalPertemuan.localeCompare(b.tanggalPertemuan);
      }
      return a.jamMulai.localeCompare(b.jamMulai);
    });
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <ClassDetailView
        classId={kid}
        className={kelas.mapel || kelas.nama || t("class")}
        jenjang={kelas.jenjang}
        tingkat={kelas.tingkat}
        classStatus={kelas.status}
        kuotaTerisi={kelas.kuotaTerisi}
        kuotaMaksimum={kelas.kuotaMaksimum}
        kuotaMinimum={kelas.kuotaMinimum}
        periodeNama={periode?.nama}
        students={studentItems}
        schedules={scheduleSlotItems}
        assessments={assessmentItems}
        sessions={sessionOptions}
        firstTodaySession={
          pertamaHariIni
            ? {
                jadwalItemId: pertamaHariIni.jadwalItemId,
                jamMulai: pertamaHariIni.jamMulai,
                jamSelesai: pertamaHariIni.jamSelesai,
              }
            : null
        }
        activeAttendanceSession={activeAttendanceSession}
        calendarSessions={calendarSessions}
        todayStr={hariIniStr}
        locale={locale}
        stats={{
          activeStudents: rows.length,
          totalGradeEntries: isWaitingQuota
            ? 0
            : hasilPenilaianList.filter((h) => h.statusHasil === "dinilai").length,
          totalRecordedAttendance: isWaitingQuota
            ? 0
            : presensiByGuru.filter((x) =>
                sesiIds.has(x.sesiPertemuan.jadwalItemId),
              ).length,
        }}
      />
    </div>
  );
}
