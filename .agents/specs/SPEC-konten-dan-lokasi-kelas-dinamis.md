# SPEC: Lokasi Belajar, Target Pembelajaran, Fasilitas & Ketentuan Kelas Dinamis

> **Status:** Approved (Dikonfirmasi Pengguna pada 29 Nov 2026)  
> **Ruang Lingkup:** Skema Database (`Kelas`), Migrasi PostgreSQL/Supabase, Helper Konten & Lokasi (`src/lib/kelas-konten.ts`), Form Buat/Edit Kelas Admin (`KelasForm` + Peta Picker Leaflet + List Builder), Server Action `saveKelas`, serta Halaman Detail Kelas Publik, Checkout Pendaftaran, dan Tiket Kelas Orang Tua.

---

## 1. Objective & User Story

Mengubah empat blok informasi pelaksanaan kelas yang sebelumnya bersifat statis/hardcoded menjadi **dinamis per kelas** dan dapat dikelola langsung oleh Admin pada formulir Buat/Edit Kelas, dengan nilai default otomatis yang siap pakai:
1. **Lokasi Belajar:** Nama Lokasi/Gedung, Alamat Lengkap, Koordinat Peta (`Lat`, `Lng`) dengan pemilih peta interaktif Leaflet, dan Link Google Maps opsional (otomatis dibuat dari koordinat/alamat bila dikosongkan).
2. **Target Pembelajaran:** Daftar poin (`string[]`) dengan default otomatis berdasarkan `mapel` & `jenjang` kelas.
3. **Fasilitas & Pendampingan Belajar:** Daftar `{ judul, deskripsi }[]` dengan default 6 fasilitas standar Siedu.
4. **Ketentuan Pendaftaran & Pembayaran:** Daftar `{ judul, deskripsi }[]` dengan default 4 ketentuan standar (termasuk `kuotaMinimum`).

---

## 2. Command Verifikasi

```bash
# Emit kontrak Prisma Next
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma contract emit" < /dev/null

# Verifikasi TypeScript bersih
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Schema Changes

### A. Skema Database (`src/prisma/contract.prisma` — Model `Kelas`)
Tambahkan 8 kolom nullable pada model `Kelas` (nullable agar kelas lama otomatis fallback ke default):
- `lokasiNama String? @map("lokasi_nama")` (`length <= 120`)
- `lokasiAlamat String? @map("lokasi_alamat")` (`length <= 500`)
- `lokasiLat Decimal? @map("lokasi_lat")` (`>= -90 AND <= 90`)
- `lokasiLng Decimal? @map("lokasi_lng")` (`>= -180 AND <= 180`)
- `lokasiMapsUrl String? @map("lokasi_maps_url")` (`length <= 500`)
- `targetPembelajaran String? @map("target_pembelajaran")` (JSON array `string[]`, `length <= 4000`)
- `fasilitas String? @map("fasilitas")` (JSON array `{ judul: string; deskripsi: string }[]`, `length <= 6000`)
- `ketentuan String? @map("ketentuan")` (JSON array `{ judul: string; deskripsi: string }[]`, `length <= 6000`)

### B. Kontrak Resolusi & Fallback (`src/lib/kelas-konten.ts`)
- `resolveLokasiKelas(kelas)`: mengembalikan `{ nama, alamatLines, alamatText, lat, lng, mapsUrl }` dengan fallback ke `SITE`, `LOKASI_LAT`, `LOKASI_LNG`, dan auto-build Google Maps URL dari koordinat/alamat jika `lokasiMapsUrl` kosong.
- `resolveTargetPembelajaran(raw, mapel, jenjang)`: parse JSON `string[]`; bila kosong/invalid, fallback ke `targetPembelajaran(mapel, jenjang)`.
- `resolveFasilitasKelas(raw)`: parse JSON `{ judul, deskripsi }[]`; bila kosong/invalid, fallback ke `FASILITAS_KELAS`.
- `resolveKetentuanPendaftaran(raw, kuotaMinimum)`: parse JSON `{ judul, deskripsi }[]`; bila kosong/invalid, fallback ke `getKetentuanPendaftaran(kuotaMinimum)`.

---

## 4. Vertical Slices & Task Breakdown

### Slice 1: Skema Database & Migrasi
- Tambah kolom & check constraints pada model `Kelas` di `src/prisma/contract.prisma`.
- Jalankan `npx prisma contract emit` dan terapkan `ALTER TABLE public.kelas` via PostgreSQL/Supabase.

### Slice 2: Helper Resolusi & Validasi (`src/lib/kelas-konten.ts`)
- Tambahkan fungsi parsing & resolusi (`resolveLokasiKelas`, `resolveTargetPembelajaran`, `resolveFasilitasKelas`, `resolveKetentuanPendaftaran`, `defaultLokasiKelas`).

### Slice 3: Form Admin (`KelasForm`) & Server Action `saveKelas`
- **`src/components/admin/lokasi-peta-picker.tsx`**: Komponen dynamic Leaflet map picker (`next/dynamic` `ssr: false`) yang menampilkan marker posisi saat ini, mendukung klik peta / drag marker untuk mengubah `lat`/`lng`.
- **`src/components/admin/kelas-form.tsx`**:
  - Tambah bagian **Lokasi Belajar** (Nama Lokasi, Alamat Lengkap, Latitude, Longitude, Link Google Maps opsional, Peta Interaktif + tombol Reset Default).
  - Tambah bagian **Target Pembelajaran** (list builder dinamis terisi default sesuai `mapel` + `jenjang`, bisa tambah/hapus/edit & Reset Default).
  - Tambah bagian **Fasilitas & Pendampingan Belajar** (list builder `{ judul, deskripsi }`, terisi 6 default & Reset Default).
  - Tambah bagian **Ketentuan Pendaftaran & Pembayaran** (list builder `{ judul, deskripsi }`, terisi 4 default sesuai `kuotaMinimum` & Reset Default).
- **`src/app/actions/admin.ts`**:
  - Validasi Zod untuk seluruh field baru (`lokasi_*`, JSON `target_pembelajaran_json`, `fasilitas_json`, `ketentuan_json`) termasuk validasi URL (`http://`/`https://` jika diisi) dan rentang koordinat (`-90..90`, `-180..180`).
  - Simpan ke `Kelas`.
- **`src/app/[locale]/admin/classes/page.tsx`**, **`classes-view.tsx`**, **`classes/[classId]/edit/page.tsx`**, **`classes/[classId]/page.tsx`**:
  - Teruskan nilai default/tersimpan ke `KelasForm` dan tampilkan ringkasan lokasi belajar di tab Info Detail Kelas Admin.

### Slice 4: Sinkronisasi Tampilan Publik, Checkout, & Orang Tua
- **`src/app/[locale]/(public)/classes/[id]/page.tsx`**:
  - Render **Target Pembelajaran**, **Fasilitas & Pendampingan Belajar**, **Lokasi Belajar** (nama, alamat, link Google Maps, Peta Leaflet dinamis), dan **Ketentuan Pendaftaran & Pembayaran** dari data kelas (dengan fallback default).
- **`src/app/[locale]/(public)/classes/[id]/daftar/page.tsx`** & **`src/components/pendaftaran/daftar-form.tsx`**:
  - Render **Fasilitas & Pendampingan Belajar** dinamis milik kelas (bukan hanya konstanta global `FASILITAS_KELAS`).
- **`src/app/[locale]/(parent)/enrollments/[id]/page.tsx`**, **`payment-result/page.tsx`**, **`src/components/parent/class-ticket.tsx`**:
  - Kirim `branchAddress` dan `mapsUrl` (serta opsional `branchName`) ke `ClassTicket` dari `resolveLokasiKelas(kelas)`.

---

## 5. Acceptance Criteria (Given-When-Then)

1. **Nilai Default Otomatis di Form Buat Kelas:**
   - *Given* Admin membuka form Buat Kelas Baru, *When* Admin memilih mapel, jenjang, dan kuota minimum, *Then* Lokasi Belajar, Target Pembelajaran, Fasilitas & Pendampingan Belajar, dan Ketentuan Pendaftaran & Pembayaran sudah terisi default otomatis dan siap diedit atau langsung disimpan.
2. **Kustomisasi & Reset Default:**
   - *Given* Admin mengubah daftar Target/Fasilitas/Ketentuan atau memindahkan titik peta / alamat Lokasi Belajar, *When* form disimpan, *Then* perubahan tersimpan di database dan dapat diedit kembali atau di-reset ke default.
3. **Sinkronisasi Lintas Halaman:**
   - *Given* Kelas memiliki Lokasi Belajar, Target, Fasilitas, dan Ketentuan kustom, *When* orang tua/publik membuka `/classes/[id]`, `/classes/[id]/daftar`, dan Tiket Kelas di `/enrollments/[id]` / `payment-result`, *Then* seluruh halaman menampilkan data dinamis kelas tersebut.
4. **Backward Compatibility:**
   - *Given* Kelas lama memiliki kolom-kolom baru bernilai `NULL`, *When* halaman publik/orang tua/edit admin dibuka, *Then* sistem otomatis menampilkan nilai default tanpa error.

---

## 6. Out-of-Scope
- Tabel master lokasi cabang terpisah (lokasi disimpan per kelas dengan default dari `SITE`).
- Terjemahan otomatis dua bahasa untuk input teks kustom admin (konten kustom ditampilkan apa adanya sesuai input admin).
