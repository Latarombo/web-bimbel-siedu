# Technical Specification: Parent Schedule Calendar View (Paritas Kalender Admin & Guru)

## 1. Objective & User Story
**Objective:** Mengubah tampilan tab `?tab=jadwal` pada halaman `/schedule-attendance` di Portal Orang Tua agar menggunakan antarmuka kalender terpadu bergaya Google Classroom (Harian, Mingguan, Bulanan) yang konsisten dengan Portal Admin dan Portal Guru, berbasis tanggal sesi aktual dan periode kelas.

**User Story:**
Sebagai orang tua, saya ingin melihat jadwal belajar anak saya dalam tampilan kalender (Harian, Mingguan, Bulanan) sesuai rentang tanggal periode aktif dan pembaruan/pembatalan sesi pertemuan dari guru, memfilter berdasarkan kelas, serta mengklik kartu sesi untuk melihat detail pendaftaran anak (`/enrollments/[id]`).

---

## 2. Verification Commands
- Type Check:
  ```bash
  powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
  ```
- Lint Check (optional if needed):
  ```bash
  powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npm run lint" < /dev/null
  ```

---

## 3. Data Contracts & Architecture

### A. Data Contract (`ParentCalendarSessionItem` & `ParentCalendarClassOption`)
Server component `src/app/[locale]/(parent)/schedule-attendance/page.tsx` menggabungkan `Pendaftaran` aktif (`menunggu_pembayaran`, `terdaftar`, `tertunggak`), `Kelas` (`periodeId`, `jenjang`, `tingkat`, `mapel`, `nama`, `guruId`), `PeriodePendaftaran` (`tanggalMulai`, `tanggalSelesai`), `JadwalItem`, dan `SesiPertemuan` menggunakan `rencanakanSesi()` (sama seperti `/teacher/calendar`):

```typescript
export interface ParentCalendarSessionItem {
  id: string; // `${pendaftaranId}-${jadwalItemId}-${tanggalPertemuan}`
  pendaftaranId: number;
  kelasId: number;
  jadwalItemId: number;
  tanggalPertemuan: string; // "YYYY-MM-DD"
  jamMulai: string; // "HH:mm"
  jamSelesai: string; // "HH:mm"
  mapel: string;
  kelasNama: string;
  guru: string;
  ruangan: string | null;
  anak: string;
  jenjang: string;
  tingkat?: string | null;
  statusSesi: string; // "terjadwal" | "selesai" | "dibatalkan"
}

export interface ParentCalendarClassOption {
  id: number; // kelasId
  label: string;
}
```

Catatan penting:
- Jumlah sesi untuk metrik header `saStatSessions` dan badge tab `saTabSchedule` tetap menggunakan jumlah slot jadwal mingguan (`jadwalRowsRaw.length`) atau total sesi? Mempertahankan `jadwalRowsRaw.length` (slot mingguan aktif) menjaga angka header/tab konsisten dan tidak membengkak menjadi puluhan sesi per semester, atau mengikuti daftar `jadwalRowsRaw` yang sudah ada.
- Bila `pendaftaran` untuk kelas terkait tidak memiliki `PeriodePendaftaran` yang valid, slot tersebut dilewati secara aman tanpa melempar error.
- Perubahan jam atau ruangan dari `SesiPertemuan` (`stored.jamMulai`, `stored.jamSelesai`, `stored.tempat`) menimpa nilai default `JadwalItem`, dan `statusSesi === 'dibatalkan'` ditandai redup & coret (`opacity-60 line-through cursor-not-allowed`) serta tidak dapat diklik.

### B. Visual Architecture (Paritas Admin & Guru)
- **Single Unified Container:** `overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs`.
- **Top Toolbar (3 bagian responsif):**
  - **Kiri:** Tombol `Hari Ini` + `FilterDropdown` kelas (`Semua kelas` + daftar kelas yang diikuti anak/filter anak aktif).
  - **Tengah:** Navigation stepper (`<` + `rangeLabel` terlokalisasi `id-ID` / `en-GB` + `>`).
  - **Kanan:** Mode switcher (`Harian` / `Mingguan` / `Bulanan`) dengan `LayoutGroup` + `motion.div` spring pill (menghormati `useReducedMotion()`). Default mode: `weekly`.
- **Warna Jenjang (Google Classroom Solid & Border Themes):**
  - `TK`: Pink (`bg-pink-600`, `border-l-pink-500`)
  - `SD`: Blue (`bg-blue-600`, `border-l-blue-600`)
  - `SMP`: Emerald (`bg-emerald-700`, `border-l-emerald-600`)
  - `SMA`: Terracotta / Amber (`bg-[#964000]`, `border-l-amber-600`)
- **3 Mode Tampilan:**
  1. **Mingguan (`weekly` - default):** Grid 7 kolom (Minggu–Sabtu) dengan header nama hari singkat + angka tanggal besar (lingkaran biru `bg-blue-600 text-white` untuk hari ini) dan kartu solid berisi mapel/kelas, jam (`HH:mm – HH:mm`), nama anak, serta guru/ruangan opsional. Klik mengarahkan ke `/enrollments/[pendaftaranId]`.
  2. **Harian (`daily`):** Ribbon tanggal aktif + badge `HARI INI` jika hari ini + counter sesi di ribbon, daftar baris beraksen `border-l-4` berisi jam, mapel, nama anak, guru, ruangan, dan tautan `Lihat Detail →` ke `/enrollments/[pendaftaranId]`.
  3. **Bulanan (`monthly`):** Grid 35/42 sel (Minggu–Sabtu), tanggal hari ini berlingkaran biru, maksimal 2 chip solid per sel di desktop + tombol `+N lainnya` yang beralih ke mode `weekly` pada tanggal tersebut, serta badge jumlah sesi di mobile.

---

## 4. Acceptance Criteria (Given-When-Then)
1. **Given** orang tua membuka `/schedule-attendance` atau `/schedule-attendance?tab=jadwal`, **When** halaman dimuat, **Then** tab jadwal menampilkan kalender terpadu (toolbar `Hari Ini`, dropdown filter kelas, stepper tanggal, switcher `Harian | Mingguan | Bulanan`) dengan default tampilan `Mingguan` 7 kolom.
2. **Given** kelas anak memiliki `PeriodePendaftaran` dan slot `JadwalItem` (serta `SesiPertemuan` bila ada), **When** orang tua bernavigasi antar minggu/bulan/hari, **Then** hanya sesi dalam rentang `tanggalMulai`–`tanggalSelesai` yang tampil, sesi yang diubah jam/tempatnya mengikuti data `SesiPertemuan`, dan sesi `dibatalkan` tampil redup tercoret dan non-interaktif.
3. **Given** terdapat kartu sesi aktif (tidak dibatalkan) di mode Harian, Mingguan, atau Bulanan, **When** orang tua mengklik kartu tersebut, **Then** pengguna diarahkan ke `/enrollments/[pendaftaranId]`.
4. **Given** orang tua memilih filter anak di atas tab atau memilih kelas di dropdown toolbar kalender, **When** filter berubah, **Then** sesi pada kalender tersaring sesuai pilihan tersebut.
5. **Given** tidak ada sesi pada hari terpilih di mode Harian atau belum ada jadwal sama sekali, **When** tampilan dirender, **Then** muncul empty state informatif beserta tombol kembali ke hari ini (jika `anchorDateStr !== todayStr`).

---

## 5. Out-of-Scope
- Mengubah tab `presensi` dan tab `nilai` di `/schedule-attendance`.
- Menambah fitur edit/buat jadwal dari portal orang tua (read-only + link ke detail pendaftaran).
- Mengubah skema database atau API routes.
