# Spec: Paket Aman Penyederhanaan Skema (Index, Enum Mati, Dua Kolom Redundan)

## 1. Objective & User Story
Sebagai pengembang Siedu, saya ingin menghapus duplikasi struktural yang terbukti tidak menambah informasi, sehingga skema lebih ringkas tanpa mengubah perilaku aplikasi. Data produksi/dev 43/43 baris presensi membuktikan `presensi.jadwal_item_id` selalu sama dengan `sesi_pertemuan.jadwal_item_id`, dan 22/22 baris pendaftaran membuktikan `pendaftaran.periode_id` selalu sama dengan `kelas.periode_id`.

## 2. Verification Commands
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx eslint src/app/actions/teacher.ts src/lib/services/pendaftaran.ts src/lib/rapor.ts" < /dev/null
```

Migrasi diterapkan lewat `psql -f scripts/db/20261201_simplify_schema_safe_package.sql`.
`npx prisma db verify` belum bisa dipakai sebagai gerbang karena repo ini sudah drift
sebelum perubahan (migrasi `20261125T0625_remove_persetujuan_foto_from_anak` tidak pernah
diterapkan, 25 CHECK `*_len` hilang, RLS aktif di luar kontrak). Lihat catatan di laporan.

## 3. Data Contracts
- `contract.prisma`:
  - Hapus `enum StatusPengajuan` (duplikat `StatusPengajuanKoreksi`, nol pemakai).
  - `Pendaftaran`: hapus `periodeId` + relasi `periode` + `@@index([periodeId])`; partial unique menjadi `(anakId, kelasId)` karena satu kelas hanya milik satu periode.
  - `Presensi`: hapus `jadwalItemId` + relasi `jadwalItem` + `@@index([jadwalItemId])`; `sesiPertemuanId` wajib (`onDelete: Cascade`); unique menjadi `(pendaftaranId, sesiPertemuanId)`; hapus `@@index([pendaftaranId])` (tercakup unique).
  - `HasilPenilaian`: hapus `@@index([penilaianId])` (tercakup unique `(penilaianId, pendaftaranId)`).
  - `SesiPertemuan`: hapus `@@index([jadwalItemId])` (tercakup unique `(jadwalItemId, tanggalPertemuan)`).
- Kode yang menyesuaikan: `src/lib/services/pendaftaran.ts`, `src/app/actions/admin.ts`, `src/app/actions/teacher.ts`, halaman guru/admin yang membaca presensi, `src/lib/rapor.ts`.

## 4. Acceptance Criteria (Given-When-Then)
- **AC1: Presensi Tetap Tercatat per Sesi**
  - Given guru menyimpan presensi untuk satu sesi pertemuan.
  - When form disimpan.
  - Then satu baris `presensi` tersimpan dengan `sesi_pertemuan_id` terisi dan tanpa kolom `jadwal_item_id`.
- **AC2: Periode Pendaftaran Diturunkan dari Kelas**
  - Given pendaftaran baru dibuat.
  - When baris `pendaftaran` dibaca.
  - Then periodenya diambil dari `kelas.periode_id`, dan tidak ada kolom `pendaftaran.periode_id`.
- **AC3: Pencegahan Pendaftaran Ganda Tetap Berjalan**
  - Given anak dengan pendaftaran aktif di satu kelas.
  - When mendaftar lagi ke kelas yang sama pada periode yang sama.
  - Then partial unique `pendaftaran_aktif_unique (anak_id, kelas_id)` menolak, pesan error lama tetap tampil.
- **AC4: Tidak Ada Perubahan Perilaku Lain**
  - Given seluruh halaman admin/guru/orang tua.
  - When dijalankan.
  - Then query dan tampilan identik, hanya sumber kolom berpindah ke relasi.
- **AC5: Verifikasi Bersih**
  - Given migrasi diterapkan.
  - When `npx tsc --noEmit`, `npx eslint` pada file yang disentuh, dan uji invarian SQL dijalankan.
  - Then TypeScript lolos tanpa error, eslint tidak menambah error baru, dan uji invarian lolos (sesi wajib, duplikat ditolak, cascade jalan, partial unique menolak pendaftaran ganda).

## 5. Out-of-Scope
- `pembayaran.cicilan_ke` NULL sentinel, kolom lokasi `kelas.lokasi_lat/lng`, `sesi_pertemuan.tempat`, dan pembersihan akun uji (dibahas terpisah).
- Mengubah `presensi.tanggal_pertemuan` (tetap snapshot tanggal, dipakai lintas halaman).
