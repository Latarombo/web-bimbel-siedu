# SPEC: Pembatasan Panjang Kolom Tabel (Truncate + Tooltip) & Konsistensi Input Jadwal

> **Modul ID:** `table-truncate-tooltip-dan-schedule-input`  
> **Aktor:** Administrator (`role: admin`), Guru (`role: guru`)  
> **Status:** Ready for Implementation  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [SPEC-table-ux-freeze-truncate-hairline.md](./SPEC-table-ux-freeze-truncate-hairline.md), [SPEC-global-tooltip-system.md](./SPEC-global-tooltip-system.md)

---

## 1. Objective & User Story

### Konteks & Masalah
1. Pada tabel `/admin/schedule`, kolom **Tempat / Alamat** masih memakai `line-clamp-2` tanpa `truncate` satu baris dan tanpa tooltip saat di-hover; kolom **Kelas & Pengajar** juga belum dibatasi lebar dan belum ber-tooltip.
2. Pada form jadwal di `/admin/schedule`, input `tempat` sudah dibatasi `maxLength={150}` sesuai constraint DB (`jadwal_tempat_len <= 150` di `src/prisma/contract.prisma`), namun tabel menulis `Tempat / Alamat` sedangkan form menulis `Ruang Kelas` tanpa informasi/counter batas 150 karakter.
3. Di seluruh tabel admin lainnya dan tabel portal guru (`DataTable` maupun tabel kustom), masih terdapat kolom teks tanpa pembatas lebar + `truncate`, kolom yang memakai `line-clamp-2`, serta kolom yang masih memakai atribut `title=` bawaan browser (atau `TooltipContent` yang memakai `whitespace-nowrap` sehingga teks panjang tidak membungkus ke bawah).

### User Story
- *Sebagai Admin & Guru*, ketika teks di kolom tabel lebih panjang dari lebar kolomnya, saya ingin teks otomatis terpotong menjadi `...` (*single-line truncate*) dan menampilkan isi lengkapnya dalam tooltip rapi (*multi-line wrap*) saat di-hover, tanpa tooltip browser ganda (`title`).
- *Sebagai Admin di `/admin/schedule`*, saya ingin batas input `tempat` selaras transparan dengan batas database (`150` karakter) melalui indikator counter dan keterangan batas yang jelas.

---

## 2. Commands Verifikasi

```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Affected Files

- `src/components/ui/tooltip.tsx`:
  - Perbarui `TooltipContent` dari `whitespace-nowrap` menjadi `w-max max-w-xs sm:max-w-sm whitespace-normal break-words` agar teks panjang terbungkus rapi.
  - Tambah `OverflowTooltip` (membuka `Tooltip` hanya saat elemen `[data-truncate]` mengalami overflow `scrollWidth > clientWidth || scrollHeight > clientHeight`) dan `TruncatedText` (`text`, `fallback`, `maxWidthClass`, `className`, `tooltip`, `side`).
- `src/components/ui/field.tsx`:
  - Tambah dukungan opsional `showCount?: boolean` pada `Input` (selaras pola `Textarea`) untuk menampilkan counter karakter `{len} / {maxLength}` saat dibutuhkan.
- `src/components/ui/data-table.tsx`:
  - Ganti cell string dengan `TruncatedText` (menghapus `title=` bawaan).
- `src/components/admin/views/schedule-view.tsx`:
  - Sinkronkan `JadwalForm` input `tempat`: `maxLength={150}` dengan `showCount` + `hint="Maksimal 150 karakter sesuai batas penyimpanan."` dan samakan label form menjadi `"Tempat / Ruang Kelas"` (atau selaras `"Tempat / Alamat"`).
  - Terapkan `TruncatedText` & `OverflowTooltip` pada kolom `Tempat / Alamat` dan `Kelas & Pengajar`.
- Tabel Admin lain (`classes-view.tsx`, `parents-view.tsx`, `students-view.tsx`, `teachers-view.tsx`, `enrollments-view.tsx`, `payments-view.tsx`, `periods-view.tsx`, `audit-logs-view.tsx`, `reports-view.tsx`):
  - Terapkan `TruncatedText` / `OverflowTooltip` pada kolom teks panjang dan hapus `title=` duplikat serta `line-clamp-2` di sel tabel.
- Tabel Guru (`attendance-table.tsx`, `teacher-attendance-overview.tsx`, `class-detail-view.tsx`, `teacher-grades-view.tsx`, `penilaian-form.tsx`, `report-editor-view.tsx`):
  - Terapkan `TruncatedText` / `OverflowTooltip` pada kolom teks yang terpotong atau berpotensi panjang.

---

## 4. Acceptance Criteria (Given-When-Then)

1. **Kolom tabel terpotong `...` & memunculkan tooltip saat overflow**
   - **Given** sel teks pada tabel admin atau tabel guru memiliki panjang melebihi `max-w-*` kolomnya,
   - **When** tabel dirender dan kursor diarahkan ke sel tersebut,
   - **Then** sel menampilkan elipsis `...` dalam 1 baris dan `SimpleTooltip`/`OverflowTooltip` memunculkan teks lengkap (terbungkus rapi multi-baris bila panjang) tanpa memicu tooltip browser native `title=`.
2. **Tidak ada tooltip mengganggu untuk teks pendek**
   - **Given** sel teks pendek yang muat penuh di dalam lebar kolom (`scrollWidth <= clientWidth`),
   - **When** kursor diarahkan ke sel tersebut,
   - **Then** `OverflowTooltip` tidak membuka tooltip.
3. **Batas input `/admin/schedule` selaras database (`150` karakter)**
   - **Given** form tambah/edit jadwal di `/admin/schedule`,
   - **When** admin mengisi field tempat,
   - **Then** input membatasi hingga `150` karakter (selaras `jadwal_tempat_len` di `contract.prisma` dan `jadwalSchema` di `admin.ts`) serta menampilkan live counter `.../150` dan hint batas karakter.
4. **Strict TypeScript**
   - **When** `npx tsc --noEmit` dijalankan,
   - **Then** lolos dengan exit code `0`.

---

## 5. Out-of-Scope
- Mengubah nilai `CHECK` constraint database `contract.prisma` (tetap `150` karakter untuk `jadwal_item.tempat`).
- Mengubah komponen non-tabel (kalender/kartu grid).
