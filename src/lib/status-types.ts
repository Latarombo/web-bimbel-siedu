// Tipe bersama untuk status pembelajaran, dipakai halaman server dan komponen
// klien (hub status, editor story, viewer).
export interface StudentRecipient {
  pendaftaranId: number;
  anakId: number;
  namaAnak: string;
}

export interface ClassOption {
  id: number;
  nama: string;
  jenjang: string;
  students: StudentRecipient[];
}

export interface ExistingStatus {
  id: number;
  kelasId: number;
  kelasNama: string;
  kontenTeks: string;
  /** Signed URL siap render, atau token tema `bg:`. */
  mediaUrls: string[];
  status: string;
  diterbitkanPada: string;
  kadaluarsaPada: string;
  penerimaCount: number;
  viewCount?: number;
}
