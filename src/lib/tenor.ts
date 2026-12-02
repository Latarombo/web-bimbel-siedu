const MS_PER_DAY = 86_400_000;
const HARI_PER_CICILAN = 30;
const TENOR_MAKS_GLOBAL = 12;

export type BatasTenorSemester = {
  sisaHari: number;
  maksCicilan: number;
  maksTenor: number;
  cicilanDiizinkan: boolean;
};

/**
 * Menghitung batas tenor bulanan dari sisa durasi semester hingga `tanggalSelesai` (YYYY-MM-DD).
 * Setiap tahap cicilan berjarak 30 hari; jika sisa hari < 30, tidak ada cicilan bulanan yang muat
 * sehingga `cicilanDiizinkan = false` (maksTenor = 1).
 */
export function batasTenorDariSemester(
  tanggalSelesai: string | null | undefined,
  hariIniWib: string,
): BatasTenorSemester {
  if (!tanggalSelesai || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalSelesai)) {
    return {
      sisaHari: Number.POSITIVE_INFINITY,
      maksCicilan: TENOR_MAKS_GLOBAL - 1,
      maksTenor: TENOR_MAKS_GLOBAL,
      cicilanDiizinkan: true,
    };
  }
  const endMs = Date.parse(`${tanggalSelesai}T00:00:00Z`);
  const todayMs = Date.parse(`${hariIniWib}T00:00:00Z`);
  if (!Number.isFinite(endMs) || !Number.isFinite(todayMs)) {
    return {
      sisaHari: Number.POSITIVE_INFINITY,
      maksCicilan: TENOR_MAKS_GLOBAL - 1,
      maksTenor: TENOR_MAKS_GLOBAL,
      cicilanDiizinkan: true,
    };
  }
  const sisaHari = Math.max(0, Math.floor((endMs - todayMs) / MS_PER_DAY));
  const maksCicilan = Math.min(
    TENOR_MAKS_GLOBAL - 1,
    Math.floor(sisaHari / HARI_PER_CICILAN),
  );
  const cicilanDiizinkan = maksCicilan >= 1;
  return {
    sisaHari,
    maksCicilan,
    maksTenor: cicilanDiizinkan ? 1 + maksCicilan : 1,
    cicilanDiizinkan,
  };
}
