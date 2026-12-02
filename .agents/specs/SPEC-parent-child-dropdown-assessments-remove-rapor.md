# Technical Specification: Filter Anak Dropdown, Penghapusan Sistem Rapor, dan Pemisahan Halaman Penilaian & Tugas

## 1. Objective & Scope
1. **Filter Anak Berbentuk Dropdown:** Mengganti kontrol filter anak berbentuk deretan tombol/pill pada `/schedule-attendance`, `/assessments` (halaman baru), dan `/payments` menjadi `FilterDropdown` yang seragam dan ringkas.
2. **Penghapusan Sistem E-Rapor:** Menghapus seluruh fitur E-Rapor akademik (halaman, komponen, helper `src/lib/rapor.ts`, server actions, template WA rapor, dan tautan UI di Portal Guru & Portal Orang Tua), dengan tetap mempertahankan Laporan Keuangan Admin (`/admin/reports`) dan tidak mengubah skema kolom database (`catatan_rapor`, `rapor_diterbitkan_pada`).
3. **Pemisahan Halaman Penilaian & Tugas + Navigasi Sidebar:** Memisahkan tab `"Penilaian & Tugas Kelas"` (`?tab=nilai`) keluar dari `/schedule-attendance` menjadi halaman mandiri `/assessments` di Portal Orang Tua, serta menambahkan item navigasinya ke `ParentSidebar` (`src/app/[locale]/(parent)/layout.tsx`), `PARENT_PREFIXES` (`src/proxy.ts`), dan `robots.ts`.

---

## 2. Verification Commands
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & File Plan

### A. Filter Anak Dropdown
- **Komponen Baru:** `src/components/parent/parent-child-filter.tsx` (`"use client"`)
  - Props:
    ```typescript
    export interface ChildFilterOption {
      id: number;
      nama: string;
      jenjangTerakhir?: string | null;
    }
    ```
  - Menggunakan `FilterDropdown` dari `@/components/ui/filter-dropdown`.
  - Mendukung mode callback (`onChange`) maupun navigasi URL (`basePath` + optional `preserveParams` seperti `tab`).
- **Pemakai:**
  1. `src/app/[locale]/(parent)/schedule-attendance/page.tsx` (`anak.length > 1`)
  2. `src/app/[locale]/(parent)/assessments/page.tsx` (`anak.length > 1`)
  3. `src/components/parent/payments/payment-center-client.tsx` (`anakList.length > 1` atau `> 0` konsisten sebagai `FilterDropdown` di baris kontrol/filter).

### B. Penghapusan Sistem E-Rapor
- **File yang dihapus:**
  - `src/lib/rapor.ts`
  - `src/app/[locale]/(parent)/enrollments/[id]/report/page.tsx`
  - `src/components/parent/reports/parent-report-view.tsx`
  - `src/app/[locale]/(teacher)/teacher/classes/[classId]/reports/page.tsx`
  - `src/app/[locale]/(teacher)/teacher/classes/[classId]/reports/[enrollmentId]/page.tsx`
  - `src/components/teacher/reports/report-editor-view.tsx`
- **File yang dibersihkan dari tautan/aksi E-Rapor:**
  - `src/app/actions/teacher.ts`: hapus `simpanRaporSiswa` dan `tarikRaporSiswa` (plus revalidate `/reports` jika ada di action lain — cek ulang seluruh file).
  - `src/lib/whatsapp.ts`: hapus `createReportCardWaLink` jika tidak dipakai lagi.
  - `src/app/[locale]/(parent)/home/page.tsx`: hapus tautan `"Buka Rapor Semester →"` di atas grafik nilai.
  - `src/app/[locale]/(parent)/enrollments/[id]/page.tsx`: hapus banner akses rapor belajar semester.
  - `src/components/teacher/classes/class-detail-view.tsx`: hapus tombol/tautan ke `/teacher/classes/${classId}/reports` (baik di toolbar Roster maupun di panel Aksi & Rekap).
  - `src/components/teacher/classes/student-profile-drawer.tsx`: hapus tautan ke `/teacher/classes/${classId}/reports/${student.id}`.
  - `src/components/teacher/teacher-header.tsx`: hapus kondisi `!pathname.includes('/reports')`.
  - `scripts/seed-demo.ts`: hapus pengisian `catatanRapor` & `raporDiterbitkanPada` bila tidak diperlukan lagi (opsional, pastikan `tsc` bersih).

### C. Pemisahan Halaman `/assessments` & Sidebar Orang Tua
- **Rute Baru:** `src/app/[locale]/(parent)/assessments/page.tsx`
  - Auth guard `session?.user`, ambil `Anak`, `Pendaftaran` aktif (`menunggu_pembayaran`, `terdaftar`, `tertunggak` + filter `kelasMemenuhiKuota(pend.kelas)`), `Penilaian` (`draf = false`), `HasilPenilaian`, `SesiPertemuan`, dan `Kelas` secara paralel.
  - Mendukung filter `?anakId=...` via `ParentChildFilter` dropdown.
  - Menampilkan header ringkas (judul + metrik total asesmen & nilai rata-rata atau jumlah dinilai), daftar hasil penilaian & tugas kelas (atau empty state dashed bersih).
- **`src/app/[locale]/(parent)/schedule-attendance/page.tsx`:**
  - Hapus tab `nilai` beserta query `penilaianTerbit` & `semuaHasilPenilaian` yang tidak lagi dibutuhkan di halaman ini (meninggalkan `jadwal` & `presensi` saja, serta mendukung backward-compat redirect `?tab=nilai` ke `/assessments` jika ada bookmark lama!).
- **Navigasi & Proteksi:**
  - `src/components/parent/parent-sidebar.tsx`: tambah ikon `award` (`Award` dari `lucide-react`) pada `ParentNavItem['icon']` & `ICONS`.
  - `src/app/[locale]/(parent)/layout.tsx`: tambah `{ name: tr('navAssessments'), href: '/assessments', icon: 'award' }` di `navGroupLearning` (setelah `Jadwal & Presensi`).
  - `src/proxy.ts`: tambahkan `'/assessments'` ke `PARENT_PREFIXES`.
  - `src/app/robots.ts`: tambahkan `'/assessments'` ke `disallow`.
  - `src/app/actions/teacher.ts`: tambahkan `revalidatePath('/[locale]/assessments', 'page')` di action penilaian/nilai yang sebelumnya merevalidate `/schedule-attendance` (atau tetap keduanya agar presensi & nilai selalu segar).

---

## 4. Acceptance Criteria (Given-When-Then)
1. **Given** orang tua membuka `/schedule-attendance`, `/assessments`, atau `/payments`, **When** memiliki lebih dari 1 anak (atau `> 0` di `/payments`), **Then** filter anak tampil sebagai dropdown (`FilterDropdown`), bukan deretan tombol/pill.
2. **Given** fitur E-Rapor telah dihapus, **When** pengguna menelusuri `/home`, `/enrollments/[id]`, dan portal guru `/teacher/classes/[classId]`, **Then** tidak ada lagi tombol/tautan/rute E-Rapor, sementara `/admin/reports` tetap berfungsi normal.
3. **Given** orang tua membuka portal orang tua, **When** melihat sidebar navigasi, **Then** tersedia item terpisah untuk `Penilaian & Tugas` (`/assessments`) yang menampilkan daftar penilaian & tugas kelas anak dengan filter anak dropdown, sedangkan `/schedule-attendance` hanya menampilkan tab `Jadwal Belajar` dan `Presensi & Kehadiran` (dan `?tab=nilai` dialihkan ke `/assessments`).

---

## 5. Out-of-Scope
- Menghapus kolom database `catatan_rapor` dan `rapor_diterbitkan_pada` di Supabase / `contract.prisma`.
- Mengubah/menghapus halaman Laporan Keuangan Admin (`/admin/reports`).
- Memecah halaman `/teacher/grades` di Portal Guru.
