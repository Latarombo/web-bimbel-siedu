export type ChildData = {
  id: number;
  nama: string;
  tanggalLahir: string;
  jenjangTerakhir: 'TK' | 'SD' | 'SMP' | 'SMA' | string | null;
  tingkat: string | null;
  emailNotifikasi: string | null;
  nomorTelepon: string | null;
  jumlahKelasAktif: number;
  isLocked: boolean;
  kelasAktif?: {
    mapel: string;
    guru: string;
  } | null;
  jadwal?: {
    hari: string;
    mulai: string;
    selesai: string;
    mapel: string;
    guru: string;
    tanggalBerikutnya: string | null;
  }[];
  presensi?: {
    total: number;
    hadir: number;
    izin: number;
    sakit: number;
    alpa: number;
  };
  persenHadir?: number | null;
};

export type JenjangStyle = {
  bgGradient: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  avatarBg: string;
  cardBorderHover: string;
  ringColor: string;
  accentText: string;
  lightGlow: string;
};

export const JENJANG_STYLES: Record<string, JenjangStyle> = {
  TK: {
    bgGradient: "bg-slate-50 dark:bg-slate-800/50",
    badgeBg: "bg-amber-50 dark:bg-amber-950/60",
    badgeText: "text-amber-800 dark:text-amber-200",
    badgeBorder: "border-amber-200/80 dark:border-amber-800",
    avatarBg: "bg-amber-500 text-white",
    cardBorderHover: "hover:border-amber-300 hover:shadow-amber-500/10",
    ringColor: "focus-visible:ring-amber-500",
    accentText: "text-amber-700",
    lightGlow: "bg-amber-400/15",
  },
  SD: {
    bgGradient: "bg-slate-50 dark:bg-slate-800/50",
    badgeBg: "bg-sky-50 dark:bg-sky-950/60",
    badgeText: "text-sky-800 dark:text-sky-200",
    badgeBorder: "border-sky-200/80 dark:border-sky-800",
    avatarBg: "bg-blue-600 text-white",
    cardBorderHover: "hover:border-sky-300 hover:shadow-sky-500/10",
    ringColor: "focus-visible:ring-blue-500",
    accentText: "text-sky-700",
    lightGlow: "bg-sky-400/15",
  },
  SMP: {
    bgGradient: "bg-slate-50 dark:bg-slate-800/50",
    badgeBg: "bg-indigo-50 dark:bg-indigo-950/60",
    badgeText: "text-indigo-800 dark:text-indigo-200",
    badgeBorder: "border-indigo-200/80 dark:border-indigo-800",
    avatarBg: "bg-indigo-600 text-white",
    cardBorderHover: "hover:border-indigo-300 hover:shadow-indigo-500/10",
    ringColor: "focus-visible:ring-indigo-500",
    accentText: "text-indigo-700",
    lightGlow: "bg-indigo-400/15",
  },
  SMA: {
    bgGradient: "bg-slate-50 dark:bg-slate-800/50",
    badgeBg: "bg-emerald-50 dark:bg-emerald-950/60",
    badgeText: "text-emerald-800 dark:text-emerald-200",
    badgeBorder: "border-emerald-200/80 dark:border-emerald-800",
    avatarBg: "bg-emerald-600 text-white",
    cardBorderHover: "hover:border-emerald-300 hover:shadow-emerald-500/10",
    ringColor: "focus-visible:ring-emerald-500",
    accentText: "text-emerald-700",
    lightGlow: "bg-emerald-400/15",
  },
  DEFAULT: {
    bgGradient: "bg-slate-50 dark:bg-slate-800/50",
    badgeBg: "bg-slate-100 dark:bg-slate-800",
    badgeText: "text-slate-700 dark:text-slate-200",
    badgeBorder: "border-slate-200 dark:border-slate-700",
    avatarBg: "bg-slate-700 text-white",
    cardBorderHover: "hover:border-blue-300 hover:shadow-blue-500/10",
    ringColor: "focus-visible:ring-blue-500",
    accentText: "text-blue-700",
    lightGlow: "bg-blue-400/15",
  },
};
