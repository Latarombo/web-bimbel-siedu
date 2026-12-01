export interface KelasKuotaInfo {
  status?: string;
  kuotaTerisi: number;
  kuotaMinimum: number;
}

/**
 * Kelas dianggap sudah dapat berjalan apabila statusnya aktif dan jumlah
 * siswa terdaftar memenuhi atau melampaui kuota minimum.
 */
export function kelasMemenuhiKuota(kelas: KelasKuotaInfo): boolean {
  if (kelas.status && kelas.status !== 'aktif') return false;
  return kelas.kuotaTerisi >= kelas.kuotaMinimum;
}

/**
 * Kelas masih menunggu kuota minimum apabila aktif tetapi jumlah siswa
 * terdaftar belum mencapai kuota minimum.
 */
export function kelasMenungguKuota(kelas: KelasKuotaInfo): boolean {
  if (kelas.status && kelas.status !== 'aktif') return false;
  return kelas.kuotaTerisi < kelas.kuotaMinimum;
}
