# SPEC: Pembatasan Digit Karakter & Konsistensi Format Nomor Telepon

## 1. Objective & User Story
Sebagai pengguna dan administrator Siedu, saya ingin seluruh input nomor telepon menggunakan aturan karakter dan batas digit yang konsisten (`08...` atau `+628...`, tanpa spasi/strip/huruf, dinormalisasi seragam ke `08xxxxxxxxxx`), serta seluruh input angka lainnya (kuota, biaya, tenor, nilai) memiliki batasan digit nyata sejak saat mengetik agar tidak bisa memasukkan karakter atau angka berlebih.

## 2. Command Verifikasi
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

## 3. Data Contracts & Aturan Sanitasi

### A. Nomor Telepon Indonesia (`src/lib/format/phone.ts`)
- **Karakter diizinkan saat ketik (`sanitizePhoneInput`):** hanya digit `0-9` dan tanda `+` di posisi paling awal. Spasi, tanda hubung, kurung, titik, dan huruf otomatis dibuang.
- **Batas digit/karakter dinamis saat ketik:**
  - Diawali `+`: maksimal `15` karakter (`+` + maks `14` digit, mis. `+628` + 8–11 digit).
  - Diawali `62`: maksimal `14` digit.
  - Diawali `0` (`08...`) atau lainnya: maksimal `13` digit.
- **Validasi & Normalisasi Server (`validateIndonesianPhone`):**
  - Menolak karakter selain `/^\+?\d+$/`.
  - Wajib diawali `08`, `+628`, `628`, atau `8`.
  - Panjang hasil normalisasi (`08xxxxxxxxxx`) wajib `10–13` digit.
  - Seluruh Server Action (`admin.ts`, `teacher.ts`, `kontak.ts`, `profile.ts`, `account-info.ts`, `child-info.ts`) memvalidasi lewat `validateIndonesianPhone` dan menyimpan hasil `normalized`.

### B. Input Digit & Angka Non-Telepon (`src/lib/format/digits.ts`)
- `sanitizeIntegerDigits(raw: string, maxDigits: number)`: menghapus non-digit dan memotong pada `maxDigits`.
- `sanitizeDecimalDigits(raw: string, maxIntDigits: number, maxDecimals = 2)`: hanya digit `0-9` dan maksimal satu titik desimal (`.` / konversi `,` -> `.`), membatasi digit bulat & desimal.
- **Matriks Batas Digit Input Angka:**
  - `kuota_maksimum`, `kuota_minimum` (`KelasForm`): `inputMode="numeric"`, `maxLength={3}`, `sanitizeIntegerDigits(..., 3)` (Zod: integer `1..200`).
  - `tenor_maksimum` (`KelasForm`): `inputMode="numeric"`, `maxLength={2}`, `sanitizeIntegerDigits(..., 2)` (Zod: integer `2..12`).
  - `biaya_periode`, `biaya_dp` (`KelasForm`): `inputMode="numeric"`, `maxLength={9}`, `sanitizeIntegerDigits(..., 9)` (Zod: integer `1..999_999_999`).
  - `nilai` (`penilaian-form.tsx`, `quick-grade-drawer.tsx`, `student-grade-item-editor.tsx`, `pengajuan-koreksi-form.tsx`): `inputMode="decimal"`, `maxLength={6}`, `sanitizeDecimalDigits(..., 3, 2)` (Zod: `0..100`).

## 4. Acceptance Criteria (Given-When-Then)
- **Given** pengguna mengetik nomor telepon di form mana pun (Admin Guru/Ortu/Siswa, Profil, Pendaftaran, Kontak), **When** mengetik huruf, spasi, atau lebih dari 13 digit (`08...`) / 15 karakter (`+628...`), **Then** karakter terlarang tidak masuk ke input dan panjang berhenti di batas digit yang benar.
- **Given** admin/guru/pengunjung mengirim nomor dengan awalan `+628...` atau `08...` pada `saveGuru`, `updateGuruProfile`, atau `kirimPesanKontak`, **Then** sistem memvalidasi via `validateIndonesianPhone` dan menyimpannya dalam format seragam `08xxxxxxxxxx`.
- **Given** admin mengetik Kuota, Tenor, atau Biaya di `KelasForm` (atau guru mengetik Nilai), **When** mengetik huruf `e`/`-` atau melebihi batas digit (3 digit kuota/nilai, 2 digit tenor, 9 digit biaya), **Then** ketikan ditahan di batas digit dan divalidasi identik di Zod server.
