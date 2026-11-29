# Spec: Searchable Combobox untuk Dropdown Data Dinamis Admin

## 1. Objective & User Story
Sebagai admin Siedu, saat mengisi formulir yang memilih relasi entitas berjumlah dinamis dan berpotensi besar (`Orang Tua / Wali`, `Kelas`, `Pengajar / Guru`, dan `Semester / Periode`), saya ingin dapat langsung mengetik kata kunci pencarian di dalam dropdown sehingga pemilihan data tetap cepat dan akurat meskipun jumlah data mencapai puluhan hingga ribuan baris.

## 2. Command Verifikasi
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

## 3. Scope & Target Dropdown
1. **Orang Tua / Wali (`orang_tua_id`)** — `AnakForm` di [students-view.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/views/students-view.tsx)
2. **Kelas (`kelas_id`)** — `JadwalForm` di [schedule-view.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/views/schedule-view.tsx)
3. **Pengajar / Guru (`guru_id`)** — `KelasForm` di [kelas-form.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/kelas-form.tsx) (dipakai di modal `/admin/classes`, `/admin/classes/new`, dan `/admin/classes/[classId]/edit`)
4. **Semester / Periode (`periode_id`)** — `KelasForm` di [kelas-form.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/kelas-form.tsx)

## 4. Data Contracts & Komponen
- **Komponen shadcn resmi**: `Popover` (`src/components/ui/popover.tsx`) dan `Command` (`src/components/ui/command.tsx` menggunakan `cmdk`).
  - `src/components/ui/button.tsx` dipertahankan (tidak ditimpa) karena memiliki `ButtonLink` custom Siedu.
  - `PopoverContent` mendeteksi `NativeDialogContext` (`shouldPortal = portal ?? !isInsideDialog`) agar tampil di dalam top-layer `<dialog>` saat berada di `AdminModal`.
- **Komponen `Combobox` (`src/components/ui/combobox.tsx`)**:
  ```ts
  export interface ComboboxOption {
    value: string;
    label: string;
    keywords?: string[];
    description?: string;
    disabled?: boolean;
  }

  export interface ComboboxProps {
    id?: string;
    name?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    options: readonly ComboboxOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    required?: boolean;
    disabled?: boolean;
    className?: string;
    portal?: boolean;
  }
  ```
  - Mengirim nilai terpilih via `<input type="hidden" name={name} value={currentValue} />` untuk kompatibilitas `FormData` dan `useActionState`.
  - Terhubung dengan `FieldContext` (`src/components/ui/field.tsx`) untuk `id`, `aria-describedby`, `aria-invalid`, dan state border error.
  - Input ketik pencarian (`CommandInput`) **selalu tampil** saat dropdown terbuka, tanpa batas minimal 10 item.
  - Navigasi keyboard standar (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) ditangani oleh `cmdk` + Radix `Popover`.

## 5. Acceptance Criteria (Given-When-Then)
- **Given** admin membuka modal Tambah/Edit Anak di `/admin/students`, **When** admin membuka dropdown "Orang Tua / Wali" dan mengetik nama atau nomor telepon, **Then** daftar opsi langsung tersaring dan tetap fokus di input ketik walau mouse bergerak di atas opsi.
- **Given** admin membuka modal Tambah/Edit Jadwal di `/admin/schedule`, **When** admin membuka dropdown "Kelas" dan mengetik nama kelas, mapel, atau nama guru, **Then** daftar opsi langsung tersaring dan pilihan `kelas_id` tersimpan ke `FormData`.
- **Given** admin membuka Form Kelas (modal maupun halaman penuh `/admin/classes/new` dan `/admin/classes/[classId]/edit`), **When** admin membuka dropdown "Pengajar / Guru" atau "Semester / Periode", **Then** kotak ketik pencarian langsung aktif meskipun jumlah opsi `< 10`, dan nilai `guru_id` / `periode_id` terkirim benar ke `saveKelas`.
- **Given** validasi server mengembalikan `fieldErrors` pada field Combobox, **Then** trigger button menampilkan `aria-invalid="true"` dan gaya border error konsisten dengan `Input`/`Select` di `field.tsx`.
- **Given** Combobox dibuka di dalam `AdminModal` (`NativeDialog`), **Then** popover tetap terlihat di atas modal (`showModal` top-layer) dan daftar opsi dapat di-scroll dengan roda mouse (`data-lenis-prevent`).

## 6. Out-of-Scope
- Dropdown opsi statis berjumlah kecil (Jenjang TK–SMA, Status kelas/periode, Hari Senin–Minggu, serta `FilterDropdown` status pada toolbar tabel admin).
- Penambahan filter dropdown baru pada toolbar tabel admin.
