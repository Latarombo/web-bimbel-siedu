# Spec: Penyamaan Style Tabel Guru dengan Tabel Admin

Status: Implemented (Selesai & Terverifikasi tsc --noEmit)

## Objective & User Story
Sebagai guru yang menggunakan portal `/teacher/*`, saya ingin seluruh tabel data (aksi baris, kolom status, kolom pertemuan, dan tata letak sel) memiliki tampilan yang konsisten dengan tabel di portal Admin (`/admin/*`), sehingga pengalaman visual dan interaksi antarmuka terasa seragam di seluruh sistem Siedu.

## Verification Command
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; .\node_modules\.bin\tsc.cmd --noEmit" < /dev/null
```

## Contracts & Desain Teknis

1. **Shared Table Action Controls (`src/components/ui/table-action-button.tsx`)**
   - Mengekspor `TableActionIconButton` (`<button type="button">`) dan `TableActionIconLink` (`<Link>`) yang membungkus kontrol dengan `SimpleTooltip`.
   - Style identik dengan `RowActionIconBtn` / link aksi di `AdminTableShell`:
     - Borderless ghost icon button: `grid size-8 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600`
     - Ikon berukuran `size-4` (tanpa kotak/border putih, tanpa `shadow-2xs`, tanpa `opacity-70` saat idle).
     - `tone`:
       - `'neutral'`: `text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800`
       - `'primary'`: `text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/40`
       - `'danger'`: `text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40`
       - `'success'`: `text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40`
   - Container aksi pada sel tabel memakai `flex items-center justify-end gap-1`.

2. **Badge Status Standar Admin (`src/components/ui/badge.tsx`)**
   - Menambahkan varian `dark:` yang seimbang pada `Badge` (`slate`, `brand`, `amber`, `emerald`, `red`) agar tampil konsisten di Light Mode maupun Dark Mode.
   - Seluruh kolom `Status` pada tabel guru menggunakan komponen `<Badge tone={...}>...</Badge>` pill bulat ala Admin, menggantikan pola titik + teks polos maupun custom span `rounded px-2 py-0.5`.

3. **Kolom Pertemuan & Pembersihan Native `title` (`class-detail-view.tsx`)**
   - Kolom `Pertemuan` pada tab Nilai & Tugas di `/teacher/classes/[classId]` diubah dari chip kotak abu-abu (`rounded-md bg-slate-100 px-2 py-0.5`) menjadi teks tipografi bersih (`font-medium text-slate-900 dark:text-slate-100`), menampilkan `Pertemuan #X` dengan `<SimpleTooltip>` berisi label sesi lengkap (`a.sesiLabel`), tanpa atribut native `title`.
   - Menghapus seluruh atribut native `title` yang tersisa di tabel guru (sel nama siswa/tugas, tanggal, kelas, dan tombol aksi) agar konsisten dengan sistem Tooltip global (`SPEC-global-tooltip-system.md`).

4. **Penyelarasan Sel & Header Tabel Guru**
   - Kolom `Aksi` (`<th>` dan `<td>`): menyeragamkan padding ke `px-4 py-3` dan sticky right border `md:sticky md:right-0 md:border-l md:border-slate-200/80 md:dark:border-slate-800/80` sesuai `AdminTableShell`.
   - Cakupan komponen guru:
     - `src/components/teacher/classes/class-detail-view.tsx` (Tab Siswa, Tab Presensi & Sesi, Tab Nilai & Tugas)
     - `src/components/teacher/attendance/teacher-attendance-overview.tsx` (Tab Rekap Siswa & Tab Daftar Sesi)
     - `src/components/teacher/grades/teacher-grades-view.tsx` (Tabel Daftar Asesmen & Tabel Daftar Siswa)
     - `src/app/[locale]/(teacher)/teacher/classes/[classId]/reports/page.tsx` (Tabel Daftar Rapor Siswa)
     - `src/components/teacher/penilaian-form.tsx` & `src/components/teacher/attendance/attendance-table.tsx` (hapus native `title` tersisa pada kolom nama siswa).

## Acceptance Criteria (Given-When-Then)
1. **Given** guru membuka `/teacher/classes/[classId]` pada Tab Siswa, Presensi & Sesi, maupun Nilai & Tugas, **When** melihat kolom `Aksi`, **Then** seluruh tombol dan tautan aksi tampil sebagai borderless ghost icon button `size-8` dengan `SimpleTooltip` tanpa kotak border putih, identik dengan `/admin/classes`.
2. **Given** guru membuka `/teacher/classes/[classId]` pada Tab Presensi & Sesi atau Nilai & Tugas, **When** melihat kolom `Status`, **Then** status ditampilkan dengan komponen `<Badge tone="...">` pill standar Admin (emerald/amber/red/slate) dan mendukung tema gelap.
3. **Given** guru membuka `/teacher/classes/[classId]` pada Tab Nilai & Tugas, **When** melihat kolom `Pertemuan`, **Then** teks `Pertemuan #X` tampil sebagai tipografi bersih tanpa kotak abu-abu dan menggunakan `SimpleTooltip` tanpa native `title`.
4. **Given** guru membuka `/teacher/attendance`, `/teacher/grades`, dan `/teacher/classes/[classId]/reports`, **When** melihat tabel data, **Then** seluruh kolom `Status` memakai `<Badge>` dan seluruh kolom `Aksi` memakai borderless icon button + `SimpleTooltip` (`Eye`, `Pencil`, `ClipboardCheck`, `FileEdit`, dll.) ala Admin.

## Out-of-Scope
- Perubahan logika bisnis, query database, atau skema Prisma.
- Mengubah segmented radio/button status presensi `H/I/S/A` di `attendance-table.tsx` atau input spreadsheet di `penilaian-form.tsx` (karena keduanya kontrol input, bukan kolom `Aksi`/`Status` tabel data).
