# Technical Specification: Admin Schedule Calendar View (Paritas Kalender Guru)

## 1. Objective & User Story
**Objective:** Mengubah tampilan tab "Matriks Mingguan" di halaman `/admin/schedule` agar mengadopsi antarmuka kalender Google Classroom terpadu seperti yang terdapat pada halaman kalender guru (`/teacher/calendar`).

**User Story:**
Sebagai administrator sekolah, saya ingin melihat dan menavigasi jadwal belajar seluruh kelas dalam bentuk kalender terpadu (Harian, Mingguan, Bulanan) dengan kartu solid berpenanda warna jenjang dan canvas 7-kolom yang konsisten, sehingga saya dapat memantau distribusi jadwal belajar mingguan secara cepat dan intuitif.

---

## 2. Verification Commands
- Type Check:
  ```bash
  powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
  ```
- No type errors, no lint warnings, responsive layout check on mobile (< 640px) and desktop (>= 1024px).

---

## 3. Data Contracts & Visual Architecture

### A. Data Contract (`AdminScheduleRow`)
Data jadwal admin yang telah di-fetch di server (`/admin/schedule/page.tsx`) diteruskan ke komponen view:
```typescript
export interface AdminScheduleRow {
  id: number;
  kelasId: number;
  kelasNama: string;
  kelasMapel: string;
  jenjang: string;
  guruNama: string;
  hari: string; // "Senin" | "Selasa" | ... | "Minggu"
  jamMulai: string; // "08:00"
  jamSelesai: string; // "09:30"
  tempat: string;
  kuotaTerisi: number;
  kuotaMaksimum: number;
}
```

### B. Color Token & Jenjang Visual Identity
Sesuai standar visual Google Classroom pada kalender guru:
- **TK**: Pink (`bg-pink-600 hover:bg-pink-700`)
- **SD**: Blue (`bg-blue-600 hover:bg-blue-700`)
- **SMP**: Emerald (`bg-emerald-700 hover:bg-emerald-800`)
- **SMA**: Terracotta / Amber Warm (`bg-[#964000] hover:bg-[#853800]`)

### C. View Modes (Switcher View)
1. **Mingguan (Weekly - Default):**
   - Canvas 7-kolom (Senin – Minggu atau Minggu – Sabtu) menyatu dengan border tipis `border-slate-300 dark:border-slate-700`.
   - Header kolom menampilkan singkatan nama hari dan tanggal minggu terkait atau nama hari dengan penanda hari ini (lingkaran biru).
   - Kartu sesi berupa kartu solid berpenanda warna jenjang, menampilkan nama kelas/mapel, jam pertemuan, nama guru, dan ruangan.
   - Klik pada kartu mengarahkan pengguna ke `/admin/classes/[kelasId]`.
2. **Harian (Daily):**
   - Ribbon header hari aktif, daftar sesi terurut berdasarkan jam mulai.
   - Aksen bar kiri warna jenjang, info jam, kelas, guru, dan tempat.
3. **Bulanan (Monthly):**
   - Grid 7x5 atau 7x6 hari dalam bulan terpilih.
   - Tanggal dengan lingkaran biru untuk hari ini.
   - Chip ringkas solid berpenanda warna jenjang per sesi, dengan teks jam dan kelas.

### D. Filter & Stepper Controls
- Filter Kelas / Jenjang / Guru cepat di toolbar kalender.
- Stepper navigasi: Sebelumnya, Rentang Waktu (Bulan/Minggu/Hari), Berikutnya, serta tombol "Hari Ini".
- Switcher mode animasi halus: [Harian | Mingguan | Bulanan].

---

## 4. Acceptance Criteria (Given-When-Then)

### Skenario 1: Navigasi ke Tab Kalender / Matriks
- **Given** Admin berada di halaman `/admin/schedule`.
- **When** Admin mengklik tab "Matriks Mingguan".
- **Then** Tampilan menampilkan toolbar kalender bergaya Google Classroom (tombol Hari Ini, Stepper Tanggal, dan Switcher View Harian/Mingguan/Bulanan) serta canvas 7-kolom.

### Skenario 2: Interaksi Tampilan Mingguan (Weekly)
- **Given** Admin berada di mode "Mingguan".
- **When** Jadwal belajar jatuh pada hari Senin s/d Minggu.
- **Then** Kartu jadwal ditampilkan pada kolom hari bersangkutan dengan kartu solid berpenanda warna jenjang, mencantumkan jam mulai-selesai, nama kelas, nama guru, dan tempat.

### Skenario 3: Interaksi Klik Kartu
- **Given** Kartu sesi jadwal tampil di kalender (Harian/Mingguan/Bulanan).
- **When** Admin mengklik kartu tersebut.
- **Then** Admin diarahkan ke halaman detail kelas `/admin/classes/[kelasId]`.

---

## 5. Out of Scope
- Mengubah database schema untuk sesi pertemuan admin (menggunakan data `JadwalItem` yang sudah ada).
- Menghapus fungsionalitas CRUD di Tab "Daftar Jadwal" (tetap dipertahankan penuh).
