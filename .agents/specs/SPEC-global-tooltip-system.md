# SPEC: Sistem Tooltip Global Bergaya Modern (Radix Tooltip)

> **Modul ID:** `global-tooltip-system`  
> **Aktor:** Seluruh Pengguna (`admin`, `guru`, `orang_tua`, `public`)  
> **Status:** Implemented (Selesai & Terverifikasi `tsc --noEmit`)  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [DESIGN.md](../docs/DESIGN.md)

---

## 1. Objective & User Story

### Konteks & Masalah
1. Saat ini hanya tombol tema collapsed ([TeacherThemeSwitch](file:///mnt/d/projek_react/PJBL/siedu/src/components/teacher/teacher-theme-switch.tsx#L76-L79)) dan item navigasi sidebar collapsed ([AdminSidebar](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/admin-sidebar.tsx#L178-L182), [TeacherSidebar](file:///mnt/d/projek_react/PJBL/siedu/src/components/teacher/teacher-sidebar.tsx)) yang memakai floating tooltip bergaya bersih (`rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-semibold shadow-xl`).
2. Tooltip CSS `absolute left-full` di dalam kontainer `overflow-x-hidden` (seperti area scroll sidebar) dan tabel `overflow-x-auto` berisiko terpotong, tidak muncul pada navigasi keyboard (`focus-visible`), serta tidak otomatis menyesuaikan arah di tepi layar.
3. Seluruh tombol ikon/aksi lainnya di portal Admin, Guru, Orang Tua, dan Publik masih memakai atribut `title="..."` bawaan browser (delay lambat, gaya tidak seragam antar browser/OS).

### User Story
*Sebagai Pengguna (Admin, Guru, Orang Tua, Pengunjung)*, ketika mengarahkan kursor atau memfokuskan keyboard ke kontrol ikon, item sidebar collapsed, atau elemen ring/heatmap, saya ingin melihat tooltip instan yang seragam dengan gaya floating tooltip pada tombol tema collapsed, tidak terpotong oleh kontainer tabel/sidebar/modal, dan bebas tooltip ganda dari browser.

---

## 2. Commands Verifikasi

```bash
# 1. Verifikasi TypeScript (wajib 0 error via PowerShell Windows)
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null

# 2. Verifikasi lint (via PowerShell Windows)
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npm run lint" < /dev/null
```

---

## 3. Project Structure & Affected Files

```
src/
├── components/
│   ├── ui/
│   │   └── tooltip.tsx                             → [BARU] Komponen Radix Tooltip standar (gaya TeacherThemeSwitch + NativeDialogContext-aware)
│   ├── admin/
│   │   ├── admin-sidebar.tsx                       → Pakai <Tooltip> pada toggle sidebar, brand link, & nav item saat collapsed
│   │   ├── admin-table-kit.tsx                     → RowActionIconBtn memakai <Tooltip> (hapus title bawaan)
│   │   ├── admin-header.tsx                        → Tombol ikon header memakai <Tooltip>
│   │   ├── audit-detail-dialog.tsx                 → Tombol ikon lihat perubahan memakai <Tooltip>
│   │   ├── kelas-form.tsx                          → Tombol ikon hapus baris jadwal memakai <Tooltip>
│   │   └── views/
│   │       ├── classes-view.tsx                    → Link ikon Lihat detail memakai <Tooltip>
│   │       ├── enrollments-view.tsx                → Link/tombol ikon aksi baris memakai <Tooltip>
│   │       ├── parents-view.tsx                    → Tombol ikon Lihat detail memakai <Tooltip>
│   │       └── payments-view.tsx                   → Tombol ikon aksi baris memakai <Tooltip>
│   ├── teacher/
│   │   ├── teacher-theme-switch.tsx                → Pakai <Tooltip> standar saat collapsed
│   │   ├── teacher-sidebar.tsx                     → Pakai <Tooltip> pada toggle sidebar, brand link, & nav item saat collapsed
│   │   ├── teacher-header.tsx                      → Tombol ikon header memakai <Tooltip>
│   │   ├── status-hub-view.tsx                     → Tombol ikon aksi status memakai <Tooltip>
│   │   ├── attendance/attendance-table.tsx         → Tombol/sel status ringkas memakai <Tooltip>
│   │   ├── calendar/teacher-calendar-view.tsx      → Tombol navigasi periode memakai <Tooltip>
│   │   ├── classes/class-detail-view.tsx           → Tombol ikon aksi siswa/tugas/sesi memakai <Tooltip>
│   │   ├── dashboard/teacher-schedule-widget.tsx   → Tombol ikon kembali ke hari ini memakai <Tooltip>
│   │   ├── grades/teacher-grades-view.tsx          → Tombol ikon detail kelas & input nilai memakai <Tooltip>
│   │   └── whatsapp-story-creator-modal.tsx        → Tombol ikon toolbar editor memakai <Tooltip>
│   ├── parent/
│   │   ├── child-switcher-dropdown.tsx             → Kontrol anak terpotong / ringkas memakai <Tooltip>
│   │   ├── learning-status-inline-story.tsx        → Tombol ikon layar penuh/foto memakai <Tooltip>
│   │   ├── visual-ring.tsx                         → Titik/segmen progress ring memakai <Tooltip>
│   │   ├── payments/quick-pay-modal.tsx            → Tombol salin rekening/nominal memakai <Tooltip>
│   │   ├── payments/receipt-modal.tsx              → Tombol ikon WhatsApp/dokumen memakai <Tooltip>
│   │   └── schedule-attendance/attendance-heatmap.tsx → Sel kalender kehadiran memakai <Tooltip>
│   └── common/
│       ├── language-switcher.tsx                   → Pengalih bahasa ringkas memakai <Tooltip>
│       └── whatsapp-story-viewer-modal.tsx         → Tombol kontrol viewer memakai <Tooltip>
└── app/[locale]/layout.tsx (atau provider global)  → TooltipProvider dengan delayDuration={200}
```

---

## 4. Component Contract & UX Rules

### A. Primitif `<Tooltip>` (`src/components/ui/tooltip.tsx`)
Menggunakan `Tooltip as TooltipPrimitive` dari paket `radix-ui` (sudah terpasang di `package.json`), mengikuti pola [popover.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/ui/popover.tsx):
- **Visual Identik dengan Tombol Tema Collapsed:**
  `rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-900 dark:text-white shadow-xl`
- **Wrapper Praktis (`TooltipLabel` atau `AppTooltip`):**
  ```tsx
  <TooltipProvider delayDuration={200} skipDelayDuration={100}>
    ...
  </TooltipProvider>
  ```
  Menyediakan primitif standar (`Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`) plus helper tipis `SimpleTooltip` (`content`, `side`, `align`, `disabled`, `children`) agar pemakaian di puluhan tombol ikon tidak repetitif (`ponytail`).
- **Keamanan Layer Modal (`NativeDialogContext`):**
  Menghormati `NativeDialogContext?.inNativeDialog`: bila berada di dalam `<dialog showModal()>`, konten tidak di-portal ke `document.body` agar tidak tertimpa di belakang top-layer dialog; di luar dialog, di-portal ke `document.body` (`z-50`) agar tidak terpotong `overflow-x-auto` tabel atau `overflow-x-hidden` sidebar.
- **Perilaku Interaksi & Aksesibilitas:**
  - `delayDuration={200}` mencegah tooltip berkedip saat kursor melintas cepat.
  - Muncul otomatis saat hover maupun `focus-visible` (navigasi keyboard `Tab`).
  - Tidak memakai atribut `title` bawaan browser pada elemen pemicu (`TooltipTrigger`) agar tidak muncul tooltip ganda.
  - Di perangkat sentuh (*touch*), Radix Tooltip tidak mengunci fokus/hover setelah tap.

### B. Aturan Penempatan (Anti-Noise UX)
- **Wajib pakai `<Tooltip>`:**
  - Item navigasi sidebar & tombol tema saat sidebar *collapsed* (`side="right"`).
  - Seluruh tombol/tautan **ikon-only** (aksi tabel Lihat/Edit/Hapus/Konfirmasi/Batal, toggle sidebar, tutup modal, navigasi kalender prev/next, toolbar editor story, salin nomor VA/nominal, kontrol viewer story).
  - Elemen visual kompak non-teks yang memuat detail (sel `attendance-heatmap`, titik `visual-ring`).
  - Label teks yang dipotong (`truncate`) bila memang perlu menampilkan teks utuhnya saat hover.
- **Tidak dipasang `<Tooltip>`:**
  - Tombol yang sudah memiliki teks label jelas (mis. "Simpan", "Tambah Kelas", "Batal").
- **Tidak termasuk dalam cakupan:**
  - Tidak menambah tombol pengalih tema `light/dark` ke portal Orang Tua maupun Publik (sesuai konfirmasi bahwa kedua area tersebut saat ini khusus *light mode*).

---

## 5. Acceptance Criteria (Given-When-Then)

1. **Konsistensi Visual:**
   - **Given** pengguna mengarahkan kursor atau menekan `Tab` ke tombol ikon mana pun di portal Admin, Guru, Orang Tua, atau komponen umum,  
   - **When** delay ~`200ms` tercapai,  
   - **Then** muncul floating tooltip dengan gaya identik tooltip tombol tema collapsed (`rounded-md`, border `slate-200`/`slate-700`, teks `text-xs font-semibold`, `shadow-xl`), tanpa kotak kuning `title` bawaan browser.

2. **Bebas Terpotong di Tabel, Sidebar, & Modal:**
   - **Given** tombol ikon berada di kolom `Aksi` tabel yang bisa di-scroll (`overflow-x-auto`), di dalam sidebar *collapsed*, atau di dalam modal `<dialog>`,  
   - **When** tooltip muncul,  
   - **Then** tooltip tampil utuh (tidak terpotong container dan tidak berada di belakang backdrop modal) serta otomatis menyesuaikan sisi bila dekat tepi viewport.

3. **Non-Redundan:**
   - **Given** sidebar dalam kondisi *expanded* (lebar penuh) di mana teks menu sudah terlihat,  
   - **When** pengguna mengarahkan kursor ke item menu sidebar,  
   - **Then** tooltip collapsed tidak muncul secara redundan.

4. **Type Safety:**
   - **Given** seluruh perubahan selesai,  
   - **When** `npx tsc --noEmit` dijalankan via PowerShell Windows,  
   - **Then** kompilasi lulus dengan 0 error.

---

## 6. Out-of-Scope
- Menambahkan tombol atau styling `dark:` mode pada halaman Orang Tua (`(parent)`) dan Publik (`(public)`).
- Mengubah `ChartTooltip` milik `recharts` pada komponen grafik ([chart.tsx](file:///mnt/d/projek_react/PJBL/siedu/src/components/ui/chart.tsx)).

---

## 7. Open Questions
Tidak ada pertanyaan terbuka — seluruh cakupan, aturan anti-noise, perilaku Radix Tooltip, dan prioritas eksekusi telah dikonfirmasi.
