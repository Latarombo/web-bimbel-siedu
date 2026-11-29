# SPEC: Penyatuan Tanggal Selesai & Penutupan Pendaftaran Periode + Status Otomatis `selesai`

> **Status:** Approved (Dikonfirmasi oleh Pengguna pada 29 Nov 2026)  
> **Ruang Lingkup:** Skema Database (`PeriodePendaftaran`), Migrasi PostgreSQL/Supabase, Cron & Validasi Pendaftaran, Form & Tabel `/admin/periods`, serta referensi dashboard/detail kelas.

---

## 1. Objective & User Story

Menyederhanakan manajemen periode pendaftaran di `/admin/periods` dengan menyatukan kolom `tanggal_selesai` dan `tanggal_tutup_pendaftaran` menjadi satu kolom tunggal (`tanggal_selesai`), serta menambahkan perubahan status otomatis menjadi `selesai` saat periode melewati `tanggal_selesai` (berdasarkan tanggal kalender WIB).

### User Stories
1. **Sebagai Admin (`/admin/periods`):** Saat menambah atau mengedit semester/periode, saya hanya mengisi `Tanggal Mulai` dan `Tanggal Selesai` (yang sekaligus menjadi batas akhir pendaftaran) serta tetap dapat memilih status `dibuka`, `ditutup`, atau `selesai`.
2. **Sebagai Admin & Orang Tua:** Ketika tanggal hari ini (WIB) sudah melewati `tanggal_selesai`, status periode yang belum `selesai` otomatis berubah menjadi `selesai` (baik melalui cron berkala maupun sinkronisasi real-time saat membuka `/admin/periods`, `/admin/dashboard`, atau saat pendaftaran diajukan), sehingga pendaftaran baru otomatis ditolak.

---

## 2. Command Verifikasi

```bash
# 1. Emit kontrak Prisma Next setelah ubah contract.prisma
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma contract emit" < /dev/null

# 2. Verifikasi TypeScript bersih tanpa error
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Schema Changes

### A. Skema Prisma (`src/prisma/contract.prisma`)
- Pada model `PeriodePendaftaran`:
  - Hapus field `tanggalTutupPendaftaran DateString @map("tanggal_tutup_pendaftaran")`.
  - Hapus check constraint `@@check(expression: "tanggal_tutup_pendaftaran <= tanggal_selesai", name: "periode_tutup_dbl_selesai")`.
- Jalankan `npx prisma contract emit` untuk memperbarui `src/prisma/contract.json` dan `src/prisma/contract.d.ts`.
- Terapkan migrasi DDL pada PostgreSQL:
  ```sql
  ALTER TABLE public.periode_pendaftaran DROP CONSTRAINT IF EXISTS periode_tutup_dbl_selesai_08b65117;
  ALTER TABLE public.periode_pendaftaran DROP CONSTRAINT IF EXISTS periode_tutup_dbl_selesai;
  ALTER TABLE public.periode_pendaftaran DROP COLUMN IF EXISTS tanggal_tutup_pendaftaran;
  ```

### B. Helper Sinkronisasi & Validasi Tanggal WIB
- Tambahkan fungsi `syncExpiredPeriodes(): Promise<number>` di `src/lib/services/pendaftaran.ts`:
  - Hitung tanggal hari ini dalam zona waktu WIB (`Asia/Jakarta`, format `YYYY-MM-DD`).
  - Jalankan `UPDATE public.periode_pendaftaran SET status = 'selesai', updated_at = now() WHERE status <> 'selesai' AND tanggal_selesai < ${todayWib}`.
- Pada `createPendaftaran` (`src/lib/services/pendaftaran.ts`):
  - Ambil `status` dan `tanggal_selesai::text as tanggal_selesai` dari `periode_pendaftaran`.
  - Jika `todayWib > periode.tanggal_selesai`: jika `periode.status !== 'selesai'`, update status periode tersebut menjadi `'selesai'` di dalam transaksi atau langsung, dan kembalikan `{ ok: false, error: 'Pendaftaran semester ini tidak dibuka.' }`.
  - Jika `periode.status !== 'dibuka'`, kembalikan `{ ok: false, error: 'Pendaftaran semester ini tidak dibuka.' }`.
- Pada `savePeriode` (`src/app/actions/admin.ts`):
  - Hapus input dan validasi `tanggal_tutup_pendaftaran`.
  - Jika `todayWib > d.tanggal_selesai` dan `d.status !== 'selesai'`, tolak dengan pesan jelas agar tidak menyimpan periode kedaluwarsa dengan status `dibuka`/`ditutup`.

---

## 4. Vertical Slices & Task Breakdown

### Slice 1: Skema Database & Migrasi
- Hapus `tanggalTutupPendaftaran` & check constraint terkait di `src/prisma/contract.prisma`.
- Emit kontrak dengan `npx prisma contract emit`.
- Terapkan migrasi DDL pada tabel `public.periode_pendaftaran` (drop constraint terkait lalu drop kolom `tanggal_tutup_pendaftaran`).

### Slice 2: Auto-Selesai Periode & Guard Pendaftaran
- Implementasikan `syncExpiredPeriodes()` di `src/lib/services/pendaftaran.ts` + validasi `tanggal_selesai` di `createPendaftaran`.
- Panggil `syncExpiredPeriodes()` di:
  - `src/app/api/cron/check-timeout/route.ts` (kembalikan `periode_selesai` pada JSON response).
  - `src/app/[locale]/admin/periods/page.tsx` (sebelum memuat daftar periode).
  - `src/app/[locale]/admin/dashboard/page.tsx` (sebelum memuat periode aktif).

### Slice 3: Pembaruan UI & Form Admin
- `src/components/admin/periode-form.tsx`: hapus input `tanggal_tutup_pendaftaran`, gunakan grid 2 kolom (`tanggal_mulai` & `tanggal_selesai`).
- `src/components/admin/views/periods-view.tsx` & `src/app/[locale]/admin/periods/page.tsx`: hapus `tanggalTutupPendaftaran` & subtitle `"Tutup daftar: ..."`, pertahankan `Tanggal Mulai` & `Tanggal Selesai`.
- `src/app/[locale]/admin/classes/[classId]/page.tsx` & `src/app/[locale]/admin/dashboard/page.tsx`: ganti referensi `tanggalTutupPendaftaran` menjadi `tanggalSelesai`.
- `src/app/actions/admin.ts`: perbarui `periodeSchema` & `savePeriode` (validasi tanpa `tanggal_tutup_pendaftaran`, plus cek `tanggal_selesai < todayWib` untuk status non-`selesai`).
- `src/i18n/messages/{id,en}/adminForms.json`: hapus kunci usang jika tidak dipakai, tambahkan pesan validasi bila tanggal selesai sudah lewat.

---

## 5. Acceptance Criteria (Given-When-Then)

1. **AC-1 (Penyatuan Form & Tabel):** Given admin membuka `/admin/periods` dan menekan Tambah/Edit Semester, When form ditampilkan, Then hanya terdapat input `Nama semester`, `Tanggal mulai`, `Tanggal selesai`, dan `Status` (`dibuka`, `ditutup`, `selesai`) tanpa input terpisah untuk `Tutup pendaftaran`.
2. **AC-2 (Auto-Selesai via Cron & Real-Time):** Given ada periode berstatus `dibuka` atau `ditutup` dengan `tanggal_selesai < hari ini (WIB)`, When `/api/cron/check-timeout` dipanggil ATAU admin membuka `/admin/periods` / `/admin/dashboard`, Then status periode tersebut otomatis berubah menjadi `selesai`.
3. **AC-3 (Blokir Pendaftaran Melewati Tanggal):** Given periode masih berstatus `dibuka` di DB namun `hari ini (WIB) > tanggal_selesai`, When orang tua memanggil `createPendaftaran`, Then pendaftaran ditolak dan status periode disinkronkan menjadi `selesai`.
4. **AC-4 (Edit Status Admin):** Given `tanggal_selesai >= hari ini (WIB)`, When admin mengubah status antara `dibuka`, `ditutup`, dan `selesai`, Then perubahan tersimpan normal.
