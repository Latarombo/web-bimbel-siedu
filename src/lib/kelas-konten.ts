import { SITE, MAPS_SEARCH_URL, LOKASI_LAT, LOKASI_LNG } from "@/lib/site";

import type { TranslateFn } from "@/i18n/translate";

export type FasilitasItem = {
  id: string;
  judul: string;
  deskripsi: string;
};

export type KetentuanItem = {
  judul: string;
  deskripsi: string;
};

/**
 * Fasilitas standar paket bimbingan belajar Siedu (konten marketing).
 * `id` tetap slug stabil untuk pelacakan; teks diambil dari kamus `public`.
 */
const FASILITAS_KEYS = [
  { id: "tatap-muka", key: "tatapMuka" },
  { id: "modul-cetak", key: "modulCetak" },
  { id: "bimbingan-pr", key: "bimbinganPr" },
  { id: "laporan-progres", key: "laporanProgres" },
  { id: "simulasi-ujian", key: "simulasiUjian" },
  { id: "konsultasi-personal", key: "konsultasiPersonal" },
] as const;

export function getFasilitasKelas(t: TranslateFn): FasilitasItem[] {
  return FASILITAS_KEYS.map(({ id, key }) => ({
    id,
    judul: t(`fasilitas.${key}.title`),
    deskripsi: t(`fasilitas.${key}.desc`),
  }));
}

export function getKetentuanPendaftaran(
  kuotaMinimum: number,
  t: TranslateFn,
): KetentuanItem[] {
  return [
    {
      judul: t("ketentuan.paymentDeadline.title"),
      deskripsi: t("ketentuan.paymentDeadline.desc"),
    },
    {
      judul: t("ketentuan.minQuota.title"),
      deskripsi: t("ketentuan.minQuota.desc", { count: kuotaMinimum }),
    },
    {
      judul: t("ketentuan.modulePickup.title"),
      deskripsi: t("ketentuan.modulePickup.desc"),
    },
    {
      judul: t("ketentuan.installmentScheme.title"),
      deskripsi: t("ketentuan.installmentScheme.desc"),
    },
  ];
}

export function targetPembelajaran(
  mapel: string,
  jenjang: string,
  t: TranslateFn,
): string[] {
  const m = mapel.toLowerCase();
  if (m.includes("matematika")) {
    const level = jenjang.toLowerCase();
    if (level === "tk" || level === "sd" || level === "smp" || level === "sma") {
      return [0, 1, 2].map((i) => t(`targets.math.${level}.${i}`));
    }
  }
  if (
    m.includes("ipa") ||
    m.includes("biologi") ||
    m.includes("fisika") ||
    m.includes("kimia")
  ) {
    return [0, 1, 2].map((i) => t(`targets.science.${i}`, { level: jenjang }));
  }
  if (m.includes("inggris") || m.includes("english")) {
    return [0, 1, 2].map((i) => t(`targets.english.${i}`));
  }
  return [0, 1, 2].map((i) =>
    t(`targets.general.${i}`, { subject: mapel, level: jenjang }),
  );
}

const TENOR_MAKS_GLOBAL = 12;

/**
 * Menghitung opsi dan rincian cicilan berdasarkan batas tenor kelas dan sisa semester.
 * Menjaga tenor selalu ter-clamp pada rentang [2, efektifMaks].
 */
export function hitungSkemaCicilan(params: {
  biayaPeriode: number;
  biayaDp: number | null;
  tenorMaksimum: number | null;
  tenorDipilih: number;
  batasTenorSemester?: number;
}) {
  const {
    biayaPeriode,
    biayaDp,
    tenorMaksimum,
    tenorDipilih,
    batasTenorSemester,
  } = params;
  const batasSemester = batasTenorSemester ?? TENOR_MAKS_GLOBAL;
  const efektifMaks =
    tenorMaksimum != null ? Math.min(tenorMaksimum, batasSemester) : 0;
  const cicilanTersedia =
    biayaDp != null &&
    tenorMaksimum != null &&
    tenorMaksimum >= 2 &&
    batasSemester >= 2 &&
    efektifMaks >= 2;
  const maxTenor = cicilanTersedia ? efektifMaks : 2;
  const tenorMentah = Number.isFinite(tenorDipilih)
    ? Math.trunc(tenorDipilih)
    : 2;
  const tenor = Math.min(Math.max(tenorMentah, 2), maxTenor);
  const nCicilan = Math.max(tenor - 1, 1);
  const opsiTenor = cicilanTersedia
    ? Array.from({ length: maxTenor - 1 }, (_, i) => i + 2)
    : [];
  const estimasiCicilan =
    cicilanTersedia && biayaDp != null
      ? Math.floor(Math.max(0, biayaPeriode - biayaDp) / nCicilan)
      : 0;

  return {
    cicilanTersedia,
    tenor,
    nCicilan,
    opsiTenor,
    estimasiCicilan,
  };
}

export type LokasiKelas = {
  nama: string;
  alamat: string;
  alamatLines: string[];
  mapsUrl: string;
};

export const DEFAULT_LOKASI_KELAS = {
  nama: SITE.nama,
  alamat: SITE.alamat.join(", "),
  lat: LOKASI_LAT,
  lng: LOKASI_LNG,
  mapsUrl: MAPS_SEARCH_URL,
} as const;

export function extractCoordsFromMapsUrl(
  rawUrl: string,
): { lat: number; lng: number } | null {
  const url = rawUrl.trim();
  if (!url) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,
  ];

  for (const re of patterns) {
    const m = url.match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return {
        lat: Math.round(lat * 1_000_000) / 1_000_000,
        lng: Math.round(lng * 1_000_000) / 1_000_000,
      };
    }
  }
  return null;
}

export function resolveLokasiKelas(kelas?: {
  lokasiNama?: string | null;
  lokasiAlamat?: string | null;
} | null): LokasiKelas {
  const nama = kelas?.lokasiNama?.trim() || SITE.nama;
  const rawAlamat = kelas?.lokasiAlamat?.trim();
  const alamat = rawAlamat || SITE.alamat.join(", ");
  const alamatLines = rawAlamat
    ? rawAlamat.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    : [...SITE.alamat];

  // Tanpa koordinat tersimpan, tautan peta diturunkan dari alamat kelas.
  const mapsUrl = rawAlamat
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawAlamat)}`
    : MAPS_SEARCH_URL;

  return { nama, alamat, alamatLines, mapsUrl };
}

export function parseTargetPembelajaran(raw?: string | null): string[] | null {
  if (!raw?.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const items = parsed
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

export function resolveTargetPembelajaran(
  raw: string | null | undefined,
  mapel: string,
  jenjang: string,
  t: TranslateFn,
): string[] {
  return parseTargetPembelajaran(raw) ?? targetPembelajaran(mapel, jenjang, t);
}

export function parseJudulDeskripsiList(raw?: string | null): KetentuanItem[] | null {
  if (!raw?.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const items: KetentuanItem[] = [];
    for (const row of parsed) {
      if (row && typeof row === "object") {
        const judul =
          "judul" in row && typeof row.judul === "string" ? row.judul.trim() : "";
        const deskripsi =
          "deskripsi" in row && typeof row.deskripsi === "string"
            ? row.deskripsi.trim()
            : "";
        if (judul) {
          items.push({ judul, deskripsi });
        }
      }
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

export function resolveFasilitasKelas(
  raw: string | null | undefined,
  t: TranslateFn,
): KetentuanItem[] {
  return (
    parseJudulDeskripsiList(raw) ??
    getFasilitasKelas(t).map(({ judul, deskripsi }) => ({ judul, deskripsi }))
  );
}

export function resolveKetentuanPendaftaran(
  raw: string | null | undefined,
  kuotaMinimum: number,
  t: TranslateFn,
): KetentuanItem[] {
  return (
    parseJudulDeskripsiList(raw) ?? getKetentuanPendaftaran(kuotaMinimum, t)
  );
}
