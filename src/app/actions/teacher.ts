'use server';

import { z } from 'zod';
import { timingSafeEqual } from 'node:crypto';
import { getTranslations } from 'next-intl/server';
import { getLocaleDariCookie } from '@/i18n/locale';
import { revalidatePath } from 'next/cache';
import { db } from '@/prisma/db';
import { auth } from '@/lib/auth';
import { collect } from '@/lib/collect';
import { hariDariTanggal, tanggalValid } from '@/lib/format/hari';
import {
  validateIndonesianPhone,
  getPhoneLookupVariants,
} from '@/lib/format/phone';
import { deleteObjects, objectInfo, storageConfigured } from '@/lib/storage';
import {
  isAllowedMediaValue,
  isOwnedStatusMediaPath,
  isStatusMediaPath,
} from '@/lib/status-media';

export type GuruState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

async function guardGuru(): Promise<number | null> {
  const session = await auth();
  if (!session?.user || session.user.role !== 'guru') return null;
  return Number(session.user.id);
}

// --- D7 profil guru ---
export async function updateGuruProfile(
  _prev: GuruState,
  formData: FormData,
): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const profilSchema = z.object({
    nama: z.string({ error: t("invalidField") }).trim().min(2, t("nameMin")).max(100, t("nameMax")),
    alamat: z.string({ error: t("invalidField") }).trim().max(500, t("addressMax")).optional().or(z.literal('')),
    nomor_telepon: z
      .string({ error: t("invalidField") })
      .trim()
      .min(10, t("phoneRequired"))
      .max(15, t("phoneMax")),
  });

  const parsed = profilSchema.safeParse({
    nama: formData.get('nama'),
    alamat: formData.get('alamat') ?? '',
    nomor_telepon: formData.get('nomor_telepon') ?? '',
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??= issue.code === 'invalid_union' ? t("invalidField") : issue.message;
    return { error: t("checkFields"), fieldErrors };
  }
  const d = parsed.data;

  const phoneRes = validateIndonesianPhone(d.nomor_telepon);
  if (!phoneRes.valid) {
    return {
      error: t("checkFields"),
      fieldErrors: {
        nomor_telepon: t(phoneRes.errorKey ?? "phoneCharacters"),
      },
    };
  }
  const normalizedPhone = phoneRes.normalized!;
  const variants = getPhoneLookupVariants(normalizedPhone);
  const existingUser = await db.orm.public.User.where((u) =>
    u.nomorTelepon.in(variants),
  ).first();
  if (existingUser && existingUser.id !== guruId) {
    return {
      error: t("checkFields"),
      fieldErrors: { nomor_telepon: t("phoneAlreadyUsed") },
    };
  }

  await db.orm.public.User.where({ id: guruId }).update({
    name: d.nama,
    alamat: d.alamat || null,
    nomorTelepon: normalizedPhone,
  });
  revalidatePath('/[locale]/teacher/profile', 'page');
  return { ok: true };
}

// --- D3 presensi (BR#18: edit bebas 7 hari sejak input pertama) ---
const STATUS_PRESENSI = ['hadir', 'izin', 'sakit', 'alpa'] as const;

export async function savePresensi(
  _prev: GuruState,
  formData: FormData,
): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const kelasId = Number(formData.get('kelas_id'));
  const jadwalItemId = Number(formData.get('jadwal_item_id'));
  const tanggal = String(formData.get('tanggal') ?? '');
  if (!Number.isInteger(kelasId) || !Number.isInteger(jadwalItemId))
    return { error: t("invalidParameters") };
  if (!tanggalValid(tanggal)) return { error: t("invalidDate") };

  const result = await db.transaction(async (tx): Promise<GuruState> => {
    // Kelas harus diampu guru ini, dan jadwal item milik kelas itu.
    // Serialize this class with calendar syncs; recheck ownership under the lock.
    const [kelas] = await collect(tx.query(
      db.raw.sql`select id, periode_id as "periodeId", status, kuota_terisi as "kuotaTerisi", kuota_minimum as "kuotaMinimum" from public.kelas
        where id = ${kelasId} and guru_id = ${guruId} for update`
        .returnsRow({ id: 'pg/int4@1', periodeId: 'pg/int4@1', status: 'pg/text@1', kuotaTerisi: 'pg/int4@1', kuotaMinimum: 'pg/int4@1' }).build(),
    ));
    if (!kelas) return { error: t("classNotOwned") };
    if (kelas.status === 'dibatalkan') return { error: t("attendanceClassCancelled") };
    if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
      return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
    }

    const [periode] = await collect(
      tx.orm.public.PeriodePendaftaran.where((p) => p.id.eq(kelas.periodeId)).all(),
    );
    if (!periode || tanggal < periode.tanggalMulai || tanggal > periode.tanggalSelesai)
      return { error: t("attendanceOutsidePeriod") };

    const jadwal = await collect(
      tx.orm.public.JadwalItem.where((j) => j.kelasId.eq(kelasId)).all(),
    );
    const item = jadwal.find((j) => j.id === jadwalItemId);
    if (!item) return { error: t("invalidSession") };

    // Lock an existing occurrence too, so an admin cancellation cannot race a save.
    const [savedSession] = await collect(tx.query(
      db.raw.sql`select id, status_sesi as "statusSesi" from public.sesi_pertemuan
        where jadwal_item_id = ${jadwalItemId} and tanggal_pertemuan = ${tanggal} for update`
        .returnsRow({ id: 'pg/int4@1', statusSesi: 'pg/text@1' }).build(),
    ));
    if (!savedSession && hariDariTanggal(tanggal) !== item.hari)
      return { error: t("wrongWeekday", { day: t(`day_${item.hari}`) }) };
    if (savedSession?.statusSesi === 'dibatalkan')
      return { error: t("attendanceSessionCancelled") };
    // Create only the submitted occurrence, not future rosters or legacy history.
    let sesiPertemuanId = savedSession?.id;

    const existing = savedSession
      ? await collect(
          tx.orm.public.Presensi.where((x) =>
            x.sesiPertemuanId.eq(savedSession.id),
          ).all(),
        )
      : [];
    const existingMap = new Map(existing.map((e) => [e.pendaftaranId, e]));
    // Existing attendance is evidence for this occurrence, even after withdrawal.
    // Do not infer other past memberships from a current cancellation status.
    const pendaftaranKelas = await collect(
      tx.orm.public.Pendaftaran.where((p) => p.kelasId.eq(kelasId)).all(),
    );
    const siswa = pendaftaranKelas.filter((p) =>
      p.status === 'terdaftar' || p.status === 'tertunggak' || existingMap.has(p.id),
    );

    for (const s of siswa) {
      const status = formData.get(`presensi_${s.id}`);
      if (typeof status !== 'string' || !STATUS_PRESENSI.includes(status as never)) continue;

      const catatan = String(formData.get(`catatan_${s.id}`) ?? '').trim() || null;
      if (catatan && catatan.length > 255) {
        return { error: t("attendanceNotesMax") };
      }
      const lama = existingMap.get(s.id);

      if (sesiPertemuanId === undefined) {
        const sesi = await tx.orm.public.SesiPertemuan.create({
          jadwalItemId,
          tanggalPertemuan: tanggal,
          jamMulai: item.jamMulai,
          jamSelesai: item.jamSelesai,
        });
        sesiPertemuanId = sesi.id;
      }
      if (lama) {
        if (lama.status !== status || lama.catatan !== catatan) {
          await tx.orm.public.AuditPerubahan.create({
            entitas: 'presensi',
            entitasId: lama.id,
            aksi: 'koreksi_presensi',
            sebelum: { status: lama.status, catatan: lama.catatan },
            sesudah: { status, catatan },
            alasan: 'Pembaruan presensi oleh guru',
            aktorId: guruId,
          });
        }
        await tx.orm.public.Presensi.where({ id: lama.id }).update({
          sesiPertemuanId,
          status: status as (typeof STATUS_PRESENSI)[number],
          catatan,
          dicatatOleh: guruId,
        });
      } else {
        await tx.orm.public.Presensi.create({
          sesiPertemuanId,
          pendaftaranId: s.id,
          dicatatOleh: guruId,
          tanggalPertemuan: tanggal,
          status: status as (typeof STATUS_PRESENSI)[number],
          catatan,
        });
      }
    }
    return { ok: true };
  });

  revalidatePath('/[locale]/teacher/classes/[classId]/sessions/[date]/attendance', 'page');
  revalidatePath('/[locale]/teacher/dashboard', 'page');
  revalidatePath(`/teacher/classes/${kelasId}`);
  revalidatePath(`/teacher/classes/${kelasId}`, 'page');
  revalidatePath('/teacher/classes', 'layout');
  if (result.error) return result;
  return { ok: true };
}

// --- D5 nilai (BR#18 sama) ---
export async function saveNilai(_prev: GuruState, formData: FormData): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const nilaiSchema = z.object({
    pendaftaran_id: z.coerce.number({ error: t("invalidField") }).int(t("invalidParameters")).positive(t("invalidParameters")),
    tanggal: z.string({ error: t("invalidField") }).regex(/^\d{4}-\d{2}-\d{2}$/, t("dateRequired")),
    nilai: z.coerce.number({ error: t("invalidField") }).min(0, t("gradeRange")).max(100, t("gradeRange")).optional(),
    catatan: z.string({ error: t("invalidField") }).trim().max(1000, t("notesMax")).optional().or(z.literal('')),
  });

  const parsed = nilaiSchema.safeParse({
    pendaftaran_id: formData.get('pendaftaran_id'),
    tanggal: formData.get('tanggal'),
    nilai: formData.get('nilai') || undefined,
    catatan: formData.get('catatan') ?? '',
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??= issue.code === 'invalid_union' ? t("invalidField") : issue.message;
    return { error: t("checkGradeFields"), fieldErrors };
  }
  const d = parsed.data;
  if (d.nilai == null && !d.catatan)
    return { error: t("gradeOrNotesRequired") };

  // Pendaftaran harus di kelas yang diampu guru ini.
  const [p] = await collect(
    db.orm.public.Pendaftaran.where((x) => x.id.eq(d.pendaftaran_id)).all(),
  );
  if (!p) return { error: t("enrollmentNotFound") };
  if (p.status.startsWith("dibatalkan")) return { error: t("studentEnrollmentCancelled") };
  const [k] = await collect(
    db.orm.public.Kelas.where((x) => x.id.eq(p.kelasId))
      .where((x) => x.guruId.eq(guruId))
      .all(),
  );
  if (!k) return { error: t("studentNotOwned") };
  if (k.status === "dibatalkan") return { error: t("classCancelled") };
  if (k.kuotaTerisi < k.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: k.kuotaTerisi, min: k.kuotaMinimum }) };
  }

  // Sinkronkan ke Penilaian & HasilPenilaian (single source of truth)
  const existingPenilaian = await collect(
    db.orm.public.Penilaian.where({
      kelasId: p.kelasId,
      tanggal: d.tanggal,
    }).all()
  );
  let targetPenilaian = existingPenilaian[0];
  if (!targetPenilaian) {
    targetPenilaian = await db.orm.public.Penilaian.create({
      kelasId: p.kelasId,
      nama: `Evaluasi Belajar · ${d.tanggal}`,
      tanggal: d.tanggal,
      nilaiMaksimum: "100",
      draf: false,
      diterbitkanPada: new Date().toISOString(),
      dibuatOleh: guruId,
    });
  }
  const [existingHasil] = await collect(
    db.orm.public.HasilPenilaian.where({
      penilaianId: targetPenilaian.id,
      pendaftaranId: d.pendaftaran_id,
    }).all()
  );
  if (existingHasil) {
    await db.orm.public.HasilPenilaian.where({ id: existingHasil.id }).update({
      statusHasil: d.nilai != null ? "dinilai" : "belum_dinilai",
      nilai: d.nilai != null ? String(d.nilai) : null,
      catatan: d.catatan || null,
    });
  } else {
    await db.orm.public.HasilPenilaian.create({
      penilaianId: targetPenilaian.id,
      pendaftaranId: d.pendaftaran_id,
      statusHasil: d.nilai != null ? "dinilai" : "belum_dinilai",
      nilai: d.nilai != null ? String(d.nilai) : null,
      catatan: d.catatan || null,
    });
  }

  revalidatePath('/[locale]/teacher/grades/[enrollmentId]', 'page');
  revalidatePath('/[locale]/teacher/classes/[classId]', 'page');
  revalidatePath(`/teacher/classes/${p.kelasId}`);
  revalidatePath(`/teacher/classes/${p.kelasId}`, 'page');
  revalidatePath('/teacher/classes', 'layout');
  revalidatePath('/[locale]/teacher/grades', 'page');
  revalidatePath('/[locale]/schedule-attendance', 'page');
  revalidatePath('/[locale]/home', 'page');
  return { ok: true };
}

// --- D5.1 Penilaian tunggal per siswa (Quick Grade Drawer & Inline Editing) ---
export async function saveSingleStudentGrade(
  _prev: GuruState,
  formData: FormData,
): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const kelasId = Number(formData.get("kelas_id"));
  const pendaftaranId = Number(formData.get("pendaftaran_id"));
  const penilaianIdRaw = formData.get("penilaian_id");
  const penilaianId = penilaianIdRaw ? Number(penilaianIdRaw) : null;
  const statusRaw = String(formData.get("status_hasil") ?? "dinilai");
  const nilaiRaw = formData.get("nilai");
  const catatan = String(formData.get("catatan") ?? "").trim();
  const namaAsesmenBaru = String(formData.get("nama_asesmen_baru") ?? "").trim();

  if (!Number.isInteger(kelasId) || !Number.isInteger(pendaftaranId)) {
    return { error: t("invalidParameters") };
  }
  if (namaAsesmenBaru.length > 100) {
    return { error: t("assessmentNameMax") };
  }
  if (catatan.length > 1000) {
    return { error: t("notesMax") };
  }

  const [kelas] = await collect(
    db.orm.public.Kelas.where({ id: kelasId, guruId }).all()
  );
  if (!kelas) return { error: t("classNotOwned") };
  if (kelas.status === "dibatalkan") return { error: t("classCancelled") };
  if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
  }

  const [pendaftaran] = await collect(
    db.orm.public.Pendaftaran.where({ id: pendaftaranId, kelasId }).all()
  );
  if (!pendaftaran) return { error: t("enrollmentNotFound") };

  const statusHasil: "belum_dinilai" | "dinilai" | "tidak_ikut" =
    ["belum_dinilai", "dinilai", "tidak_ikut"].includes(statusRaw)
      ? (statusRaw as "belum_dinilai" | "dinilai" | "tidak_ikut")
      : "dinilai";

  let targetPenilaianId = penilaianId;
  let nilaiMaksimum = 100;

  if (!targetPenilaianId || targetPenilaianId <= 0) {
    const tanggalHariIni = new Date().toISOString().slice(0, 10);
    const namaAsesmen = namaAsesmenBaru || `Penilaian · ${tanggalHariIni}`;
    const created = await db.orm.public.Penilaian.create({
      kelasId,
      nama: namaAsesmen,
      tanggal: tanggalHariIni,
      nilaiMaksimum: "100",
      draf: false,
      diterbitkanPada: new Date().toISOString(),
      dibuatOleh: guruId,
    });
    targetPenilaianId = created.id;
  } else {
    const [pen] = await collect(
      db.orm.public.Penilaian.where({ id: targetPenilaianId, kelasId }).all()
    );
    if (!pen) return { error: t("assessmentNotFound") };
    nilaiMaksimum = Number(pen.nilaiMaksimum) || 100;
  }

  let nilaiNum: number | null = null;
  if (statusHasil === "dinilai") {
    if (nilaiRaw !== null && nilaiRaw !== undefined && String(nilaiRaw).trim() !== "") {
      nilaiNum = Number(nilaiRaw);
      if (isNaN(nilaiNum) || nilaiNum < 0 || nilaiNum > nilaiMaksimum) {
        return { error: t("scoreOutOfRange", { max: nilaiMaksimum }) };
      }
    }
  }

  const [existingHasil] = await collect(
    db.orm.public.HasilPenilaian.where({
      penilaianId: targetPenilaianId,
      pendaftaranId,
    }).all()
  );

  if (existingHasil) {
    await db.orm.public.HasilPenilaian.where({ id: existingHasil.id }).update({
      statusHasil,
      nilai: statusHasil === "dinilai" && nilaiNum !== null ? String(nilaiNum) : null,
      catatan: catatan || null,
    });
  } else {
    await db.orm.public.HasilPenilaian.create({
      penilaianId: targetPenilaianId,
      pendaftaranId,
      statusHasil,
      nilai: statusHasil === "dinilai" && nilaiNum !== null ? String(nilaiNum) : null,
      catatan: catatan || null,
    });
  }

  revalidatePath(`/teacher/classes/${kelasId}`);
  revalidatePath(`/teacher/classes/${kelasId}`, "page");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/[locale]/teacher/classes/[classId]", "page");
  revalidatePath("/[locale]/teacher/grades", "page");
  revalidatePath("/[locale]/teacher/grades/[enrollmentId]", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  revalidatePath("/[locale]/home", "page");

  return { ok: true };
}

// --- M2 catatan pertemuan (materi & PR) ---
export async function saveCatatanPertemuan(
  _prev: GuruState,
  formData: FormData,
): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const kelasId = Number(formData.get('kelas_id'));
  const jadwalItemId = Number(formData.get('jadwal_item_id'));
  const tanggal = String(formData.get('tanggal') ?? '');
  const materi = String(formData.get('materi') ?? '').trim();
  const pr = String(formData.get('pr') ?? '').trim();
  const aksi = String(formData.get('aksi') ?? 'draf');

  if (!Number.isInteger(kelasId) || !Number.isInteger(jadwalItemId))
    return { error: t("invalidParameters") };
  if (!tanggalValid(tanggal)) return { error: t("invalidDate") };

  if (materi.length > 2000) {
    return { error: t("materiMax") };
  }
  if (pr.length > 1000) {
    return { error: t("prMax") };
  }

  if (aksi === 'terbitkan' && !materi) {
    return { error: t("materiRequiredToPublish") };
  }

  const result = await db.transaction(async (tx): Promise<GuruState> => {
    const [kelas] = await collect(tx.query(
      db.raw.sql`select id, periode_id as "periodeId", status, kuota_terisi as "kuotaTerisi", kuota_minimum as "kuotaMinimum" from public.kelas
        where id = ${kelasId} and guru_id = ${guruId} for update`
        .returnsRow({ id: 'pg/int4@1', periodeId: 'pg/int4@1', status: 'pg/text@1', kuotaTerisi: 'pg/int4@1', kuotaMinimum: 'pg/int4@1' }).build(),
    ));
    if (!kelas) return { error: t("classNotOwned") };
    if (kelas.status === 'dibatalkan') return { error: t("attendanceClassCancelled") };
    if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
      return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
    }

    const [periode] = await collect(
      tx.orm.public.PeriodePendaftaran.where((p) => p.id.eq(kelas.periodeId)).all(),
    );
    if (!periode || tanggal < periode.tanggalMulai || tanggal > periode.tanggalSelesai)
      return { error: t("attendanceOutsidePeriod") };

    const jadwal = await collect(
      tx.orm.public.JadwalItem.where((j) => j.kelasId.eq(kelasId)).all(),
    );
    const item = jadwal.find((j) => j.id === jadwalItemId);
    if (!item) return { error: t("invalidSession") };

    const [savedSession] = await collect(tx.query(
      db.raw.sql`select id, status_sesi as "statusSesi", catatan_diterbitkan_pada as "catatanDiterbitkanPada" from public.sesi_pertemuan
        where jadwal_item_id = ${jadwalItemId} and tanggal_pertemuan = ${tanggal} for update`
        .returnsRow({ id: 'pg/int4@1', statusSesi: 'pg/text@1', catatanDiterbitkanPada: 'pg/timestamptz-string@1' }).build(),
    ));
    if (!savedSession && hariDariTanggal(tanggal) !== item.hari)
      return { error: t("wrongWeekday", { day: t(`day_${item.hari}`) }) };
    if (savedSession?.statusSesi === 'dibatalkan')
      return { error: t("attendanceSessionCancelled") };

    let sesiPertemuanId = savedSession?.id;
    if (sesiPertemuanId === undefined) {
      const sesi = await tx.orm.public.SesiPertemuan.create({
        jadwalItemId,
        tanggalPertemuan: tanggal,
        jamMulai: item.jamMulai,
        jamSelesai: item.jamSelesai,
      });
      sesiPertemuanId = sesi.id;
    }

    const isDraf = aksi !== 'terbitkan';
    const diterbitkanPada = aksi === 'terbitkan'
      ? new Date().toISOString()
      : aksi === 'tarik'
        ? null
        : (savedSession?.catatanDiterbitkanPada ?? null);

    await tx.orm.public.SesiPertemuan.where({ id: sesiPertemuanId }).update({
      catatanMateri: materi || null,
      catatanPr: pr || null,
      catatanDraf: isDraf,
      catatanDiterbitkanPada: diterbitkanPada,
    });

    return { ok: true };
  });

  if (result.error) return result;

  revalidatePath('/[locale]/teacher/classes/[classId]/sessions/[date]/attendance', 'page');
  revalidatePath(`/teacher/classes/${kelasId}`);
  revalidatePath(`/teacher/classes/${kelasId}`, 'page');
  revalidatePath('/teacher/classes', 'layout');
  revalidatePath('/[locale]/schedule-attendance', 'page');
  return { ok: true };
}

// --- M4 Penilaian kelas massal ---
export async function savePenilaianBatch(
  prevOrFormData: GuruState | FormData,
  maybeFormData?: FormData,
): Promise<GuruState> {
  const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
    ? maybeFormData
    : (typeof FormData !== "undefined" && prevOrFormData instanceof FormData)
      ? prevOrFormData
      : (maybeFormData ?? prevOrFormData) as FormData;
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const kelasId = Number(formData.get("kelas_id"));
  const penilaianIdRaw = formData.get("penilaian_id");
  const penilaianId = penilaianIdRaw ? Number(penilaianIdRaw) : null;
  const sesiIdRaw = formData.get("sesi_id");
  const sesiId = sesiIdRaw ? Number(sesiIdRaw) : null;
  const nama = String(formData.get("nama") ?? "").trim();
  const tanggal = String(formData.get("tanggal") ?? "").trim();
  const catatanTugas = String(formData.get("catatan_tugas") ?? "").trim() || null;
  const nilaiMaksimum = 100;
  const aksi = String(formData.get("aksi") ?? "simpan_draf"); // 'simpan_draf' | 'terbitkan'

  if (!Number.isInteger(kelasId) || kelasId <= 0) return { error: t("invalidParameters") };
  if (!nama || nama.length < 2) return { error: t("assessmentNameMin") };
  if (nama.length > 100) return { error: t("assessmentNameMax") };
  if (catatanTugas && catatanTugas.length > 1000) return { error: t("notesMax") };
  if (!tanggalValid(tanggal)) return { error: t("invalidDate") };

  // Guard kepemilikan kelas & status
  const [kelas] = await collect(
    db.orm.public.Kelas.where({ id: kelasId, guruId }).all()
  );
  if (!kelas) return { error: t("classNotOwned") };
  if (kelas.status === "dibatalkan") return { error: t("classCancelled") };
  if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
  }

  // Sesi (opsional) harus milik jadwal kelas ini; tanpa cek, penilaian bisa
  // ditempel ke sesi kelas lain lewat `sesi_id` kiriman form.
  if (sesiId !== null) {
    if (!Number.isInteger(sesiId) || sesiId <= 0) {
      return { error: t("invalidParameters") };
    }
    const sesi = await db.orm.public.SesiPertemuan.where({ id: sesiId }).first();
    if (!sesi) return { error: t("invalidParameters") };
    const jadwal = await db.orm.public.JadwalItem.where({
      id: sesi.jadwalItemId,
    }).first();
    if (!jadwal || jadwal.kelasId !== kelasId) {
      return { error: t("invalidParameters") };
    }
  }

  // Validasi periode ajar kelas
  const [periode] = await collect(
    db.orm.public.PeriodePendaftaran.where({ id: kelas.periodeId }).all()
  );
  if (periode && (tanggal < periode.tanggalMulai || tanggal > periode.tanggalSelesai)) {
    return { error: t("dateOutsidePeriod") };
  }

  // Ambil peserta kelas
  const pendaftaran = await collect(
    db.orm.public.Pendaftaran.where({ kelasId }).all()
  );
  const activePendaftaran = pendaftaran.filter(
    (p) => p.status === "terdaftar" || p.status === "tertunggak"
  );

  const hasilItems: {
    pendaftaranId: number;
    statusHasil: "belum_dinilai" | "dinilai" | "tidak_ikut";
    nilai: number | null;
    catatan: string | null;
  }[] = [];

  for (const p of activePendaftaran) {
    const statusRaw = String(formData.get(`status_${p.id}`) ?? "belum_dinilai");
    let statusHasil: "belum_dinilai" | "dinilai" | "tidak_ikut" = ["belum_dinilai", "dinilai", "tidak_ikut"].includes(statusRaw)
      ? (statusRaw as "belum_dinilai" | "dinilai" | "tidak_ikut")
      : "belum_dinilai";
    const nilaiStr = formData.get(`nilai_${p.id}`);
    const catatanStr = String(formData.get(`catatan_${p.id}`) ?? "").trim();

    let nilaiNum: number | null = null;
    if (catatanStr.length > 1000) {
      return { error: t("notesMax") };
    }
    if (statusHasil === "dinilai") {
      if (nilaiStr === null || nilaiStr === undefined || String(nilaiStr).trim() === "") {
        statusHasil = "belum_dinilai";
      } else {
        nilaiNum = Number(nilaiStr);
        if (isNaN(nilaiNum) || nilaiNum < 0 || nilaiNum > nilaiMaksimum) {
          return { error: t("scoreOutOfRange", { max: nilaiMaksimum }) };
        }
      }
    }

    hasilItems.push({
      pendaftaranId: p.id,
      statusHasil,
      nilai: statusHasil === "dinilai" ? nilaiNum : null,
      catatan: catatanStr || null,
    });
  }

  const isDraf = aksi !== "terbitkan";
  const diterbitkanPada = !isDraf ? new Date().toISOString() : null;

  await db.transaction(async (tx) => {
    let currentPenilaianId = penilaianId;
    if (currentPenilaianId) {
      const [existing] = await collect(
        tx.orm.public.Penilaian.where({ id: currentPenilaianId, kelasId, dibuatOleh: guruId }).all()
      );
      if (!existing) throw new Error(t("assessmentNotFound"));

      await tx.orm.public.Penilaian.where({ id: currentPenilaianId }).update({
        nama,
        tanggal,
        nilaiMaksimum: String(nilaiMaksimum),
        catatan: catatanTugas,
        draf: isDraf,
        diterbitkanPada: diterbitkanPada ?? existing.diterbitkanPada,
        sesiPertemuanId: sesiId && sesiId > 0 ? sesiId : null,
      });
    } else {
      const created = await tx.orm.public.Penilaian.create({
        kelasId,
        nama,
        tanggal,
        catatan: catatanTugas,
        nilaiMaksimum: String(nilaiMaksimum),
        draf: isDraf,
        diterbitkanPada,
        dibuatOleh: guruId,
        sesiPertemuanId: sesiId && sesiId > 0 ? sesiId : null,
      });
      currentPenilaianId = created.id;
    }

    for (const h of hasilItems) {
      const [existingHasil] = await collect(
        tx.orm.public.HasilPenilaian.where({
          penilaianId: currentPenilaianId,
          pendaftaranId: h.pendaftaranId,
        }).all()
      );
      if (existingHasil) {
        await tx.orm.public.HasilPenilaian.where({ id: existingHasil.id }).update({
          statusHasil: h.statusHasil,
          nilai: h.nilai !== null ? String(h.nilai) : null,
          catatan: h.catatan,
        });
      } else {
        await tx.orm.public.HasilPenilaian.create({
          penilaianId: currentPenilaianId,
          pendaftaranId: h.pendaftaranId,
          statusHasil: h.statusHasil,
          nilai: h.nilai !== null ? String(h.nilai) : null,
          catatan: h.catatan,
        });
      }
    }
  });

  revalidatePath(`/teacher/classes/${kelasId}`);
  revalidatePath(`/teacher/classes/${kelasId}`, "page");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/[locale]/teacher/grades", "page");
  revalidatePath("/[locale]/teacher/classes/[classId]", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

export async function tarikPenilaian(
  prevOrFormData: GuruState | FormData,
  maybeFormData?: FormData,
): Promise<GuruState> {
  const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
    ? maybeFormData
    : (typeof FormData !== "undefined" && prevOrFormData instanceof FormData)
      ? prevOrFormData
      : (maybeFormData ?? prevOrFormData) as FormData;
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const penilaianId = Number(formData.get("penilaian_id"));
  if (!Number.isInteger(penilaianId) || penilaianId <= 0) return { error: t("invalidParameters") };

  const [p] = await collect(
    db.orm.public.Penilaian.where({ id: penilaianId }).all()
  );
  if (!p) return { error: t("assessmentNotFound") };

  // Wewenang mengikuti pemilik kelas SAAT INI, bukan penulis asesmen. Kalau kelas
  // dipindah ke guru lain, guru lama tidak boleh menarik asesmennya lagi.
  const [kelasPemilik] = await collect(
    db.orm.public.Kelas.where({ id: p.kelasId, guruId }).all()
  );
  if (!kelasPemilik) return { error: t("classNotOwned") };

  await db.orm.public.Penilaian.where({ id: penilaianId }).update({
    draf: true,
    diterbitkanPada: null,
  });

  revalidatePath(`/teacher/classes/${p.kelasId}`);
  revalidatePath(`/teacher/classes/${p.kelasId}`, "page");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/[locale]/teacher/grades", "page");
  revalidatePath("/[locale]/teacher/classes/[classId]", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

export async function hapusPenilaian(
  prevOrFormData: GuruState | FormData,
  maybeFormData?: FormData,
): Promise<GuruState> {
  const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
    ? maybeFormData
    : (typeof FormData !== "undefined" && prevOrFormData instanceof FormData)
      ? prevOrFormData
      : (maybeFormData ?? prevOrFormData) as FormData;
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const penilaianId = Number(formData.get("penilaian_id"));
  if (!Number.isInteger(penilaianId) || penilaianId <= 0) return { error: t("invalidParameters") };

  const [assessment] = await collect(
    db.orm.public.Penilaian.where({ id: penilaianId }).all()
  );
  if (!assessment) return { error: t("assessmentNotFound") };

  // Pemilik kelas saat ini, bukan penulis asesmen: setelah kelas dipindah, guru
  // lama tidak boleh menghapus asesmen beserta nilai siswa yang diisi pemilik baru.
  const [kelasPemilik] = await collect(
    db.orm.public.Kelas.where({ id: assessment.kelasId, guruId }).all()
  );
  if (!kelasPemilik) return { error: t("classNotOwned") };

  const kelasId = assessment.kelasId;
  const namaAsesmen = assessment.nama;

  await db.transaction(async (tx) => {
    await tx.orm.public.HasilPenilaian.where({ penilaianId }).delete();
    await tx.orm.public.Penilaian.where({ id: penilaianId }).delete();
    await tx.orm.public.AuditPerubahan.create({
      entitas: "penilaian",
      entitasId: penilaianId,
      aksi: "HAPUS_PENILAIAN",
      sebelum: { nama: namaAsesmen, kelasId, tanggal: assessment.tanggal },
      sesudah: null,
      alasan: `Guru menghapus tugas/asesmen '${namaAsesmen}'`,
      aktorId: guruId,
      createdAt: new Date().toISOString(),
    });
  });

  revalidatePath(`/teacher/classes/${kelasId}`);
  revalidatePath(`/teacher/classes/${kelasId}`, "page");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/[locale]/teacher/grades", "page");
  revalidatePath("/[locale]/teacher/classes/[classId]", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

// --- M6 & M7 Status Pembelajaran: teks dan foto dokumentasi ---

export async function bagikanStatusPembelajaran(
  prevOrFormData: GuruState | FormData | Record<string, unknown>,
  maybeFormData?: FormData,
): Promise<GuruState> {
  const isDirectObject = typeof FormData !== "undefined" && !(prevOrFormData instanceof FormData) && !(maybeFormData instanceof FormData);
  let kelasId: number;
  let kontenTeks: string;
  let mediaUrls: string[] = [];
  let penerimaPendaftaranIds: number[] = [];

  if (isDirectObject) {
    const obj = prevOrFormData as Record<string, unknown>;
    kelasId = Number(obj.kelasId);
    kontenTeks = String(obj.kontenTeks ?? "").trim();
    mediaUrls = Array.isArray(obj.mediaUrls) ? obj.mediaUrls.map(String) : [];
    penerimaPendaftaranIds = Array.isArray(obj.penerimaPendaftaranIds)
      ? obj.penerimaPendaftaranIds.map(Number)
      : [];
  } else {
    const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
      ? maybeFormData
      : (prevOrFormData as FormData);
    kelasId = Number(formData.get("kelas_id"));
    kontenTeks = String(formData.get("konten_teks") ?? "").trim();
    const mediaUrlsRaw = formData.get("media_urls");
    if (mediaUrlsRaw) {
      try {
        mediaUrls = JSON.parse(String(mediaUrlsRaw));
      } catch {
        mediaUrls = [];
      }
    }
    const penerimaRaw = formData.getAll("penerima_ids");
    penerimaPendaftaranIds = penerimaRaw.map(Number).filter(Boolean);
  }

  // Hanya path storage, token tema, atau URL eksternal lama. data: ditolak
  // supaya database tidak kembali menyimpan base64.
  mediaUrls = [...new Set(mediaUrls)].filter(
    (u) => typeof u === "string" && isAllowedMediaValue(u)
  );

  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  // Path storage harus milik guru yang mengunggah.
  const bukanMilikSendiri = mediaUrls.some(
    (u) => isStatusMediaPath(u) && !isOwnedStatusMediaPath(u, guruId)
  );
  if (bukanMilikSendiri) return { error: t("invalidParameters") };

  // Verifikasi isi objek: hanya JPEG/PNG/WebP maks 5 MB. Objek yang tidak lolos
  // dihapus supaya tidak menumpuk; ini menutup celah "bucket policy saja".
  if (storageConfigured()) {
    for (const path of mediaUrls.filter(isStatusMediaPath)) {
      const info = await objectInfo(path);
      const tipeOk =
        info !== null &&
        ["image/jpeg", "image/png", "image/webp"].includes(info.contentType);
      if (!tipeOk || (info?.size ?? 0) > 5 * 1024 * 1024) {
        await deleteObjects([path]);
        return { error: t("invalidParameters") };
      }
    }
  }

  if (!Number.isInteger(kelasId) || kelasId <= 0) {
    return { error: t("invalidParameters") };
  }

  if (mediaUrls.length === 0 && !kontenTeks) {
    return { error: t("statusContentRequired") };
  }

  if (kontenTeks.length > 1000) {
    return { error: t("statusContentMax") };
  }

  if (mediaUrls.length > 5) {
    return { error: t("statusMaxPhotos") };
  }

  if (penerimaPendaftaranIds.length === 0) {
    return { error: t("recipientsRequired") };
  }

  const [kelas] = await collect(
    db.orm.public.Kelas.where({ id: kelasId, guruId }).all()
  );
  if (!kelas) return { error: t("classNotOwned") };
  if (kelas.status === "dibatalkan") return { error: t("classCancelled") };
  if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
  }

  const roster = await collect(
    db.orm.public.Pendaftaran.where({ kelasId })
      .where((p) => p.status.in(["terdaftar", "tertunggak"]))
      .all()
  );
  const rosterMap = new Map(roster.map((r) => [r.id, r]));

  for (const pid of penerimaPendaftaranIds) {
    if (!rosterMap.has(pid)) {
      return { error: t("recipientsNotEnrolled") };
    }
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const kadaluarsaDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const kadaluarsaIso = kadaluarsaDate.toISOString();

  const statusRecord = await db.orm.public.StatusPembelajaran.create({
    kelasId,
    dibuatOleh: guruId,
    kontenTeks,
    mediaUrls: mediaUrls.length > 0 ? mediaUrls : null,
    status: "aktif",
    diterbitkanPada: nowIso,
    kadaluarsaPada: kadaluarsaIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await db.orm.public.AuditPerubahan.create({
    entitas: "status_pembelajaran",
    entitasId: statusRecord.id,
    aksi: "bagikan_status",
    sebelum: null,
    sesudah: {
      kelasId,
      penerimaCount: penerimaPendaftaranIds.length,
      fotoCount: mediaUrls.length,
      kadaluarsaPada: kadaluarsaIso,
    },
    alasan: "Unggah status pembelajaran untuk peserta kelas",
    aktorId: guruId,
    createdAt: nowIso,
  });

  revalidatePath("/[locale]/teacher/status", "page");
  revalidatePath("/[locale]/teacher/classes/[classId]", "page");
  revalidatePath("/[locale]/home", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

export async function hapusStatusPembelajaran(
  prevOrFormData: GuruState | FormData | Record<string, unknown>,
  maybeFormData?: FormData,
): Promise<GuruState> {
  const isDirectObject = typeof FormData !== "undefined" && !(prevOrFormData instanceof FormData) && !(maybeFormData instanceof FormData);
  let statusId: number;

  if (isDirectObject) {
    const obj = prevOrFormData as Record<string, unknown>;
    statusId = Number(obj.statusId);
  } else {
    const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
      ? maybeFormData
      : (prevOrFormData as FormData);
    statusId = Number(formData.get("status_id"));
  }

  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  if (!Number.isInteger(statusId) || statusId <= 0) {
    return { error: t("invalidParameters") };
  }

  const [existing] = await collect(
    db.orm.public.StatusPembelajaran.where({ id: statusId }).all()
  );
  if (!existing) return { error: t("entryNotFound") };

  // Sama seperti asesmen: wewenang ikut pemilik kelas saat ini, bukan penulis status.
  const [kelasPemilik] = await collect(
    db.orm.public.Kelas.where({ id: existing.kelasId, guruId }).all()
  );
  if (!kelasPemilik) return { error: t("classNotOwned") };

  const nowIso = new Date().toISOString();
  await db.orm.public.StatusPembelajaran.where({ id: statusId }).update({
    status: "dihapus_guru",
    updatedAt: nowIso,
  });

  await db.orm.public.AuditPerubahan.create({
    entitas: "status_pembelajaran",
    entitasId: statusId,
    aksi: "hapus_status_guru",
    sebelum: { status: existing.status },
    sesudah: { status: "dihapus_guru" },
    alasan: "Guru menghapus status pembelajaran miliknya",
    aktorId: guruId,
    createdAt: nowIso,
  });

  revalidatePath("/[locale]/teacher/status", "page");
  revalidatePath("/[locale]/home", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

async function guardUser(): Promise<{ id: number; role: string } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return { id: Number(session.user.id), role: session.user.role };
}

/**
 * Status hanya boleh disentuh penulisnya, guru pemilik kelas, admin, atau
 * orang tua yang punya pendaftaran di kelas itu. Tanpa ini, siapa pun yang
 * login bisa membaca daftar penonton atau menulis log "melihat status" untuk
 * status milik kelas lain.
 */
async function bolehAksesStatus(
  statusId: number,
  user: { id: number; role: string },
): Promise<boolean> {
  const status = await db.orm.public.StatusPembelajaran.where({ id: statusId }).first();
  if (!status) return false;
  if (user.role === "admin") return true;

  if (user.role === "guru") {
    if (status.dibuatOleh === user.id) return true;
    const kelas = await db.orm.public.Kelas.where({ id: status.kelasId }).first();
    return kelas?.guruId === user.id;
  }

  const anak = await collect(
    db.orm.public.Anak.where({ orangTuaId: user.id }).all(),
  );
  if (anak.length === 0) return false;
  const pendaftaran = await db.orm.public.Pendaftaran.where((p) =>
    p.kelasId.eq(status.kelasId),
  )
    .where((p) => p.anakId.in(anak.map((a) => a.id)))
    .first();
  if (!pendaftaran) return false;
  return ["terdaftar", "tertunggak", "menunggu_pembayaran"].includes(
    pendaftaran.status,
  );
}

export async function laporkanFotoStatus(
  prevOrFormData: { statusId: number; alasan: string; catatan?: string } | FormData | Record<string, unknown>,
  maybeFormData?: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const isDirectObject = typeof FormData !== "undefined" && !(prevOrFormData instanceof FormData) && !(maybeFormData instanceof FormData);
  let statusId: number;
  let alasan: string;
  let catatan: string = "";

  if (isDirectObject) {
    const obj = prevOrFormData as Record<string, unknown>;
    statusId = Number(obj.statusId);
    alasan = String(obj.alasan ?? "").trim();
    catatan = String(obj.catatan ?? "").trim();
  } else {
    const formData = (typeof FormData !== "undefined" && maybeFormData instanceof FormData)
      ? maybeFormData
      : (prevOrFormData as FormData);
    statusId = Number(formData.get("status_id"));
    alasan = String(formData.get("alasan") ?? "").trim();
    catatan = String(formData.get("catatan") ?? "").trim();
  }

  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const user = await guardUser();
  if (!user) return { error: t("sessionExpired") };

  if (!Number.isInteger(statusId) || statusId <= 0) {
    return { error: t("invalidParameters") };
  }
  if (!alasan || alasan.length < 5) {
    return { error: t("reportPhotoReasonMin") };
  }
  if (alasan.length > 500) {
    return { error: t("reportPhotoReasonMax") };
  }
  if (catatan.length > 1000) {
    return { error: t("notesMax") };
  }

  if (user.role === "orang_tua") {
    const [targetStatus] = await collect(
      db.orm.public.StatusPembelajaran.where({ id: statusId }).all()
    );
    if (!targetStatus) {
      return { error: t("entryNotFound") };
    }
    const children = await collect(
      db.orm.public.Anak.where({ orangTuaId: user.id }).all()
    );
    const childIds = children.map((c) => c.id);
    const enrollments = childIds.length
      ? await collect(
          db.orm.public.Pendaftaran.where((p) => p.anakId.in(childIds))
            .where((p) => p.kelasId.eq(targetStatus.kelasId))
            .all()
        )
      : [];
    if (enrollments.length === 0) {
      return { error: t("reportPhotoDenied") };
    }
  }

  const nowIso = new Date().toISOString();
  await db.orm.public.AuditPerubahan.create({
    entitas: "laporan_foto_status",
    entitasId: statusId,
    aksi: "lapor_foto",
    sebelum: null,
    sesudah: { alasan, catatan },
    alasan: "Orang tua mengajukan laporan foto pembelajaran privat",
    aktorId: user.id,
    createdAt: nowIso,
  });

  revalidatePath("/[locale]/home", "page");
  revalidatePath("/[locale]/schedule-attendance", "page");
  return { ok: true };
}

export async function bersihkanRetensiStatus({
  referensiWaktuIso,
  cronSecret,
}: {
  referensiWaktuIso?: string;
  cronSecret?: string;
} = {}): Promise<{ ok: boolean; error?: string; countArchived?: number; countPurged?: number }> {
  const user = await guardUser();
  const isAuthorizedAdmin = user?.role === "admin";
  const isAuthorizedCron = (() => {
    const expected = process.env.CRON_SECRET ?? "";
    if (!expected || !cronSecret) return false;
    const a = Buffer.from(cronSecret);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  })();

  if (!isAuthorizedAdmin && !isAuthorizedCron) {
    return { ok: false, error: "Akses ditolak: Hanya admin atau cron yang berwenang" };
  }

  const now = referensiWaktuIso ? new Date(referensiWaktuIso) : new Date();
  const nowIso = now.toISOString();

  const expiredActive = await collect(
    db.orm.public.StatusPembelajaran.where({ status: "aktif" }).all()
  );
  let countArchived = 0;
  for (const s of expiredActive) {
    if (s.kadaluarsaPada <= nowIso) {
      await db.orm.public.StatusPembelajaran.where({ id: s.id }).update({
        status: "diarsipkan",
        updatedAt: nowIso,
      });
      countArchived++;
    }
  }

  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  const retentionCutoffIso = new Date(now.getTime() - ninetyDaysMs).toISOString();

  // Arsip, hapus guru, dan tarik admin semuanya berakhir di pembersihan yang sama,
  // supaya objek storage tidak menumpuk tanpa pemilik.
  const purgeableStatuses = await collect(
    db.orm.public.StatusPembelajaran.where((s) =>
      s.status.in(["diarsipkan", "dihapus_guru", "ditarik_admin"])
    ).all()
  );
  let countPurged = 0;
  for (const s of purgeableStatuses) {
    if (s.diterbitkanPada <= retentionCutoffIso && s.mediaUrls !== null) {
      const paths = Array.isArray(s.mediaUrls)
        ? s.mediaUrls.map(String).filter(isStatusMediaPath)
        : [];
      if (paths.length > 0) {
        await deleteObjects(paths);
      }
      await db.orm.public.StatusPembelajaran.where({ id: s.id }).update({
        mediaUrls: null,
        updatedAt: nowIso,
      });
      countPurged++;
    }
  }

  return { ok: true, countArchived, countPurged };
}

// --- Rapor Siswa Akhir Semester ---

export async function simpanRaporSiswa({
  pendaftaranId,
  catatanRapor,
  terbitkan = false,
}: {
  pendaftaranId: number;
  catatanRapor: string;
  terbitkan?: boolean;
}): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  if (!Number.isInteger(pendaftaranId) || pendaftaranId <= 0) {
    return { error: t("invalidParameters") };
  }

  const [pendaftaran] = await collect(
    db.orm.public.Pendaftaran.where({ id: pendaftaranId }).all()
  );
  if (!pendaftaran) return { error: t("enrollmentNotFound") };

  const [kelas] = await collect(
    db.orm.public.Kelas.where({ id: pendaftaran.kelasId, guruId }).all()
  );
  if (!kelas) return { error: t("classNotOwned") };
  if (kelas.status === "dibatalkan") return { error: t("classCancelled") };
  if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
  }

  const cleanedCatatan = catatanRapor.trim();
  if (cleanedCatatan.length > 2000) {
    return { error: t("reportNoteMax") };
  }

  const nowIso = new Date().toISOString();
  await db.orm.public.Pendaftaran.where({ id: pendaftaranId }).update({
    catatanRapor: cleanedCatatan || null,
    raporDiterbitkanPada: terbitkan ? nowIso : pendaftaran.raporDiterbitkanPada,
    updatedAt: nowIso,
  });

  revalidatePath(`/[locale]/teacher/classes/${kelas.id}/reports`, "page");
  revalidatePath(`/[locale]/teacher/classes/${kelas.id}/reports/${pendaftaranId}`, "page");
  revalidatePath(`/[locale]/teacher/classes/${kelas.id}`, "page");
  return { ok: true };
}

export async function tarikRaporSiswa({
  pendaftaranId,
}: {
  pendaftaranId: number;
}): Promise<GuruState> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const guruId = await guardGuru();
  if (!guruId) return { error: t("sessionExpired") };

  const [pendaftaran] = await collect(
    db.orm.public.Pendaftaran.where({ id: pendaftaranId }).all()
  );
  if (!pendaftaran) return { error: t("enrollmentNotFound") };

  const [kelas] = await collect(
    db.orm.public.Kelas.where({ id: pendaftaran.kelasId, guruId }).all()
  );
  if (!kelas) return { error: t("classNotOwned") };
  if (kelas.status === "dibatalkan") return { error: t("classCancelled") };
  if (kelas.kuotaTerisi < kelas.kuotaMinimum) {
    return { error: t("classBelowMinQuota", { current: kelas.kuotaTerisi, min: kelas.kuotaMinimum }) };
  }

  await db.orm.public.Pendaftaran.where({ id: pendaftaranId }).update({
    raporDiterbitkanPada: null,
    updatedAt: new Date().toISOString(),
  });

  revalidatePath(`/[locale]/teacher/classes/${kelas.id}/reports`, "page");
  revalidatePath(`/[locale]/teacher/classes/${kelas.id}/reports/${pendaftaranId}`, "page");
  return { ok: true };
}

export interface StatusViewerItem {
  userId: number;
  userName: string;
  role: string;
  viewedAt: string;
}

export async function catatStatusDilihat(statusId: number): Promise<{ ok: boolean; error?: string }> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const user = await guardUser();
  if (!user) return { ok: false, error: t("sessionExpired") };

  if (!Number.isInteger(statusId) || statusId <= 0) {
    return { ok: false, error: t("invalidParameters") };
  }

  if (!(await bolehAksesStatus(statusId, user))) {
    return { ok: false, error: t("invalidParameters") };
  }

  // Cek apakah user sudah tercatat pernah melihat status ini
  const existingAudit = await collect(
    db.orm.public.AuditPerubahan.where({
      entitas: "status_pembelajaran",
      entitasId: statusId,
      aksi: "lihat_status",
      aktorId: user.id,
    }).all()
  );

  if (existingAudit.length === 0) {
    const nowIso = new Date().toISOString();
    await db.orm.public.AuditPerubahan.create({
      entitas: "status_pembelajaran",
      entitasId: statusId,
      aksi: "lihat_status",
      sebelum: null,
      sesudah: { userId: user.id, role: user.role },
      alasan: "Pengguna melihat status kegiatan pembelajaran",
      aktorId: user.id,
      createdAt: nowIso,
    });
  }

  return { ok: true };
}

export async function getStatusViewers(statusId: number): Promise<{ viewers: StatusViewerItem[]; error?: string }> {
  const locale = await getLocaleDariCookie();
  const t = await getTranslations({ locale, namespace: "teacher" });
  const user = await guardUser();
  if (!user) return { viewers: [], error: t("sessionExpired") };

  if (!Number.isInteger(statusId) || statusId <= 0) {
    return { viewers: [], error: t("invalidParameters") };
  }

  if (!(await bolehAksesStatus(statusId, user))) {
    return { viewers: [], error: t("invalidParameters") };
  }

  const logs = await collect(
    db.orm.public.AuditPerubahan.where({
      entitas: "status_pembelajaran",
      entitasId: statusId,
      aksi: "lihat_status",
    }).all()
  );

  if (logs.length === 0) {
    return { viewers: [] };
  }

  const actorIds = Array.from(new Set(logs.map((l) => l.aktorId)));
  const users = await collect(
    db.orm.public.User.where((u) => u.id.in(actorIds)).all()
  );
  const userMap = new Map(users.map((u) => [u.id, u]));

  const seenActors = new Set<number>();
  const viewers: StatusViewerItem[] = [];

  // Urutkan logs terbaru dulu
  logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  for (const log of logs) {
    if (seenActors.has(log.aktorId)) continue;
    seenActors.add(log.aktorId);
    const u = userMap.get(log.aktorId);
    viewers.push({
      userId: log.aktorId,
      userName: u?.name ?? `Pengguna #${log.aktorId}`,
      role: u?.role ?? 'orang_tua',
      viewedAt: log.createdAt,
    });
  }

  return { viewers };
}








