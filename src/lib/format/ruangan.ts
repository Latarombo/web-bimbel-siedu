import { labelHari } from '@/lib/format/label';

const URUTAN_HARI: Record<string, number> = {
    Senin: 1,
    Selasa: 2,
    Rabu: 3,
    Kamis: 4,
    Jumat: 5,
    Sabtu: 6,
    Minggu: 7,
};

/**
 * Meringkas alokasi ruang kelas dari daftar slot jadwal mingguan.
 * Jika seluruh slot menggunakan ruangan identik, mengembalikan satu nama ruangan.
 * Jika berbeda antar sesi, mengembalikan ringkasan per hari (mis. "Senin: Gedung A · Selasa: Gedung B").
 */
export function ringkasanRuanganJadwal(
    jadwal: readonly {
        hari: string;
        jamMulai?: string;
        tempat?: string | null;
    }[],
    locale: string = 'id',
): string | null {
    const terisi = jadwal
        .map((j) => ({
            hari: j.hari,
            jamMulai: j.jamMulai ?? '',
            tempat: (j.tempat ?? '').trim(),
        }))
        .filter((j) => j.tempat.length > 0)
        .sort(
            (a, b) =>
                (URUTAN_HARI[a.hari] ?? 99) - (URUTAN_HARI[b.hari] ?? 99) ||
                a.jamMulai.localeCompare(b.jamMulai),
        );

    if (terisi.length === 0) return null;

    const unik = [...new Set(terisi.map((e) => e.tempat))];
    if (unik.length === 1) return unik[0];

    return terisi
        .map((e) => `${labelHari(e.hari, locale)}: ${e.tempat}`)
        .join(' · ');
}
