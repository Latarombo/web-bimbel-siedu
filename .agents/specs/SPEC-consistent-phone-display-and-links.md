# SPEC: Standarisasi Tampilan, Link WhatsApp, dan Sinkronisasi Input Nomor Telepon Lintas Website

## 1. Objective & User Story
Sebagai pengguna di seluruh portal Siedu (Admin, Guru, Orang Tua, Pengunjung), saya ingin seluruh tampilan nomor telepon pengguna (tabel, kartu, modal, drawer, kuitansi), tautan WhatsApp (`wa.me`), serta nilai awal & toggle input telepon menampilkan format standar nasional yang konsisten (`08xxxxxxxxxx`, tanpa strip/spasi, rata kanan `tabular-nums` pada kolom tabel, dengan fallback `'—'`).

## 2. Command Verifikasi
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

## 3. Data Contracts & Komponen
- **`src/lib/format/phone.ts`:**
  - `formatPhoneDisplay(phone?: string | null, fallback = '—'): string`:
    - Mengembalikan `fallback` bila kosong atau berisi placeholder migrasi (`+62-000-0000-0000`).
    - Menormalisasi `+628...`, `628...`, dan nomor berstrip/spasi lama ke `08xxxxxxxxxx` via `normalizeIndonesianPhone`.
- **`src/lib/whatsapp.ts`:**
  - `formatPhoneNumberToWA` mendelegasikan ke `formatPhoneToWA` dari `@/lib/format/phone` (menghilangkan duplikasi).
- **Bug Fix `wa.me`:**
  - `StudentProfileDrawer` (`src/components/teacher/classes/student-profile-drawer.tsx`) memakai `formatPhoneToWA(student.teleponWali)` agar tidak menghasilkan `https://wa.me/08...`.
- **Kontak Statis & Demo:**
  - `SITE.whatsapp` di `src/lib/site.ts` diselaraskan ke `'083846480817'` (sementara `SITE.telepon` dan `cabang.ts` PSTN `0341-...` tetap sebagai nomor kantor).
  - `TypewriterPhone` di `src/components/about/LangkahTabs.tsx` menggunakan `'081234567890'`.

## 4. Acceptance Criteria
- **Given** kolom Nomor Telepon pada `/admin/teachers`, `/admin/parents`, `/admin/students`, `/admin/enrollments`, detail kelas/pendaftaran, drawer siswa guru, modal detail anak, dan kuitansi, **When** data dirender, **Then** nomor seluler lama (`+628...`, `0812-3456-...`) tampil seragam sebagai `08xxxxxxxxxx` dengan `tabular-nums`, dan data kosong tampil `'—'`.
- **Given** guru mengklik nomor WA wali pada `StudentProfileDrawer`, **Then** URL mengarah ke `https://wa.me/628...`.
- **Given** orang tua membuka `ChildEditForm`, `ChildInfoForm`, `AccountInfoForm`, atau `ProfileForm` dengan data lama, **Then** nilai awal & switch "No. HP anak sama dengan orang tua" membandingkan dan mengisi nomor dalam format terstandar `08xxxxxxxxxx`.
