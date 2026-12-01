# Manajemen Kata Sandi Akun Orang Tua (OAuth & Credentials)

## Objective & User Story
- **Tujuan:** Menerapkan best practice OWASP / OAuth 2.0 / Auth.js pada manajemen kata sandi akun orang tua tanpa mengubah skema database (`users.password` tetap `NOT NULL` dengan sentinel non-bcrypt untuk akun Google OAuth).
- **User Story:**
  1. Sebagai orang tua yang mendaftar dengan Google OAuth (belum memiliki kata sandi), saya dapat membuat kata sandi pertama saya di halaman `/profile` (tanpa diminta kata sandi lama) agar dapat masuk menggunakan email + kata sandi di kemudian hari.
  2. Sebagai orang tua yang sudah memiliki kata sandi, saya dapat mengganti kata sandi di halaman `/profile` dengan memverifikasi kata sandi saat ini, dan seluruh sesi aktif dicabut (`tokenVersion` dinaikkan) agar aman sesuai standar OWASP.
  3. Sebagai pengguna yang mencoba login dengan form email + kata sandi, waktu respons server tidak membocorkan apakah email terdaftar atau merupakan akun Google OAuth tanpa kata sandi.

## Command Verifikasi
```powershell
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

## Data Contracts
- Helper `src/lib/auth/password.ts`:
  - `hasPasswordHash(stored: string | null | undefined): boolean` — mengembalikan `true` hanya jika `stored` merupakan hash bcrypt valid (`^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$`).
  - `DUMMY_BCRYPT_HASH` — konstanta hash bcrypt valid untuk perbandingan waktu konstan pada `Credentials.authorize`.
- Server Action `savePassword` di `src/app/actions/profile.ts`:
  - Input (`FormData`):
    - `current_password?: string` (wajib dan divalidasi dengan `bcrypt.compare` jika `hasPasswordHash(user.password)` bernilai `true`; diabaikan jika `false`).
    - `new_password: string` (min 8, max 72; wajib berbeda dari `current_password` saat mode ubah kata sandi).
    - `confirm_password: string` (wajib sama dengan `new_password`).
  - Output (`PasswordState`):
    - `{ ok?: boolean; mode?: 'created' | 'updated'; error?: string; fieldErrors?: Record<string, string> }`
  - Perilaku Sesi:
    - Mode **Buat Password** (`!hasPasswordHash(user.password)`): simpan `bcrypt.hash(new_password, 10)`, `updatedAt`, sesi saat ini tetap aktif.
    - Mode **Ubah Password** (`hasPasswordHash(user.password)`): simpan `bcrypt.hash(new_password, 10)`, naikkan `tokenVersion + 1`, `updatedAt`, lalu panggil `signOut({ redirectTo: '/login?reset=success' })` agar seluruh sesi dicabut dan user masuk ulang dengan kata sandi baru.

## Acceptance Criteria (Given-When-Then)
1. **Given** akun orang tua yang mendaftar via Google OAuth (`password` berisi UUID sentinel), **when** user login di `/login` via form password dengan emailnya, **then** `Credentials.authorize` menjalankan `bcrypt.compare` terhadap `DUMMY_BCRYPT_HASH` dan mengembalikan error generik `invalidCredentials`.
2. **Given** akun Google OAuth yang belum memiliki password membuka `/profile`, **when** halaman dirender, **then** bagian Keamanan Akun menampilkan form **Buat Kata Sandi** tanpa field "Kata Sandi Saat Ini".
3. **Given** akun Google OAuth mengisi `new_password` dan `confirm_password` yang valid (>= 8 karakter, cocok), **when** form dikirim, **then** `users.password` diperbarui menjadi hash bcrypt, sesi tetap aktif, banner sukses tampil, dan form beralih ke mode **Ubah Kata Sandi**.
4. **Given** akun yang sudah memiliki password membuka `/profile`, **when** user memasukkan `current_password` yang salah, **then** server menolak dengan field error pada `current_password`.
5. **Given** akun yang sudah memiliki password memasukkan `current_password` yang benar dan `new_password` valid yang berbeda dari password lama, **when** form dikirim, **then** `users.password` diperbarui, `token_version` bertambah 1, dan user diarahkan ke `/login?reset=success` untuk masuk ulang.
6. **Given** akun Google OAuth meminta reset lewat `/forgot-password`, **when** alur reset dijalankan, **then** perilaku eksisting tetap bekerja dan menetapkan hash bcrypt pada `users.password`.

## Out-of-Scope
- Migrasi kolom `users.password` menjadi nullable di database.
- Fitur menautkan/melepas akun Google (`Hubungkan Akun Google`) di `/profile`.
- Perubahan pada halaman profil guru (`/teacher/profile`) atau admin.
