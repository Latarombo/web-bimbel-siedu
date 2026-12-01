'use server';

import { z } from 'zod';
import { getTranslations } from 'next-intl/server';
import { getLocaleDariCookie } from '@/i18n/locale';

type Translator = Awaited<ReturnType<typeof getTranslations>>;
import { revalidatePath } from 'next/cache';
import { db } from '@/prisma/db';
import { auth } from '@/lib/auth';
import { collect } from '@/lib/collect';
import bcrypt from 'bcryptjs';
import {
    validateIndonesianPhone,
    getPhoneLookupVariants,
} from '@/lib/format/phone';
import { hariDariTanggal } from '@/lib/format/hari';
import {
    parseJudulDeskripsiList,
    parseTargetPembelajaran,
} from '@/lib/kelas-konten';

export type AdminState = {
    ok?: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
};

async function guardAdmin(): Promise<number | null> {
    const session = await auth();
    if (!session?.user || session.user.role !== 'admin') return null;
    return Number(session.user.id);
}

function fieldErr(
    parsed: {
        error: {
            issues: readonly {
                path: readonly PropertyKey[];
                message: string;
            }[];
        };
    },
    t: Translator,
): AdminState {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
        fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: t('validation.checkFields'), fieldErrors };
}

// --- E3 Periode ---
const periodeSchema = (t: Translator) =>
    z
        .object({
            nama: z
                .string()
                .trim()
                .min(2, t('validation.nameMin'))
                .max(100, t('validation.nameMax')),
            tanggal_mulai: z
                .string()
                .regex(/^\d{4}-\d{2}-\d{2}$/, t('validation.dateRequired')),
            tanggal_selesai: z
                .string()
                .regex(/^\d{4}-\d{2}-\d{2}$/, t('validation.dateRequired')),
            status: z.enum(
                ['dibuka', 'ditutup', 'selesai'],
                t('validation.invalid'),
            ),
        })
        .refine((d) => d.tanggal_mulai < d.tanggal_selesai, {
            message: t('validation.periodOrder'),
            path: ['tanggal_selesai'],
        });

export async function savePeriode(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    if (!(await guardAdmin())) return { error: t('validation.session') };
    const parsed = periodeSchema(t).safeParse(
        {
            nama: formData.get('nama'),
            tanggal_mulai: formData.get('tanggal_mulai'),
            tanggal_selesai: formData.get('tanggal_selesai'),
            status: formData.get('status'),
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);
    const periodeId = Number(formData.get('periode_id') ?? 0);
    const d = parsed.data;
    const todayWib = new Date(Date.now() + 7 * 3600_000)
        .toISOString()
        .slice(0, 10);
    if (d.tanggal_selesai < todayWib && d.status !== 'selesai') {
        return {
            error: t('validation.expiredPeriodStatus'),
            fieldErrors: { status: t('validation.expiredPeriodStatus') },
        };
    }
    const values = {
        nama: d.nama,
        tanggalMulai: d.tanggal_mulai,
        tanggalSelesai: d.tanggal_selesai,
        status: d.status,
    };
    if (periodeId > 0)
        await db.orm.public.PeriodePendaftaran.where({ id: periodeId }).update(
            values,
        );
    else await db.orm.public.PeriodePendaftaran.create(values);
    revalidatePath('/[locale]/admin/periods', 'page');
    revalidatePath('/[locale]/admin/dashboard', 'page');
    return { ok: true };
}

export async function hapusPeriodeAction(periodeId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(periodeId) || periodeId <= 0)
        return { error: t('crud.periodIdInvalid') };

    // Kelas dipakai sudah cukup: setiap pendaftaran menempel pada satu kelas,
    // dan kelas menempel pada satu periode.
    const kelasDipakai = await collect(
        db.orm.public.Kelas.where((k) => k.periodeId.eq(periodeId)).all(),
    );
    if (kelasDipakai.length > 0) {
        return {
            error: t('crud.periodInUse'),
        };
    }

    try {
        await db.orm.public.PeriodePendaftaran.where({ id: periodeId }).delete();
    } catch {
        return { error: t('crud.periodDeleteFailed') };
    }
    revalidatePath('/admin/periods');
    return { ok: true };
}

// --- E4 Guru ---
const guruSchema = (t: Translator) =>
    z.object({
        nama: z
            .string()
            .trim()
            .min(2, t('validation.nameMin'))
            .max(100, t('validation.nameMax')),
        email: z
            .string()
            .trim()
            .toLowerCase()
            .max(255)
            .email(t('validation.email')),
        password: z
            .string()
            .min(8, t('validation.passwordMin'))
            .max(72, t('validation.passwordMax'))
            .optional()
            .or(z.literal('')),
        alamat: z
            .string()
            .trim()
            .max(500, t('validation.addressMax'))
            .optional()
            .or(z.literal('')),
        nomor_telepon: z
            .string()
            .trim()
            .min(10, t('validation.phoneMin'))
            .max(15, t('validation.phoneMax')),
    });

export async function saveGuru(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    if (!(await guardAdmin())) return { error: t('validation.session') };
    const parsed = guruSchema(t).safeParse(
        {
            nama: formData.get('nama'),
            email: formData.get('email'),
            password: formData.get('password') ?? '',
            alamat: formData.get('alamat') ?? '',
            nomor_telepon: formData.get('nomor_telepon') ?? '',
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);
    const { nama, email, password, alamat, nomor_telepon } = parsed.data;
    const phoneCheck = validateIndonesianPhone(nomor_telepon);
    if (!phoneCheck.valid) {
        return {
            error: t('validation.checkFields'),
            fieldErrors: {
                nomor_telepon: t(
                    `validation.${phoneCheck.errorKey ?? 'phoneCharacters'}`,
                ),
            },
        };
    }
    const normalizedPhone = phoneCheck.normalized!;
    const guruId = Number(formData.get('guru_id') ?? 0);
    const phoneVariants = getPhoneLookupVariants(normalizedPhone);
    const phoneConflict = await db.orm.public.User.where((u) =>
        u.nomorTelepon.in(phoneVariants),
    ).first();
    if (phoneConflict && phoneConflict.id !== guruId) {
        return {
            error: t('validation.checkFields'),
            fieldErrors: {
                nomor_telepon: t('crud.phoneInUse'),
            },
        };
    }
    try {
        if (guruId > 0) {
            await db.orm.public.User.where({ id: guruId, role: 'guru' }).update(
                {
                    name: nama,
                    email,
                    alamat: alamat || null,
                    nomorTelepon: normalizedPhone,
                    ...(password
                        ? { password: await bcrypt.hash(password, 10) }
                        : {}),
                },
            );
        } else {
            if (!password)
                return {
                    error: t('validation.newTeacherPassword'),
                    fieldErrors: { password: t('validation.required') },
                };
            await db.orm.public.User.create({
                role: 'guru',
                name: nama,
                email,
                password: await bcrypt.hash(password, 10),
                alamat: alamat || null,
                nomorTelepon: normalizedPhone,
            });
        }
    } catch (e) {
        if (e instanceof Error && e.message.includes('duplicate key'))
            return { error: t('validation.emailDuplicate') };
        throw e;
    }
    revalidatePath('/admin/teachers');
    return { ok: true };
}

export async function hapusGuru(formData: FormData): Promise<void> {
    if (!(await guardAdmin())) return;
    const guruId = Number(formData.get('guru_id'));
    if (!Number.isInteger(guruId) || guruId <= 0) return;

    // FK Restrict di 4 tabel: tidak boleh ada kelas, pesan tidak langsung (tidak
    // ada kolom guru — diabaikan), presensi, atau nilai yang masih menunjuk akun
    // ini. Ditolak dengan pesan, bukan silent-fail: admin perlu tahu kenapa.
    const [kelasDipakai, presensiDipakai, nilaiDipakai] = await Promise.all([
        collect(db.orm.public.Kelas.where((k) => k.guruId.eq(guruId)).all()),
        collect(
            db.orm.public.Presensi.where((x) => x.dicatatOleh.eq(guruId)).all(),
        ),
        collect(
            db.orm.public.Penilaian.where((p) => p.dibuatOleh.eq(guruId)).all(),
        ),
    ]);
    if (
        kelasDipakai.length > 0 ||
        presensiDipakai.length > 0 ||
        nilaiDipakai.length > 0
    )
        return;

    try {
        await db.orm.public.User.where({ id: guruId, role: 'guru' }).delete();
    } catch {
        return; // balapan: dependensi muncul di antara cek dan delete
    }
    revalidatePath('/admin/teachers');
}

export async function hapusGuruAction(guruId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    if (!(await guardAdmin())) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(guruId) || guruId <= 0)
        return { error: t('crud.teacherIdInvalid') };

    const [kelasDipakai, presensiDipakai, nilaiDipakai] = await Promise.all([
        collect(db.orm.public.Kelas.where((k) => k.guruId.eq(guruId)).all()),
        collect(
            db.orm.public.Presensi.where((x) => x.dicatatOleh.eq(guruId)).all(),
        ),
        collect(
            db.orm.public.Penilaian.where((p) => p.dibuatOleh.eq(guruId)).all(),
        ),
    ]);
    if (
        kelasDipakai.length > 0 ||
        presensiDipakai.length > 0 ||
        nilaiDipakai.length > 0
    ) {
        return {
            error: t('crud.teacherInUse'),
        };
    }

    try {
        await db.orm.public.User.where({ id: guruId, role: 'guru' }).delete();
    } catch {
        return { error: t('crud.teacherDeleteFailed') };
    }
    revalidatePath('/admin/teachers');
    return { ok: true };
}

// --- E5 Kelas + jadwal ---
const HARI = [
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
    'Minggu',
] as const;

const kelasSchema = (t: Translator) =>
    z
        .object({
            nama: z
                .string()
                .trim()
                .min(2, t('validation.nameMin'))
                .max(120, t('validation.nameMax')),
            mapel: z
                .string()
                .trim()
                .min(2, t('validation.nameMin'))
                .max(100, t('validation.nameMax')),
            guru_id: z.coerce.number().int().positive(t('validation.teacher')),
            periode_id: z.coerce
                .number()
                .int()
                .positive(t('validation.period')),
            jenjang: z.enum(
                ['TK', 'SD', 'SMP', 'SMA'],
                t('validation.invalid'),
            ),
            tingkat: z
                .string()
                .trim()
                .max(30, t('validation.gradeMax'))
                .optional()
                .or(z.literal('')),
            deskripsi: z
                .string()
                .trim()
                .max(1000, t('validation.descriptionClassMax'))
                .optional()
                .or(z.literal('')),
            kuota_maksimum: z.coerce
                .number()
                .int()
                .min(1, t('validation.minOne'))
                .max(200, t('validation.maxQuota')),
            kuota_minimum: z.coerce
                .number()
                .int()
                .min(1, t('validation.minOne'))
                .max(200, t('validation.maxQuota')),
            biaya_periode: z.coerce
                .number()
                .positive(t('validation.positiveFee'))
                .max(999_999_999, t('validation.maxFee')),
            biaya_dp: z.coerce
                .number()
                .positive()
                .max(999_999_999, t('validation.maxFee'))
                .optional(),
            tenor_maksimum: z.coerce
                .number()
                .int()
                .min(2, t('validation.minTwo'))
                .max(12, t('validation.maxTenor'))
                .optional(),
            status: z.enum(['aktif', 'dibatalkan'], t('validation.invalid')),
            lokasi_nama: z
                .string()
                .trim()
                .max(120, t('validation.locationNameMax'))
                .optional()
                .or(z.literal('')),
            lokasi_alamat: z
                .string()
                .trim()
                .max(500, t('validation.locationAddressMax'))
                .optional()
                .or(z.literal('')),
            lokasi_lat: z.coerce
                .number()
                .min(-90, t('validation.latRange'))
                .max(90, t('validation.latRange'))
                .optional(),
            lokasi_lng: z.coerce
                .number()
                .min(-180, t('validation.lngRange'))
                .max(180, t('validation.lngRange'))
                .optional(),
            lokasi_maps_url: z
                .string()
                .trim()
                .max(500, t('validation.mapsUrlMax'))
                .refine(
                    (val) => {
                        if (!val) return true;
                        try {
                            const u = new URL(val);
                            return u.protocol === 'http:' || u.protocol === 'https:';
                        } catch {
                            return false;
                        }
                    },
                    { message: t('validation.mapsUrlInvalid') },
                )
                .optional()
                .or(z.literal('')),
        })
        .refine((d) => d.kuota_minimum <= d.kuota_maksimum, {
            message: t('validation.quotaOrder'),
            path: ['kuota_minimum'],
        })
        .refine((d) => d.biaya_dp == null || d.biaya_dp < d.biaya_periode, {
            message: t('validation.depositOrder'),
            path: ['biaya_dp'],
        });

export async function saveKelas(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    if (!(await guardAdmin())) return { error: t('validation.session') };
    const paymentMode = formData.get('payment_mode');
    const rawDp =
        paymentMode === 'lunas' ? undefined : formData.get('biaya_dp') || undefined;
    const rawTenor =
        paymentMode === 'lunas'
            ? undefined
            : formData.get('tenor_maksimum') || undefined;

    if (paymentMode === 'dp_cicilan' && (!rawDp || !rawTenor)) {
        const fieldErrors: Record<string, string> = {};
        if (!rawDp) fieldErrors.biaya_dp = t('validation.dpRequired');
        if (!rawTenor) fieldErrors.tenor_maksimum = t('validation.tenorRequired');
        return { error: t('validation.checkFields'), fieldErrors };
    }

    const rawLat = String(formData.get('lokasi_lat') ?? '').trim();
    const rawLng = String(formData.get('lokasi_lng') ?? '').trim();

    const parsed = kelasSchema(t).safeParse(
        {
            nama: formData.get('nama'),
            mapel: formData.get('mapel'),
            guru_id: formData.get('guru_id'),
            periode_id: formData.get('periode_id'),
            jenjang: formData.get('jenjang'),
            tingkat: formData.get('tingkat') ?? '',
            deskripsi: formData.get('deskripsi') ?? '',
            kuota_maksimum: formData.get('kuota_maksimum'),
            kuota_minimum: formData.get('kuota_minimum'),
            biaya_periode: formData.get('biaya_periode'),
            biaya_dp: rawDp,
            tenor_maksimum: rawTenor,
            status: formData.get('status'),
            lokasi_nama: formData.get('lokasi_nama') ?? '',
            lokasi_alamat: formData.get('lokasi_alamat') ?? '',
            lokasi_lat: rawLat === '' ? undefined : rawLat,
            lokasi_lng: rawLng === '' ? undefined : rawLng,
            lokasi_maps_url: formData.get('lokasi_maps_url') ?? '',
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);
    const d = parsed.data;

    const targetList = parseTargetPembelajaran(
        String(formData.get('target_pembelajaran_json') ?? ''),
    );
    const fasilitasList = parseJudulDeskripsiList(
        String(formData.get('fasilitas_json') ?? ''),
    );
    const ketentuanList = parseJudulDeskripsiList(
        String(formData.get('ketentuan_json') ?? ''),
    );
    const targetJson = targetList ? JSON.stringify(targetList) : null;
    const fasilitasJson = fasilitasList ? JSON.stringify(fasilitasList) : null;
    const ketentuanJson = ketentuanList ? JSON.stringify(ketentuanList) : null;

    if (
        (targetJson && targetJson.length > 4000) ||
        (fasilitasJson && fasilitasJson.length > 6000) ||
        (ketentuanJson && ketentuanJson.length > 6000)
    ) {
        const fieldErrors: Record<string, string> = {};
        if (targetJson && targetJson.length > 4000)
            fieldErrors.target_pembelajaran_json =
                t('crud.targetListTooLong');
        if (fasilitasJson && fasilitasJson.length > 6000)
            fieldErrors.fasilitas_json = t('crud.facilityListTooLong');
        if (ketentuanJson && ketentuanJson.length > 6000)
            fieldErrors.ketentuan_json = t('crud.termListTooLong');
        return { error: t('validation.checkFields'), fieldErrors };
    }
    // BR#12 dijaga CHECK DB: biaya_dp NULL ⇔ tenor_maksimum NULL
    if ((d.biaya_dp == null) !== (d.tenor_maksimum == null))
        return {
            error: t('validation.depositTerm'),
        };

    // BR#6: jadwal guru tidak boleh bentrok (periode sama, hari sama, jam beririsan) — level jadwal_item.
    const jadwalBaru: {
        hari: string;
        jamMulai: string;
        jamSelesai: string;
        tempat: string | null;
    }[] = [];
    for (let i = 0; i < 7; i += 1) {
        const hari = String(formData.get(`jadwal_hari_${i}`) ?? '');
        const jamMulai = String(formData.get(`jadwal_mulai_${i}`) ?? '');
        const jamSelesai = String(formData.get(`jadwal_selesai_${i}`) ?? '');
        const tempat = String(formData.get(`jadwal_tempat_${i}`) ?? '').trim();
        if (!hari && !jamMulai && !jamSelesai) continue;
        if (
            !HARI.includes(hari as never) ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(jamMulai) ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(jamSelesai)
        )
            return {
                error: t('validation.scheduleInvalid', { number: i + 1 }),
            };
        if (jamMulai >= jamSelesai)
            return {
                error: t('validation.scheduleOrder', { number: i + 1 }),
            };
        if (tempat.length > 150)
            return {
                error: t('validation.checkFields'),
                fieldErrors: { [`jadwal_tempat_${i}`]: t('validation.roomMax') },
            };
        jadwalBaru.push({
            hari,
            jamMulai,
            jamSelesai,
            tempat: tempat || null,
        });
    }
    if (jadwalBaru.length === 0)
        return { error: t('validation.scheduleRequired') };

    for (let a = 0; a < jadwalBaru.length; a += 1) {
        for (let b = a + 1; b < jadwalBaru.length; b += 1) {
            const sa = jadwalBaru[a];
            const sb = jadwalBaru[b];
            if (
                sa.hari === sb.hari &&
                sa.jamMulai < sb.jamSelesai &&
                sb.jamMulai < sa.jamSelesai
            ) {
                return {
                    error: `Jadwal bentrok di formulir: hari ${sa.hari} (${sa.jamMulai}–${sa.jamSelesai} bertabrakan dengan ${sb.jamMulai}–${sb.jamSelesai}).`,
                };
            }
        }
    }

    // ponytail: cek bentrok BR#6 dibaca semua jadwal guru lalu dibanding di JS —
    // interval overlap SQL antar-baris baru+lama rumit; upgrade jadi satu SQL bila kelas >ratusan.
    const kelasGuru = await collect(
        db.orm.public.Kelas.where((k) => k.guruId.eq(d.guru_id))
            .where((k) => k.periodeId.eq(d.periode_id))
            .where((k) => k.status.eq('aktif'))
            .all(),
    );
    const kelasId = Number(formData.get('kelas_id') ?? 0);
    const kelasIds = new Set(
        kelasGuru.map((k) => k.id).filter((cid) => cid !== kelasId),
    );
    const jadwalLama = await collect(db.orm.public.JadwalItem.all());
    const strip = (s: string) => s.slice(0, 5);
    for (const nl of jadwalBaru) {
        for (const ol of jadwalLama) {
            if (!kelasIds.has(ol.kelasId)) continue;
            if (ol.hari !== nl.hari) continue;
            if (
                strip(ol.jamMulai) < strip(nl.jamSelesai) &&
                strip(nl.jamMulai) < strip(ol.jamSelesai)
            )
                return {
                    error: t('validation.scheduleConflict', {
                        day: t(`days.${nl.hari}`),
                        start: strip(ol.jamMulai),
                        end: strip(ol.jamSelesai),
                    }),
                };
        }
    }

    const values = {
        nama: d.nama,
        mapel: d.mapel,
        guruId: d.guru_id,
        periodeId: d.periode_id,
        jenjang: d.jenjang,
        tingkat: d.tingkat?.trim() ? d.tingkat.trim() : null,
        deskripsi: d.deskripsi?.trim() ? d.deskripsi.trim() : null,
        kuotaMaksimum: d.kuota_maksimum,
        kuotaMinimum: d.kuota_minimum,
        biayaPeriode: String(d.biaya_periode),
        biayaDp: d.biaya_dp == null ? null : String(d.biaya_dp),
        tenorMaksimum: d.tenor_maksimum ?? null,
        lokasiNama: d.lokasi_nama?.trim() ? d.lokasi_nama.trim() : null,
        lokasiAlamat: d.lokasi_alamat?.trim() ? d.lokasi_alamat.trim() : null,
        lokasiLat: d.lokasi_lat != null ? String(d.lokasi_lat) : null,
        lokasiLng: d.lokasi_lng != null ? String(d.lokasi_lng) : null,
        lokasiMapsUrl: d.lokasi_maps_url?.trim() ? d.lokasi_maps_url.trim() : null,
        targetPembelajaran: targetJson,
        fasilitas: fasilitasJson,
        ketentuan: ketentuanJson,
        status: d.status,
    };
    let id = kelasId;
    if (kelasId > 0) {
        const existingJadwal = jadwalLama.filter((j) => j.kelasId === kelasId);
        const existingIds = existingJadwal.map((j) => j.id);
        const [existingKelasArr, sesiAda] = await Promise.all([
            collect(db.orm.public.Kelas.where({ id: kelasId }).all()),
            existingIds.length
                ? collect(
                      db.orm.public.SesiPertemuan.where((s) =>
                          s.jadwalItemId.in(existingIds),
                      ).all(),
                  )
                : Promise.resolve([]),
        ]);
        const existingKelas = existingKelasArr[0];
        if (existingKelas && d.kuota_maksimum < existingKelas.kuotaTerisi) {
            return {
                error: t('validation.checkFields'),
                fieldErrors: {
                    kuota_maksimum: t('validation.maxBelowFilled', {
                        filled: existingKelas.kuotaTerisi,
                    }),
                },
            };
        }
        const hasHistory = sesiAda.length > 0;
        const slotKey = (hari: string, mulai: string, selesai: string) =>
            `${hari}|${mulai.slice(0, 5)}|${selesai.slice(0, 5)}`;
        const existingByKey = new Map(
            existingJadwal.map((j) => [
                slotKey(String(j.hari), j.jamMulai, j.jamSelesai),
                j,
            ]),
        );
        if (hasHistory) {
            const newKeys = new Set(
                jadwalBaru.map((j) => slotKey(j.hari, j.jamMulai, j.jamSelesai)),
            );
            const sameSlots =
                existingByKey.size === newKeys.size &&
                [...newKeys].every((k) => existingByKey.has(k));
            if (!sameSlots) {
                return {
                    error: t('crud.scheduleLocked'),
                };
            }
        }
        await db.orm.public.Kelas.where({ id: kelasId }).update(values);
        if (!hasHistory) {
            await db.orm.public.JadwalItem.where((j) =>
                j.kelasId.eq(kelasId),
            ).delete();
            for (const j of jadwalBaru) {
                await db.orm.public.JadwalItem.create({
                    kelasId: id,
                    hari: j.hari as never,
                    jamMulai: j.jamMulai,
                    jamSelesai: j.jamSelesai,
                    tempat: j.tempat,
                });
            }
        } else {
            for (const j of jadwalBaru) {
                const existing = existingByKey.get(
                    slotKey(j.hari, j.jamMulai, j.jamSelesai),
                );
                if (existing && (existing.tempat ?? null) !== j.tempat) {
                    await db.orm.public.JadwalItem.where({
                        id: existing.id,
                    }).update({ tempat: j.tempat });
                }
            }
        }
    } else {
        const baru = await db.orm.public.Kelas.create(values);
        id = baru.id;
        for (const j of jadwalBaru) {
            await db.orm.public.JadwalItem.create({
                kelasId: id,
                hari: j.hari as never,
                jamMulai: j.jamMulai,
                jamSelesai: j.jamSelesai,
                tempat: j.tempat,
            });
        }
    }
    revalidatePath('/admin/classes');
    revalidatePath(`/admin/classes/${id}`);
    revalidatePath('/admin/schedule');
    revalidatePath('/classes');
    revalidatePath(`/classes/${id}`);
    return { ok: true };
}

export async function hapusKelasAction(kelasId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(kelasId) || kelasId <= 0)
        return { error: t('crud.classIdInvalid') };

    const [pendaftaranDipakai, penilaianDipakai, statusDipakai, jadwalKelas] =
        await Promise.all([
            collect(
                db.orm.public.Pendaftaran.where((p) =>
                    p.kelasId.eq(kelasId),
                ).all(),
            ),
            collect(
                db.orm.public.Penilaian.where((p) =>
                    p.kelasId.eq(kelasId),
                ).all(),
            ),
            collect(
                db.orm.public.StatusPembelajaran.where((s) =>
                    s.kelasId.eq(kelasId),
                ).all(),
            ),
            collect(
                db.orm.public.JadwalItem.where((j) =>
                    j.kelasId.eq(kelasId),
                ).all(),
            ),
        ]);

    if (
        pendaftaranDipakai.length > 0 ||
        penilaianDipakai.length > 0 ||
        statusDipakai.length > 0
    ) {
        return {
            error: t('crud.classInUse'),
        };
    }

    const jadwalIds = jadwalKelas.map((j) => j.id);
    if (jadwalIds.length > 0) {
        const sesiDipakai = await collect(
            db.orm.public.SesiPertemuan.where((s) =>
                s.jadwalItemId.in(jadwalIds),
            ).all(),
        );
        if (sesiDipakai.length > 0) {
            return {
                error: t('crud.classScheduleInUse'),
            };
        }
    }

    try {
        await db.orm.public.Kelas.where({ id: kelasId }).delete();
    } catch {
        return { error: t('crud.classDeleteFailed') };
    }
    revalidatePath('/admin/classes');
    revalidatePath('/admin/schedule');
    return { ok: true };
}

// E11 — Pesan Kontak: admin menandai status pesan masuk dari formulir /contact.
export async function ubahStatusPesan(formData: FormData): Promise<void> {
    const adminId = await guardAdmin();
    if (!adminId) return;
    const id = Number(formData.get('pesan_id'));
    const status = String(formData.get('status') ?? '');
    if (
        !Number.isInteger(id) ||
        !['baru', 'diproses', 'selesai'].includes(status)
    )
        return;
    await db.orm.public.PesanKontak.where((p) => p.id.eq(id)).update({
        status: status as 'baru' | 'diproses' | 'selesai',
        updatedAt: new Date().toISOString(),
    });
    revalidatePath('/admin/messages');
    revalidatePath('/admin/dashboard');
}

export async function hapusPesan(formData: FormData): Promise<void> {
    if (!(await guardAdmin())) return;
    const id = Number(formData.get('pesan_id'));
    if (!Number.isInteger(id)) return;
    await db.orm.public.PesanKontak.where((p) => p.id.eq(id)).delete();
    revalidatePath('/admin/messages');
    revalidatePath('/admin/dashboard');
}

export async function tarikStatusPembelajaranAdmin(
    statusId: number,
    alasan: string = 'Ditarik oleh admin',
): Promise<{ ok?: boolean; error?: string }> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };

    const [existing] = await collect(
        db.orm.public.StatusPembelajaran.where({ id: statusId }).all(),
    );
    if (!existing) return { error: t('crud.statusNotFound') };

    const nowIso = new Date().toISOString();
    await db.orm.public.StatusPembelajaran.where({ id: statusId }).update({
        status: 'ditarik_admin',
        updatedAt: nowIso,
    });

    await db.orm.public.AuditPerubahan.create({
        entitas: 'status_pembelajaran',
        entitasId: statusId,
        aksi: 'tarik_status_admin',
        sebelum: JSON.stringify({ status: existing.status }),
        sesudah: JSON.stringify({ status: 'ditarik_admin' }),
        alasan,
        aktorId: adminId,
        createdAt: nowIso,
    });

    revalidatePath('/[locale]/teacher/status', 'page');
    revalidatePath('/[locale]/home', 'page');
    revalidatePath('/[locale]/schedule-attendance', 'page');
    return { ok: true };
}

export async function konfirmasiPembayaranManualAdmin(
    pembayaranId: number,
    catatan: string = 'Pembayaran manual dikonfirmasi oleh admin',
): Promise<{ ok?: boolean; error?: string }> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };

    const [pembayaran] = await collect(
        db.orm.public.Pembayaran.where({ id: pembayaranId }).all(),
    );
    if (!pembayaran) return { error: t('crud.paymentNotFound') };
    if (pembayaran.status === 'berhasil')
        return { error: t('crud.paymentAlreadyPaid') };

    const nowIso = new Date().toISOString();
    const [pendaftaran] = await collect(
        db.orm.public.Pendaftaran.where({ id: pembayaran.pendaftaranId }).all(),
    );
    if (!pendaftaran) return { error: t('crud.enrollmentNotFound') };
    if (pendaftaran.status === 'dibatalkan')
        return {
            error: t('crud.enrollmentCancelled'),
        };

    await db.transaction(async (tx) => {
        await tx.orm.public.Pembayaran.where({ id: pembayaranId }).update({
            status: 'berhasil',
            dibayarPada: nowIso,
            referensiGateway:
                pembayaran.referensiGateway || `MANUAL-${Date.now()}`,
            updatedAt: nowIso,
        });

        // Pulihkan pendaftaran ke status terdaftar jika sebelumnya menunggu atau tertunggak
        if (
            pendaftaran.status === 'menunggu_pembayaran' ||
            pendaftaran.status === 'tertunggak'
        ) {
            await tx.orm.public.Pendaftaran.where({ id: pendaftaran.id }).update({
                status: 'terdaftar',
                updatedAt: nowIso,
            });
        }

        await tx.orm.public.AuditPerubahan.create({
            entitas: 'pembayaran',
            entitasId: pembayaranId,
            aksi: 'konfirmasi_bayar_manual',
            sebelum: JSON.stringify({
                status: pembayaran.status,
                dibayarPada: pembayaran.dibayarPada,
            }),
            sesudah: JSON.stringify({
                status: 'berhasil',
                dibayarPada: nowIso,
            }),
            alasan: catatan,
            aktorId: adminId,
            createdAt: nowIso,
        });
    });

    revalidatePath('/[locale]/admin/enrollments', 'page');
    revalidatePath(`/[locale]/admin/enrollments/${pendaftaran.id}`, 'page');
    revalidatePath('/[locale]/admin/enrollments/flagged', 'page');
    revalidatePath('/[locale]/admin/payments', 'page');
    revalidatePath('/[locale]/admin/reports', 'page');
    revalidatePath('/[locale]/admin/dashboard', 'page');
    return { ok: true };
}

function revalidateEnrollmentAndPaymentPaths(
    pendaftaranId: number,
    kelasId?: number,
) {
    revalidatePath('/[locale]/admin/enrollments', 'page');
    revalidatePath(`/[locale]/admin/enrollments/${pendaftaranId}`, 'page');
    revalidatePath('/[locale]/admin/enrollments/flagged', 'page');
    revalidatePath('/[locale]/admin/payments', 'page');
    revalidatePath('/[locale]/admin/classes', 'page');
    if (kelasId) {
        revalidatePath(`/[locale]/admin/classes/${kelasId}`, 'page');
    }
    revalidatePath('/[locale]/admin/reports', 'page');
    revalidatePath('/[locale]/admin/dashboard', 'page');
    revalidatePath('/[locale]/admin/audit-logs', 'page');
    revalidatePath('/[locale]/home', 'page');
    revalidatePath('/[locale]/enrollments', 'page');
    revalidatePath(`/[locale]/enrollments/${pendaftaranId}`, 'page');
    revalidatePath('/[locale]/payments', 'page');
}

export async function batalkanPendaftaranAdmin(
    pendaftaranId: number,
    alasan: string,
): Promise<{ ok?: boolean; error?: string }> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(pendaftaranId) || pendaftaranId <= 0) {
        return { error: t('crud.enrollmentIdInvalid') };
    }

    const cleanReason = alasan.trim();
    if (cleanReason.length < 3) {
        return { error: t('crud.reasonMin3') };
    }
    if (cleanReason.length > 500) {
        return { error: t('crud.reasonMax500') };
    }

    const nowIso = new Date().toISOString();
    const res = await db.transaction(async (tx) => {
        const [pendaftaran] = await collect(
            tx.query(
                db.raw
                    .sql`select id, status, kelas_id from public.pendaftaran where id = ${pendaftaranId} for update`
                    .returnsRow({
                        id: 'pg/int4@1',
                        status: 'pg/text@1',
                        kelas_id: 'pg/int4@1',
                    })
                    .build(),
            ),
        );
        if (!pendaftaran) {
            return { error: t('crud.enrollmentNotFound') };
        }
        if (pendaftaran.status === 'dibatalkan') {
            return { error: t('crud.enrollmentAlreadyCancelled') };
        }

        const pendingBills = await collect(
            tx.query(
                db.raw
                    .sql`select id from public.pembayaran where pendaftaran_id = ${pendaftaranId} and status = 'pending' for update`
                    .returnsRow({ id: 'pg/int4@1' })
                    .build(),
            ),
        );
        const pendingIds = pendingBills.map((b) => b.id);

        await tx.execute(
            db.raw
                .sql`update public.pendaftaran set status = 'dibatalkan', updated_at = now() where id = ${pendaftaranId}`
                .affectedCount()
                .build(),
        );

        if (pendingIds.length > 0) {
            await tx.execute(
                db.raw
                    .sql`update public.pembayaran set status = 'gagal', updated_at = now() where pendaftaran_id = ${pendaftaranId} and status = 'pending'`
                    .affectedCount()
                    .build(),
            );
        }

        await tx.execute(
            db.raw
                .sql`update public.kelas set kuota_terisi = greatest(kuota_terisi - 1, 0), updated_at = now() where id = ${pendaftaran.kelas_id}`
                .affectedCount()
                .build(),
        );

        await tx.orm.public.AuditPerubahan.create({
            entitas: 'pendaftaran',
            entitasId: pendaftaranId,
            aksi: 'batalkan_pendaftaran_admin',
            sebelum: JSON.stringify({
                status: pendaftaran.status,
                pendingPembayaranIds: pendingIds,
            }),
            sesudah: JSON.stringify({
                status: 'dibatalkan',
                dibatalkanPembayaranCount: pendingIds.length,
            }),
            alasan: cleanReason,
            aktorId: adminId,
            createdAt: nowIso,
        });

        return { ok: true, kelasId: pendaftaran.kelas_id };
    });

    if ('error' in res) return { error: res.error };

    revalidateEnrollmentAndPaymentPaths(pendaftaranId, res.kelasId);
    return { ok: true };
}

export async function batalkanPembayaranAdmin(
    pembayaranId: number,
    alasan: string,
): Promise<{ ok?: boolean; error?: string }> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(pembayaranId) || pembayaranId <= 0) {
        return { error: t('crud.paymentIdInvalid') };
    }

    const cleanReason = alasan.trim();
    if (cleanReason.length < 3) {
        return { error: t('crud.reasonMin3') };
    }
    if (cleanReason.length > 500) {
        return { error: t('crud.reasonMax500') };
    }

    const nowIso = new Date().toISOString();
    const todayWib = new Date(Date.now() + 7 * 3600_000)
        .toISOString()
        .slice(0, 10);

    const res = await db.transaction(async (tx) => {
        const [lockedPay] = await collect(
            tx.query(
                db.raw
                    .sql`select id, pendaftaran_id, status from public.pembayaran where id = ${pembayaranId} for update`
                    .returnsRow({
                        id: 'pg/int4@1',
                        pendaftaran_id: 'pg/int4@1',
                        status: 'pg/text@1',
                    })
                    .build(),
            ),
        );
        if (!lockedPay) {
            return { error: t('crud.paymentNotFound') };
        }
        if (lockedPay.status === 'gagal') {
            return { error: t('crud.paymentAlreadyFailed') };
        }

        const [existingPay] = await collect(
            tx.orm.public.Pembayaran.where({ id: pembayaranId }).all(),
        );

        const [lockedReg] = await collect(
            tx.query(
                db.raw
                    .sql`select id, status, kelas_id from public.pendaftaran where id = ${lockedPay.pendaftaran_id} for update`
                    .returnsRow({
                        id: 'pg/int4@1',
                        status: 'pg/text@1',
                        kelas_id: 'pg/int4@1',
                    })
                    .build(),
            ),
        );
        if (!lockedReg) {
            return { error: t('crud.enrollmentNotFound') };
        }

        const wasSuccess = lockedPay.status === 'berhasil';
        if (wasSuccess) {
            await tx.execute(
                db.raw
                    .sql`update public.pembayaran set status = 'gagal', dibayar_pada = null, updated_at = now() where id = ${pembayaranId}`
                    .affectedCount()
                    .build(),
            );
        } else {
            await tx.execute(
                db.raw
                    .sql`update public.pembayaran set status = 'gagal', updated_at = now() where id = ${pembayaranId}`
                    .affectedCount()
                    .build(),
            );
        }

        let nextRegStatus = lockedReg.status;
        if (wasSuccess && lockedReg.status !== 'dibatalkan') {
            const bills = await collect(
                tx.orm.public.Pembayaran.where({
                    pendaftaranId: lockedReg.id,
                }).all(),
            );
            const remainingSuccess = bills.some(
                (b) => b.id !== pembayaranId && b.status === 'berhasil',
            );
            if (!remainingSuccess) {
                nextRegStatus = 'menunggu_pembayaran';
            } else {
                const hasOverduePending = bills.some(
                    (b) =>
                        b.id !== pembayaranId &&
                        b.status === 'pending' &&
                        Boolean(b.jatuhTempo) &&
                        b.jatuhTempo! < todayWib,
                );
                nextRegStatus = hasOverduePending ? 'tertunggak' : 'terdaftar';
            }

            if (nextRegStatus !== lockedReg.status) {
                await tx.execute(
                    db.raw
                        .sql`update public.pendaftaran set status = ${nextRegStatus}, updated_at = now() where id = ${lockedReg.id}`
                        .affectedCount()
                        .build(),
                );
            }
        }

        await tx.orm.public.AuditPerubahan.create({
            entitas: 'pembayaran',
            entitasId: pembayaranId,
            aksi: wasSuccess
                ? 'void_pembayaran_admin'
                : 'batalkan_pembayaran_admin',
            sebelum: JSON.stringify({
                status: lockedPay.status,
                dibayarPada: existingPay?.dibayarPada ?? null,
                statusPendaftaran: lockedReg.status,
            }),
            sesudah: JSON.stringify({
                status: 'gagal',
                dibayarPada: wasSuccess
                    ? null
                    : (existingPay?.dibayarPada ?? null),
                statusPendaftaran: nextRegStatus,
            }),
            alasan: cleanReason,
            aktorId: adminId,
            createdAt: nowIso,
        });

        return {
            ok: true,
            pendaftaranId: lockedReg.id,
            kelasId: lockedReg.kelas_id,
        };
    });

    if ('error' in res) return { error: res.error };

    revalidateEnrollmentAndPaymentPaths(res.pendaftaranId, res.kelasId);
    return { ok: true };
}

export async function updateKontakWaliAdmin(
    userId: number,
    nomorTelepon: string,
    alamat?: string,
): Promise<{ ok?: boolean; error?: string }> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };

    const [user] = await collect(
        db.orm.public.User.where({ id: userId }).all(),
    );
    if (!user || user.role !== 'orang_tua')
        return { error: t('crud.parentNotFound') };

    const nowIso = new Date().toISOString();
    await db.orm.public.User.where({ id: userId }).update({
        nomorTelepon,
        alamat: alamat || null,
        updatedAt: nowIso,
    });

    await db.orm.public.AuditPerubahan.create({
        entitas: 'user',
        entitasId: userId,
        aksi: 'update_kontak_wali',
        sebelum: JSON.stringify({
            nomorTelepon: user.nomorTelepon,
            alamat: user.alamat,
        }),
        sesudah: JSON.stringify({
            nomorTelepon,
            alamat: alamat || null,
        }),
        alasan: 'Pembaruan kontak darurat oleh admin',
        aktorId: adminId,
        createdAt: nowIso,
    });

    revalidatePath('/[locale]/admin/parents', 'page');
    return { ok: true };
}

// --- CRUD Orang Tua (Admin) ---
const orangTuaSchema = (t: Translator) =>
    z.object({
        nama: z
            .string()
            .trim()
            .min(2, t('validation.nameMin'))
            .max(100, t('validation.nameMax')),
        email: z
            .string()
            .trim()
            .toLowerCase()
            .max(255)
            .email(t('validation.email')),
        password: z
            .string()
            .min(8, t('validation.passwordMin'))
            .max(72, t('validation.passwordMax'))
            .optional()
            .or(z.literal('')),
        alamat: z
            .string()
            .trim()
            .max(500, t('validation.addressMax'))
            .optional()
            .or(z.literal('')),
        nomor_telepon: z
            .string()
            .trim()
            .min(10, t('validation.phoneMin'))
            .max(15, t('validation.phoneMax')),
    });

export async function saveOrangTuaAdmin(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('validation.session') };

    const parsed = orangTuaSchema(t).safeParse(
        {
            nama: formData.get('nama'),
            email: formData.get('email'),
            password: formData.get('password') ?? '',
            alamat: formData.get('alamat') ?? '',
            nomor_telepon: formData.get('nomor_telepon') ?? '',
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);

    const { nama, email, password, alamat, nomor_telepon } = parsed.data;
    const phoneCheck = validateIndonesianPhone(nomor_telepon);
    if (!phoneCheck.valid) {
        return {
            error: t('validation.checkFields'),
            fieldErrors: {
                nomor_telepon: t(
                    `validation.${phoneCheck.errorKey ?? 'phoneCharacters'}`,
                ),
            },
        };
    }
    const normalizedPhone = phoneCheck.normalized!;
    const userId = Number(formData.get('user_id') ?? 0);
    const nowIso = new Date().toISOString();

    try {
        if (userId > 0) {
            const [existing] = await collect(
                db.orm.public.User.where({ id: userId, role: 'orang_tua' }).all(),
            );
            if (!existing) return { error: t('crud.parentNotFound') };
            await db.orm.public.User.where({
                id: userId,
                role: 'orang_tua',
            }).update({
                name: nama,
                email,
                alamat: alamat || null,
                nomorTelepon: normalizedPhone,
                updatedAt: nowIso,
                ...(password
                    ? { password: await bcrypt.hash(password, 10) }
                    : {}),
            });
            await db.orm.public.AuditPerubahan.create({
                entitas: 'user',
                entitasId: userId,
                aksi: 'update_orang_tua',
                sebelum: JSON.stringify({
                    name: existing.name,
                    email: existing.email,
                    nomorTelepon: existing.nomorTelepon,
                    alamat: existing.alamat,
                }),
                sesudah: JSON.stringify({
                    name: nama,
                    email,
                    nomorTelepon: normalizedPhone,
                    alamat: alamat || null,
                }),
                alasan: 'Pembaruan data orang tua oleh admin',
                aktorId: adminId,
                createdAt: nowIso,
            });
        } else {
            if (!password) {
                return {
                    error: t('crud.parentPasswordRequired'),
                    fieldErrors: { password: t('validation.required') },
                };
            }
            const created = await db.orm.public.User.create({
                role: 'orang_tua',
                name: nama,
                email,
                password: await bcrypt.hash(password, 10),
                alamat: alamat || null,
                nomorTelepon: normalizedPhone,
            });
            await db.orm.public.AuditPerubahan.create({
                entitas: 'user',
                entitasId: created.id,
                aksi: 'create_orang_tua',
                sesudah: JSON.stringify({
                    name: nama,
                    email,
                    nomorTelepon: normalizedPhone,
                }),
                alasan: 'Penambahan akun orang tua oleh admin',
                aktorId: adminId,
                createdAt: nowIso,
            });
        }
    } catch (e) {
        if (e instanceof Error && e.message.includes('duplicate key')) {
            return {
                error: t('crud.emailPhoneInUse'),
            };
        }
        throw e;
    }

    revalidatePath('/[locale]/admin/parents', 'page');
    revalidatePath('/[locale]/admin/students', 'page');
    return { ok: true };
}

export async function hapusOrangTuaAdmin(userId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(userId) || userId <= 0)
        return { error: t('crud.parentIdInvalid') };

    const [existing] = await collect(
        db.orm.public.User.where({ id: userId, role: 'orang_tua' }).all(),
    );
    if (!existing) return { error: t('crud.parentNotFound') };

    const anakList = await collect(
        db.orm.public.Anak.where((a) => a.orangTuaId.eq(userId)).all(),
    );
    if (anakList.length > 0) {
        const anakIds = anakList.map((a) => a.id);
        const pendaftaranAnak = await collect(
            db.orm.public.Pendaftaran.where((p) =>
                p.anakId.in(anakIds),
            ).all(),
        );
        if (pendaftaranAnak.length > 0) {
            return {
                error: t('crud.parentHasEnrollments'),
            };
        }
        return {
            error: t('crud.parentHasChildren'),
        };
    }

    try {
        await db.orm.public.User.where({
            id: userId,
            role: 'orang_tua',
        }).delete();
    } catch {
        return { error: t('crud.parentDeleteFailed') };
    }

    await db.orm.public.AuditPerubahan.create({
        entitas: 'user',
        entitasId: userId,
        aksi: 'hapus_orang_tua',
        sebelum: JSON.stringify({
            name: existing.name,
            email: existing.email,
            nomorTelepon: existing.nomorTelepon,
        }),
        alasan: 'Penghapusan akun orang tua oleh admin',
        aktorId: adminId,
        createdAt: new Date().toISOString(),
    });

    revalidatePath('/[locale]/admin/parents', 'page');
    revalidatePath('/[locale]/admin/students', 'page');
    return { ok: true };
}

// --- CRUD Anak (Admin) ---
const anakSchema = (t: Translator) =>
    z.object({
        orang_tua_id: z.coerce.number().int().positive(t('crud.parentRequired')),
        nama: z
            .string()
            .trim()
            .min(2, t('validation.nameMin'))
            .max(100, t('validation.nameMax')),
        tanggal_lahir: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, t('validation.dateRequired'))
            .refine((v) => new Date(v) <= new Date(), t('crud.birthDateFuture')),
        jenjang_terakhir: z.enum(['TK', 'SD', 'SMP', 'SMA'], t('validation.invalid')),
        tingkat: z
            .string()
            .trim()
            .max(30, t('validation.gradeMax'))
            .optional()
            .or(z.literal('')),
        nomor_telepon: z
            .string()
            .trim()
            .max(15, t('validation.phoneMax'))
            .optional()
            .or(z.literal('')),
        email: z
            .string()
            .trim()
            .max(255, t('validation.email'))
            .email(t('validation.email'))
            .optional()
            .or(z.literal('')),
        alamat: z
            .string()
            .trim()
            .max(500, t('validation.addressMax'))
            .optional()
            .or(z.literal('')),
    });

export async function saveAnakAdmin(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('validation.session') };

    const parsed = anakSchema(t).safeParse(
        {
            orang_tua_id: formData.get('orang_tua_id'),
            nama: formData.get('nama'),
            tanggal_lahir: formData.get('tanggal_lahir'),
            jenjang_terakhir: formData.get('jenjang_terakhir'),
            tingkat: formData.get('tingkat') ?? '',
            nomor_telepon: formData.get('nomor_telepon') ?? '',
            email: formData.get('email') ?? '',
            alamat: formData.get('alamat') ?? '',
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);

    const d = parsed.data;
    let normalizedHp: string | null = null;
    if (d.nomor_telepon) {
        const phoneCheck = validateIndonesianPhone(d.nomor_telepon);
        if (!phoneCheck.valid) {
            return {
                error: t('validation.checkFields'),
                fieldErrors: {
                    nomor_telepon: t(
                        `validation.${phoneCheck.errorKey ?? 'phoneCharacters'}`,
                    ),
                },
            };
        }
        normalizedHp = phoneCheck.normalized!;
    }

    const anakId = Number(formData.get('anak_id') ?? 0);
    const nowIso = new Date().toISOString();

    // BR#16: cegah duplikat (nama + tanggal_lahir) dalam satu akun orang tua
    const siblingList = await collect(
        db.orm.public.Anak.where((a) => a.orangTuaId.eq(d.orang_tua_id)).all(),
    );
    const dup = siblingList.find(
        (s) =>
            s.id !== anakId &&
            s.nama.trim().toLowerCase() === d.nama.toLowerCase() &&
            s.tanggalLahir === d.tanggal_lahir,
    );
    if (dup) {
        return {
            error: t('crud.childDuplicate'),
        };
    }

    if (anakId > 0) {
        const [existing] = await collect(
            db.orm.public.Anak.where({ id: anakId }).all(),
        );
        if (!existing) return { error: t('crud.childNotFound') };
        await db.orm.public.Anak.where({ id: anakId }).update({
            orangTuaId: d.orang_tua_id,
            nama: d.nama,
            tanggalLahir: d.tanggal_lahir,
            jenjangTerakhir: d.jenjang_terakhir,
            tingkat: d.tingkat || null,
            nomorTelepon: normalizedHp,
            email: d.email || null,
            alamat: d.alamat || null,
            updatedAt: nowIso,
        });
        await db.orm.public.AuditPerubahan.create({
            entitas: 'anak',
            entitasId: anakId,
            aksi: 'update_anak_admin',
            sebelum: JSON.stringify({
                nama: existing.nama,
                jenjangTerakhir: existing.jenjangTerakhir,
                tingkat: existing.tingkat,
                email: existing.email,
                alamat: existing.alamat,
            }),
            sesudah: JSON.stringify({
                nama: d.nama,
                jenjangTerakhir: d.jenjang_terakhir,
                tingkat: d.tingkat || null,
                email: d.email || null,
                alamat: d.alamat || null,
            }),
            alasan: 'Pembaruan data anak oleh admin',
            aktorId: adminId,
            createdAt: nowIso,
        });
    } else {
        const created = await db.orm.public.Anak.create({
            orangTuaId: d.orang_tua_id,
            nama: d.nama,
            tanggalLahir: d.tanggal_lahir,
            jenjangTerakhir: d.jenjang_terakhir,
            tingkat: d.tingkat || null,
            nomorTelepon: normalizedHp,
            email: d.email || null,
            alamat: d.alamat || null,
        });
        await db.orm.public.AuditPerubahan.create({
            entitas: 'anak',
            entitasId: created.id,
            aksi: 'create_anak_admin',
            sesudah: JSON.stringify({
                orangTuaId: d.orang_tua_id,
                nama: d.nama,
                jenjangTerakhir: d.jenjang_terakhir,
            }),
            alasan: 'Penambahan data anak oleh admin',
            aktorId: adminId,
            createdAt: nowIso,
        });
    }

    revalidatePath('/[locale]/admin/students', 'page');
    revalidatePath('/[locale]/admin/parents', 'page');
    return { ok: true };
}

export async function hapusAnakAdmin(anakId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(anakId) || anakId <= 0)
        return { error: t('crud.childIdInvalid') };

    const [existing] = await collect(
        db.orm.public.Anak.where({ id: anakId }).all(),
    );
    if (!existing) return { error: t('crud.childNotFound') };

    const pendaftaranAda = await collect(
        db.orm.public.Pendaftaran.where((p) => p.anakId.eq(anakId)).all(),
    );
    if (pendaftaranAda.length > 0) {
        return {
            error: t('crud.childHasEnrollments'),
        };
    }

    try {
        await db.orm.public.Anak.where({ id: anakId }).delete();
    } catch {
        return { error: t('crud.childDeleteFailed') };
    }

    await db.orm.public.AuditPerubahan.create({
        entitas: 'anak',
        entitasId: anakId,
        aksi: 'hapus_anak_admin',
        sebelum: JSON.stringify({
            nama: existing.nama,
            orangTuaId: existing.orangTuaId,
        }),
        alasan: 'Penghapusan data anak oleh admin',
        aktorId: adminId,
        createdAt: new Date().toISOString(),
    });

    revalidatePath('/[locale]/admin/students', 'page');
    revalidatePath('/[locale]/admin/parents', 'page');
    return { ok: true };
}

// --- CRUD JadwalItem (Admin) ---
const jadwalSchema = (t: Translator) =>
    z
        .object({
            kelas_id: z.coerce.number().int().positive(t('crud.classRequired')),
            hari: z.enum(HARI, t('validation.invalid')),
            jam_mulai: z
                .string()
                .regex(/^([01]\d|2[0-3]):[0-5]\d$/, t('crud.startTimeInvalid')),
            jam_selesai: z
                .string()
                .regex(/^([01]\d|2[0-3]):[0-5]\d$/, t('crud.endTimeInvalid')),
            tempat: z
                .string()
                .trim()
                .max(150)
                .optional()
                .or(z.literal('')),
        })
        .refine((d) => d.jam_mulai < d.jam_selesai, {
            message: t('crud.timeOrder'),
            path: ['jam_selesai'],
        });

export async function saveJadwalAdmin(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('validation.session') };

    const parsed = jadwalSchema(t).safeParse(
        {
            kelas_id: formData.get('kelas_id'),
            hari: formData.get('hari'),
            jam_mulai: String(formData.get('jam_mulai') ?? '').slice(0, 5),
            jam_selesai: String(formData.get('jam_selesai') ?? '').slice(0, 5),
            tempat: formData.get('tempat') ?? '',
        },
        { error: () => t('validation.invalid') },
    );
    if (!parsed.success) return fieldErr(parsed, t);

    const d = parsed.data;
    const jadwalId = Number(formData.get('jadwal_id') ?? 0);

    const [kelas] = await collect(
        db.orm.public.Kelas.where({ id: d.kelas_id }).all(),
    );
    if (!kelas) return { error: t('crud.classNotFound') };

    // Cek bentrok BR#6 jika kelas aktif
    if (kelas.status === 'aktif') {
        const [kelasGuru, semuaJadwal] = await Promise.all([
            collect(
                db.orm.public.Kelas.where((k) => k.guruId.eq(kelas.guruId))
                    .where((k) => k.periodeId.eq(kelas.periodeId))
                    .where((k) => k.status.eq('aktif'))
                    .all(),
            ),
            collect(db.orm.public.JadwalItem.all()),
        ]);
        const kelasIds = new Set(kelasGuru.map((k) => k.id));
        const strip = (s: string) => s.slice(0, 5);
        for (const ol of semuaJadwal) {
            if (ol.id === jadwalId) continue;
            if (!kelasIds.has(ol.kelasId)) continue;
            if (ol.hari !== d.hari) continue;
            if (
                strip(ol.jamMulai) < d.jam_selesai &&
                d.jam_mulai < strip(ol.jamSelesai)
            ) {
                return {
                    error: t('validation.scheduleConflict', {
                        day: t(`days.${d.hari}`),
                        start: strip(ol.jamMulai),
                        end: strip(ol.jamSelesai),
                    }),
                };
            }
        }
    }

    try {
        if (jadwalId > 0) {
            await db.orm.public.JadwalItem.where({ id: jadwalId }).update({
                kelasId: d.kelas_id,
                hari: d.hari,
                jamMulai: d.jam_mulai,
                jamSelesai: d.jam_selesai,
                tempat: d.tempat || null,
            });
        } else {
            await db.orm.public.JadwalItem.create({
                kelasId: d.kelas_id,
                hari: d.hari,
                jamMulai: d.jam_mulai,
                jamSelesai: d.jam_selesai,
                tempat: d.tempat || null,
            });
        }
    } catch (e) {
        if (e instanceof Error && e.message.includes('duplicate key')) {
            return { error: t('crud.scheduleDuplicate') };
        }
        throw e;
    }

    revalidatePath('/[locale]/admin/schedule', 'page');
    revalidatePath('/[locale]/admin/classes', 'page');
    return { ok: true };
}

export async function hapusJadwalAdmin(jadwalId: number): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };
    if (!Number.isInteger(jadwalId) || jadwalId <= 0)
        return { error: t('crud.scheduleIdInvalid') };

    const sesiAda = await collect(
        db.orm.public.SesiPertemuan.where((s) => s.jadwalItemId.eq(jadwalId)).all(),
    );
    if (sesiAda.length > 0) {
        return {
            error: t('crud.scheduleInUse'),
        };
    }

    try {
        await db.orm.public.JadwalItem.where({ id: jadwalId }).delete();
    } catch {
        return { error: t('crud.scheduleDeleteFailed') };
    }

    revalidatePath('/[locale]/admin/schedule', 'page');
    revalidatePath('/[locale]/admin/classes', 'page');
    return { ok: true };
}

const ruangSesiSchema = z.object({
    kelas_id: z.coerce.number().int().positive(),
    jadwal_item_id: z.coerce.number().int().positive(),
    tanggal_pertemuan: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    tempat: z
        .string()
        .trim()
        .max(150)
        .optional()
        .or(z.literal('')),
});

export async function simpanRuangSesiPertemuan(
    _prev: AdminState,
    formData: FormData,
): Promise<AdminState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'adminForms' });
    const adminId = await guardAdmin();
    if (!adminId) return { error: t('crud.sessionExpired') };

    const parsed = ruangSesiSchema.safeParse({
        kelas_id: formData.get('kelas_id'),
        jadwal_item_id: formData.get('jadwal_item_id'),
        tanggal_pertemuan: formData.get('tanggal_pertemuan'),
        tempat: formData.get('tempat') ?? '',
    });
    if (!parsed.success) {
        return {
            error:
                parsed.error.issues[0]?.message ??
                t('crud.roomAdjustInvalid'),
        };
    }

    const { kelas_id, jadwal_item_id, tanggal_pertemuan, tempat } = parsed.data;
    const tempatBersih = tempat?.trim() ? tempat.trim() : null;

    const [kelasArr, jadwalArr, sesiArr] = await Promise.all([
        collect(db.orm.public.Kelas.where({ id: kelas_id }).all()),
        collect(db.orm.public.JadwalItem.where({ id: jadwal_item_id }).all()),
        collect(
            db.orm.public.SesiPertemuan.where({
                jadwalItemId: jadwal_item_id,
                tanggalPertemuan: tanggal_pertemuan,
            }).all(),
        ),
    ]);
    const kelas = kelasArr[0];
    const slot = jadwalArr[0];
    if (!kelas || !slot || slot.kelasId !== kelas.id) {
        return { error: t('crud.scheduleSlotNotFound') };
    }

    const [periode] = await collect(
        db.orm.public.PeriodePendaftaran.where({ id: kelas.periodeId }).all(),
    );
    const existingSesi = sesiArr[0];

    if (!existingSesi) {
        if (
            !periode ||
            tanggal_pertemuan < periode.tanggalMulai ||
            tanggal_pertemuan > periode.tanggalSelesai
        ) {
            return {
                error: t('crud.dateOutsidePeriod'),
            };
        }
        if (hariDariTanggal(tanggal_pertemuan) !== slot.hari) {
            return {
                error: t('crud.dateWrongWeekday'),
            };
        }
        if (tempatBersih === null) {
            return { ok: true };
        }
        await db.orm.public.SesiPertemuan.create({
            jadwalItemId: slot.id,
            tanggalPertemuan: tanggal_pertemuan,
            jamMulai: slot.jamMulai,
            jamSelesai: slot.jamSelesai,
            tempat: tempatBersih,
        });
    } else {
        await db.orm.public.SesiPertemuan.where({ id: existingSesi.id }).update(
            { tempat: tempatBersih },
        );
    }

    revalidatePath('/admin/classes');
    revalidatePath(`/admin/classes/${kelas_id}`);
    revalidatePath('/admin/schedule');
    return { ok: true };
}
