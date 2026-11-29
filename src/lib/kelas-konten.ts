import { SITE, MAPS_SEARCH_URL, LOKASI_LAT, LOKASI_LNG } from "@/lib/site";

export type FasilitasItem = {
  id: string;
  judul: string;
  deskripsi: string;
};

/**
 * Daftar fasilitas standar paket bimbingan belajar Siedu.
 * Digunakan pada Halaman Detail Kelas (/classes/[id]).
 */
export const FASILITAS_KELAS: FasilitasItem[] = [
  {
    id: "tatap-muka",
    judul: "Tatap Muka Kelas Intensif",
    deskripsi: "Ruang kelas ber-AC dengan rasio tutor dan murid terukur.",
  },
  {
    id: "modul-cetak",
    judul: "Modul Cetak & Bank Soal",
    deskripsi: "Bahan ajar kurikulum sekolah terkini dan latihan variatif.",
  },
  {
    id: "bimbingan-pr",
    judul: "Bimbingan PR & Tugas Sekolah",
    deskripsi: "Pendampingan langsung menyelesaikan kesulitan PR harian.",
  },
  {
    id: "laporan-progres",
    judul: "Laporan Progres ke Orang Tua",
    deskripsi: "Presensi dan rekap nilai terpantau lewat portal wali.",
  },
  {
    id: "simulasi-ujian",
    judul: "Simulasi Ujian & Tryout",
    deskripsi: "Latihan berkala menjelang PTS, PAS, atau ujian sekolah.",
  },
  {
    id: "konsultasi-personal",
    judul: "Konsultasi Personal & Remedial",
    deskripsi: "Sesi tanya jawab ekstra untuk materi yang belum tuntas.",
  },
];

export type KetentuanItem = {
  judul: string;
  deskripsi: string;
};

export function getKetentuanPendaftaran(kuotaMinimum: number): KetentuanItem[] {
  return [
    {
      judul: "Batas Waktu Pembayaran",
      deskripsi:
        "Pembayaran harus diselesaikan maksimal 24 jam setelah invoice dibuat agar pendaftaran tidak otomatis dibatalkan sistem.",
    },
    {
      judul: "Kuota Minimum Kelas",
      deskripsi: `Kelas dimulai efektif setelah kuota minimum ${kuotaMinimum} siswa terpenuhi sebelum jadwal sesi perdana.`,
    },
    {
      judul: "Pengambilan Modul Materi",
      deskripsi:
        "Buku panduan dan modul cetak langsung dibagikan kepada siswa pada pertemuan tatap muka pertama di lokasi bimbel.",
    },
    {
      judul: "Skema Pelunasan & Cicilan",
      deskripsi:
        "Pendaftar yang memilih opsi DP wajib melunasi angsuran berikutnya secara mandiri sebelum tanggal jatuh tempo tiap bulan.",
    },
  ];
}

export function targetPembelajaran(mapel: string, jenjang: string): string[] {
  const m = mapel.toLowerCase();
  if (m.includes("matematika")) {
    if (jenjang === "TK") {
      return [
        "Pengenalan angka, hitung dasar, serta logika pola dan bentuk secara ceria dan interaktif.",
        "Stimulasi pemecahan masalah sederhana dan keterampilan motorik halus anak.",
        "Membangun rasa suka, percaya diri, dan antusiasme belajar berhitung sejak usia dini.",
      ];
    }
    if (jenjang === "SD") {
      return [
        "Penguasaan konsep berhitung esensial (pecahan, desimal, operasi hitung campuran, KPK & FPB).",
        "Kecakapan menalar soal cerita berbasis literasi numerasi AKM dan penerapan logika matematika.",
        "Kesiapan optimal menghadapi ulangan harian, ujian sekolah, dan asesmen kenaikan kelas.",
      ];
    }
    if (jenjang === "SMP") {
      return [
        "Pemahaman mendalam aljabar, geometri, persamaan linear, statistika, dan fungsi relasi.",
        "Kemampuan menyelesaikan latihan soal analitis tipe HOTS (Higher Order Thinking Skills).",
        "Kesiapan menghadapi asesmen sumatif semester dan pemantapan dasar matematika SMA.",
      ];
    }
    if (jenjang === "SMA") {
      return [
        "Penguasaan materi kalkulus, trigonometri analitik, matriks, dan peluang statistik.",
        "Latihan intensif pemecahan pola soal penalaran matematika untuk persiapan ujian dan seleksi PTN.",
        "Peningkatan penguasaan konsep penting guna mendukung peningkatan nilai rapor akademik.",
      ];
    }
  }
  if (m.includes("ipa") || m.includes("biologi") || m.includes("fisika") || m.includes("kimia")) {
    return [
      `Pemahaman konsep fundamental sains & materi kurikulum sekolah jenjang ${jenjang}.`,
      "Kemampuan analisis eksperimen, pemahaman rumus, dan penalaran ilmiah berbasis bukti.",
      "Kesiapan menghadapi ulangan harian, ujian semester, serta praktikum sekolah.",
    ];
  }
  if (m.includes("inggris") || m.includes("english")) {
    return [
      "Peningkatan kosakata (vocabulary), tata bahasa (grammar), dan kelancaran membaca teks.",
      "Kecakapan memahami teks bacaan (reading comprehension) dan menyusun kalimat terstruktur.",
      "Kesiapan menghadapi ujian sekolah, asesmen bahasa, dan tugas presentasi.",
    ];
  }
  return [
    `Penguasaan konsep inti kurikulum mata pelajaran ${mapel} jenjang ${jenjang}.`,
    "Pembahasan latihan soal variatif, penyelesaian tugas sekolah, dan konsultasi PR harian.",
    "Kesiapan matang menghadapi ulangan harian, asesmen tengah semester, dan ujian sekolah.",
  ];
}

/**
 * Menghitung opsi dan rincian cicilan berdasarkan batas tenor kelas.
 * Menjaga tenor selalu ter-clamp pada rentang [2, tenorMaksimum].
 */
export function hitungSkemaCicilan(params: {
  biayaPeriode: number;
  biayaDp: number | null;
  tenorMaksimum: number | null;
  tenorDipilih: number;
}) {
  const { biayaPeriode, biayaDp, tenorMaksimum, tenorDipilih } = params;
  const cicilanTersedia =
    biayaDp != null && tenorMaksimum != null && tenorMaksimum >= 2;
  const maxTenor = cicilanTersedia ? tenorMaksimum : 2;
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
  lat: number;
  lng: number;
  mapsUrl: string;
};

export const DEFAULT_LOKASI_KELAS = {
  nama: SITE.nama,
  alamat: SITE.alamat.join(", "),
  lat: LOKASI_LAT,
  lng: LOKASI_LNG,
  mapsUrl: MAPS_SEARCH_URL,
} as const;

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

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

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveLokasiKelas(kelas?: {
  lokasiNama?: string | null;
  lokasiAlamat?: string | null;
  lokasiLat?: string | number | null;
  lokasiLng?: string | number | null;
  lokasiMapsUrl?: string | null;
} | null): LokasiKelas {
  const nama = kelas?.lokasiNama?.trim() || SITE.nama;
  const rawAlamat = kelas?.lokasiAlamat?.trim();
  const alamat = rawAlamat || SITE.alamat.join(", ");
  const alamatLines = rawAlamat
    ? rawAlamat.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    : [...SITE.alamat];

  const latParsed =
    kelas?.lokasiLat !== null && kelas?.lokasiLat !== undefined && kelas?.lokasiLat !== ""
      ? Number(kelas.lokasiLat)
      : NaN;
  const lngParsed =
    kelas?.lokasiLng !== null && kelas?.lokasiLng !== undefined && kelas?.lokasiLng !== ""
      ? Number(kelas.lokasiLng)
      : NaN;

  const hasValidCoords =
    Number.isFinite(latParsed) &&
    Number.isFinite(lngParsed) &&
    latParsed >= -90 &&
    latParsed <= 90 &&
    lngParsed >= -180 &&
    lngParsed <= 180;

  const lat = hasValidCoords ? latParsed : LOKASI_LAT;
  const lng = hasValidCoords ? lngParsed : LOKASI_LNG;

  const rawMaps = kelas?.lokasiMapsUrl?.trim() ?? "";
  const mapsUrl =
    rawMaps && isSafeHttpUrl(rawMaps)
      ? rawMaps
      : hasValidCoords && (lat !== LOKASI_LAT || lng !== LOKASI_LNG)
        ? buildGoogleMapsUrl(lat, lng)
        : rawAlamat
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawAlamat)}`
          : MAPS_SEARCH_URL;

  return { nama, alamat, alamatLines, lat, lng, mapsUrl };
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
): string[] {
  return parseTargetPembelajaran(raw) ?? targetPembelajaran(mapel, jenjang);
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

export function resolveFasilitasKelas(raw?: string | null): KetentuanItem[] {
  return (
    parseJudulDeskripsiList(raw) ??
    FASILITAS_KELAS.map(({ judul, deskripsi }) => ({ judul, deskripsi }))
  );
}

export function resolveKetentuanPendaftaran(
  raw: string | null | undefined,
  kuotaMinimum: number,
): KetentuanItem[] {
  return parseJudulDeskripsiList(raw) ?? getKetentuanPendaftaran(kuotaMinimum);
}
