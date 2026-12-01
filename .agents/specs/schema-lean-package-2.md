# Spec: Paket 2 — Pengecilan Kolom dan Perbaikan Best Practice

## 1. Objective & User Story
Sebagai pengembang Siedu, saya ingin membuang kolom yang tidak pernah dipakai dan memperbaiki
representasi data yang belum tepat, sebelum aplikasi di-deploy. DB masih kosong sehingga
perubahan tipe dan drop kolom tidak memerlukan migrasi data.

## 2. Verification Commands
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx eslint src/app/actions/admin.ts src/app/actions/teacher.ts src/lib/kelas-konten.ts src/components/admin/kelas-form.tsx" < /dev/null
```
Migrasi: `psql -f scripts/db/20261201_schema_lean_package_2.sql`.

## 3. Data Contracts
- `anak.alamat` dibuang (29/29 NULL; alur orang tua tidak pernah mengisi).
- `users.email_verified_at` dibuang (39/40 NULL; tidak ada gerbang verifikasi email).
- `kelas.deskripsi` dibuang (14/14 NULL; tumpang tindih dengan target/fasilitas/ketentuan).
- `kelas.lokasi_lat`, `lokasi_lng`, `lokasi_maps_url` dibuang (0/14 terisi). Lokasi kelas kini
  hanya `lokasi_nama` + `lokasi_alamat`; tautan peta diturunkan dari alamat.
- `status_pembelajaran.media_urls`: text CSV -> `jsonb` (kontrak: `Jsonb?`).
- `audit_perubahan.sebelum` / `sesudah`: text JSON -> `jsonb` (kontrak: `Jsonb?`).
- Trigger `set_updated_at` pada 13 tabel: mengisi `updated_at` hanya bila baris tidak
  menyebutkan nilainya, sehingga backdating untuk uji cron tetap bisa.

## 4. Acceptance Criteria (Given-When-Then)
- **AC1: Kolom Mati Hilang**
  - Given skema diterapkan.
  - When membaca `information_schema.columns`.
  - Then `anak.alamat`, `users.email_verified_at`, `kelas.deskripsi`, `kelas.lokasi_lat`,
    `kelas.lokasi_lng`, `kelas.lokasi_maps_url` tidak ada.
- **AC2: media_urls dan Audit Ber-jsonb**
  - Given baris baru ditulis lewat aplikasi.
  - When dibaca kembali.
  - Then `media_urls` berupa array JSON dan `sebelum`/`sesudah` berupa objek JSON, tanpa
    `JSON.parse`/`JSON.stringify` di kode.
- **AC3: Trigger updated_at**
  - Given baris diubah tanpa menyebut `updated_at`.
  - When UPDATE dijalankan.
  - Then `updated_at` terisi `now()`; bila UPDATE menyebut nilai eksplisit, nilai itu dipertahankan.
- **AC4: Verifikasi Bersih**
  - Given semua perubahan diterapkan.
  - When `npx tsc --noEmit` dan eslint pada file yang disentuh dijalankan.
  - Then tidak ada error baru.

## 5. Out-of-Scope
- `presensi.tanggal_pertemuan` dan `jadwal_item.tempat` (duplikat yang benar secara model, tapi
  19 file dan tidak sepadan menjelang deploy).
- RLS: tetap aktif tanpa policy (deny-all untuk anon/authenticated). `db verify` tetap tidak bisa
  hijau karena kontrak tidak mendeklarasikan RLS; ini kondisi lama, bukan akibat paket ini.
