# Spesifikasi: Kelas Menunggu Kuota Minimum Tidak Memiliki Kehadiran & Nilai

## 1. Objective & User Story
Kelas yang masih berstatus **Menunggu kuota minimum** (`kelas.kuotaTerisi < kelas.kuotaMinimum`) secara bisnis **belum dimulai**. Saat ini, meskipun aksi simpan presensi/nilai sudah diblokir di sebagian server action, UI guru masih menampilkan daftar sesi pertemuan untuk dipresensi, statistik kehadiran 100%, antrean penilaian, tombol buat tugas/input nilai cepat, notifikasi sesi/presensi belum diisi, dan seeder demo mengisi data presensi & nilai pada kelas yang belum memenuhi kuota minimum.

**User Story:**
- **Sebagai Guru**, ketika kelas yang saya ampu masih berstatus *Menunggu kuota minimum*, tidak ada sesi presensi, tidak ada data atau antrean nilai, tidak ada rapor semester, dan tidak ada notifikasi presensi/sesi untuk kelas tersebut, melainkan informasi yang jelas bahwa kelas belum dimulai hingga kuota minimum terpenuhi.
- **Sebagai Orang Tua**, untuk kelas anak yang masih *Menunggu kuota minimum*, tidak ada rekap kehadiran maupun nilai yang tampil seolah kelas sudah berjalan.
- **Sebagai Sistem/Seeder**, seluruh server action guru, API ekspor kelas, serta `scripts/seed-demo.ts` menjamin kelas di bawah kuota minimum tidak dapat menerima atau menghasilkan data presensi, penilaian, catatan pertemuan, status pembelajaran, maupun rapor.

## 2. Command Verifikasi
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

## 3. Data Contracts & Shared Helper
1. Helper tunggal di `src/lib/kelas-status.ts` (atau di `src/lib/kelas.ts`? Buat modul kecil fokus atau tambah di `src/lib/kelas.ts` — cek dulu agar import ringan di RSC & client):
   - `kelasSudahMemenuhiKuota(kelas: { status: string; kuotaTerisi: number; kuotaMinimum: number }): boolean`
     - Mengembalikan `true` hanya jika `kelas.status === 'aktif' && kelas.kuotaTerisi >= kelas.kuotaMinimum`.
   - `kelasMenungguKuota(kelas: { status: string; kuotaTerisi: number; kuotaMinimum: number }): boolean`
     - Mengembalikan `true` jika `kelas.status === 'aktif' && kelas.kuotaTerisi < kelas.kuotaMinimum`.
   (Catatan: untuk cek `kuotaTerisi < kuotaMinimum` murni di client/server bisa gunakan `kelasMenungguKuota` dan `kelasSudahMemenuhiKuota` sebagai single source of truth.)

2. **Server Actions (`src/app/actions/teacher.ts`)**:
   - `savePresensi`, `saveNilai`, `saveSingleStudentGrade`, `saveCatatanPertemuan`, `savePenilaianBatch`: sudah mengecek `kuotaTerisi < kuotaMinimum` (tetap dipertahankan, tambah cek konsisten bila perlu).
   - `tarikPenilaian`, `hapusPenilaian`: blokir jika `kelasPemilik.kuotaTerisi < kelasPemilik.kuotaMinimum`? Catatan: jika ada data usang tidak perlu dibuat baru, namun untuk mutasi asesmen/rapor/status:
     - `bagikanStatusPembelajaran`: blokir jika `kelas.kuotaTerisi < kelas.kuotaMinimum` dengan `t("classBelowMinQuota", ...)`.
     - `simpanRaporSiswa` & `tarikRaporSiswa`: blokir jika `kelas.kuotaTerisi < kelas.kuotaMinimum` dengan `t("classBelowMinQuota", ...)`.

3. **API Ekspor (`src/app/api/export/class/[classId]/route.ts`)**:
   - Jika `kelas.kuotaTerisi < kelas.kuotaMinimum`, kembalikan HTTP `409 Conflict` dengan pesan JSON/teks bahwa kelas belum dimulai (menunggu kuota minimum).

4. **Portal Guru (Pages & Components)**:
   - **`src/app/[locale]/(teacher)/layout.tsx`**:
     - Notifikasi (sesi hari ini, presensi belum dicatat, antrean penilaian) dan `searchStudents`? (Catatan: siswa terdaftar tetap boleh dicari, atau notifikasi operasional hanya menghitung kelas `kelasSudahMemenuhiKuota(k)`).
     - `unrecorded7HariCount`, `totalUnrecordedCount`, `todaySessionsCount`, `pendingGradingCount`: **HANYA** menghitung kelas yang memenuhi kuota minimum (`k.status === 'aktif' && k.kuotaTerisi >= k.kuotaMinimum`).
   - **`src/app/[locale]/(teacher)/teacher/dashboard/page.tsx`**:
     - `scheduleSessions` (Sesi Mengajar Hari Ini + Kalender Sesi): hanya kelas `k.status === 'aktif' && k.kuotaTerisi >= k.kuotaMinimum`.
     - `antreanPenilaian` (Antrean Perlu Dinilai): hanya untuk kelas yang memenuhi kuota minimum.
     - `total7HariHadir`, `total7HariIzin`, `total7HariSakit`, `total7HariAlpa` & `hariAktivitasData` (Tren Kehadiran): hanya menghitung presensi dari kelas yang memenuhi kuota minimum.
   - **`src/app/[locale]/(teacher)/teacher/calendar/page.tsx`**:
     - Hanya menghasilkan `allSessions` untuk kelas yang memenuhi kuota minimum (`k.status === 'aktif' && k.kuotaTerisi >= k.kuotaMinimum`), sehingga kalender tidak menampilkan jadwal sesi berjalan untuk kelas yang belum dimulai. (Atau jika kelas dipilih/ditampilkan di `classOptions`, tetap ada di dropdown tetapi `allSessions` kosong dengan state kosong informatif).
   - **`src/app/[locale]/(teacher)/teacher/attendance/page.tsx`**:
     - Kecualikan kelas dengan `k.kuotaTerisi < k.kuotaMinimum` dari `studentRows`, `sessionRows`, `stats` (`totalPresensiDicatat`, `rataRataKehadiran`, `totalHadir`, `totalIzinSakit`, `totalAlpa`, `totalSiswaAktif`, `unrecordedSessionsCount`), dan `classFilterOptions` (atau jika difilter lewat `?classId=...` ke kelas yang menunggu kuota, tampilkan state kosong bahwa kelas menunggu kuota minimum).
   - **`src/app/[locale]/(teacher)/teacher/grades/page.tsx` & `teacher-grades-view.tsx`**:
     - Kecualikan kelas dengan `k.kuotaTerisi < k.kuotaMinimum` dari `assessmentItems`, `studentGradeItems`, `stats`, dan opsi kelas pada `QuickAssessmentModal` (`eligibleClasses` hanya yang memenuhi kuota minimum; jika tidak ada kelas yang memenuhi kuota minimum, tombol "Buat Tugas Baru" dinonaktifkan / tidak muncul).
   - **`src/app/[locale]/(teacher)/teacher/status/page.tsx`**:
     - `classOptions` hanya menyertakan kelas yang memenuhi kuota minimum (`k.status === 'aktif' && k.kuotaTerisi >= k.kuotaMinimum`), sehingga status pembelajaran tidak bisa dibuat untuk kelas yang belum dimulai.
   - **`src/app/[locale]/(teacher)/teacher/classes/[classId]/page.tsx` & `class-detail-view.tsx`**:
     - Jika `kelas.kuotaTerisi < kelas.kuotaMinimum`:
       - Server (`page.tsx`): jangan hasilkan `calendarSessions`, `activeAttendanceSession`, `firstTodaySession`, maupun `assessmentItems`; pada `studentItems` set `hadir: 0, tercatat: 0, nNilai: 0, rata: null`; pada `stats` set `totalGradeEntries: 0, totalRecordedAttendance: 0`.
       - UI (`ClassDetailView`):
         - Header tetap menampilkan teks tenang `Menunggu kuota minimum (X/Y siswa)`.
         - Header action (`useSetTeacherHeaderAction` "Buat Tugas Baru") tidak didaftarkan saat menunggu kuota minimum.
         - **Tab Daftar Siswa (`roster`)**: sembunyikan kolom `Kehadiran`, `Tugas Dinilai`, `Nilai Rata-rata` (atau tampilkan `—` tanpa persentase & tanpa tombol `Input Nilai Cepat`), sembunyikan/nonaktifkan tombol `Rapor Semester` dan `Ekspor`. Di `StudentProfileDrawer`, sembunyikan tombol input nilai & metrik nilai/kehadiran atau tampilkan `—` saat menunggu kuota.
         - **Tab Jadwal & Sesi (`schedule`)**: tampilkan empty state dengan border putus-putus halus yang menjelaskan kelas belum dimulai karena menunggu kuota minimum (`X/Y siswa`).
         - **Tab Presensi (`attendance`)**: ganti seluruh toolbar, tombol "Isi Presensi Sesi Terdekat", tombol "Lihat Rekap Presensi", dan tabel sesi dengan empty state informatif yang menjelaskan belum ada pertemuan dan presensi karena kelas menunggu kuota minimum.
         - **Tab Tugas & Asesmen (`assessments`)**: ganti seluruh toolbar, tombol "Buat Tugas", dan tabel tugas dengan empty state informatif yang menjelaskan belum ada tugas dan nilai karena kelas menunggu kuota minimum.
         - **Tab Ringkasan (`summary`)**: tampilkan status kelas menunggu kuota minimum tanpa angka presensi/nilai palsu, serta nonaktifkan/sembunyikan aksi Rapor, Dokumentasi Belajar, dan Ekspor Presensi/Nilai dengan keterangan kelas belum dimulai.
   - **`src/app/[locale]/(teacher)/teacher/classes/[classId]/sessions/[date]/attendance/page.tsx`**:
     - Jika `kelas.kuotaTerisi < kelas.kuotaMinimum`: jangan tampilkan form `AttendanceTable`, `SessionJournalForm`, maupun `SessionStatStrip`; tampilkan kartu info dengan tautan kembali ke detail kelas bahwa pertemuan dan presensi belum dapat diisi hingga kuota minimum terpenuhi.
   - **`src/app/[locale]/(teacher)/teacher/grades/[enrollmentId]/page.tsx` & `teacher/grades/assessment/[id]/page.tsx`**:
     - Jika `kelas.kuotaTerisi < kelas.kuotaMinimum`: jangan tampilkan editor nilai (`StudentGradeItemEditor` / `PenilaianForm`) atau statistik kehadiran/nilai; tampilkan halaman info terkunci dengan tautan kembali bahwa penilaian belum dibuka hingga kuota minimum terpenuhi.
   - **`src/app/[locale]/(teacher)/teacher/classes/[classId]/reports/page.tsx` & `reports/[enrollmentId]/page.tsx` & `src/lib/rapor.ts`**:
     - Pada `teacher/classes/[classId]/reports/page.tsx` dan `reports/[enrollmentId]/page.tsx`: jika `kelas.kuotaTerisi < kelas.kuotaMinimum`, tampilkan status terkunci bahwa rapor belum tersedia karena kelas belum dimulai (menunggu kuota minimum).
     - Pada `src/lib/rapor.ts`: jangan hitung `persenKehadiran = 100` saat `totalSesi === 0` jika menunggu kuota; sertakan flag/cek `kuotaTerisi` & `kuotaMinimum` (atau `kelasBelumMulai`) pada `RaporKelasData` & `RaporDetailData`, dan saat `kelasBelumMulai === true`, paksa `hadir: 0, totalSesi: 0, persenKehadiran: 0, rataRataNilai: null, totalTugasDinilai: 0, assessments: []`.

5. **Portal Orang Tua**:
   - **`src/lib/orang-tua-dashboard.ts`**:
     - Bila `p.kelas.kuotaTerisi < p.kelas.kuotaMinimum`, paksa `presensi` kosong (`total: 0, hadir: 0, izin: 0, sakit: 0, alpa: 0`), `presensiRiwayat: []`, `persenHadir: null`, `pertemuanTerakhir: null`, `nilai: []`, `catatanTerakhir: null`.
   - **`src/app/[locale]/(parent)/home/page.tsx`**:
     - Untuk kelas yang menunggu kuota minimum, pastikan tampilan kartu nilai/presensi menampilkan pesan menunggu kelas dimulai (atau empty state yang sudah ada tanpa angka/tautan rapor aktif jika belum mulai).
   - **`src/app/[locale]/(parent)/schedule-attendance/page.tsx`**:
     - Pada query `Pendaftaran.include('kelas', ...)`, ikut select `kuotaTerisi`, `kuotaMinimum`, `status`.
     - Hanya tampilkan `presensiRecords` dan `hasilMilikSaya` untuk kelas yang sudah memenuhi kuota minimum (`p.kelas.kuotaTerisi >= p.kelas.kuotaMinimum`). (Jadwal rencana tetap atau info menunggu kuota).
   - **`src/app/[locale]/(parent)/enrollments/[id]/report/page.tsx`**:
     - Jika `rapor.kelasBelumMulai` (atau `!rapor.isDiterbitkan`), tampilkan pesan rapor belum tersedia (karena kelas belum dimulai / menunggu kuota minimum).

6. **Demo Seeder (`scripts/seed-demo.ts` & `.agents/specs/demo-seeder.md`)**:
   - Masalah saat ini: `seed-prod.ts` membuat `Matematika SD Kelas 4` dan `Bahasa Inggris SMP Kelas 7` dengan `kuotaMinimum = 6`, sementara `seed-demo.ts` hanya mendaftarkan 1 siswa di Matematika (`1/6`) dan 2 siswa di Bahasa Inggris (`2/6`) lalu mengisi sesi, presensi, dan nilai pada kedua kelas tersebut.
   - Perbaikan:
     - Jadikan satu kelas demo **memenuhi kuota minimum** (mis. `Bahasa Inggris SMP Kelas 7` diisi cukup siswa demo agar `kuotaTerisi >= kuotaMinimum`, atau cek secara eksplisit setelah pendaftaran dibuat) agar portal guru/orang tua punya contoh kelas yang **sudah berjalan** dengan presensi & nilai nyata, DAN biarkan kelas satunya (`Matematika SD Kelas 4`, 1 siswa < 6) sebagai contoh kelas **Menunggu kuota minimum** yang **TIDAK diisi** sesi pertemuan, presensi, penilaian, hasil penilaian, rapor, maupun status pembelajaran!
     - Dengan demikian, skenario "kelas aktif sudah berjalan" DAN skenario "kelas menunggu kuota minimum tanpa kehadiran & nilai" keduanya teruji secara nyata di data demo.

## 4. Acceptance Criteria (Given-When-Then)
1. **AC-1 (Detail Kelas Guru - Menunggu Kuota):** Given kelas memiliki `kuotaTerisi < kuotaMinimum`, When guru membuka `/teacher/classes/[classId]`, Then header menampilkan keterangan menunggu kuota minimum, tab Presensi tidak menampilkan daftar sesi maupun tombol "Isi Presensi", tab Tugas & Asesmen tidak menampilkan daftar tugas maupun tombol "Buat Tugas", tab Daftar Siswa tidak menampilkan tombol input nilai cepat maupun angka kehadiran/nilai, dan tombol Rapor/Ekspor tidak aktif/disembunyikan.
2. **AC-2 (Halaman Operasional Guru Lainnya):** Given guru hanya memiliki atau juga memiliki kelas dengan `kuotaTerisi < kuotaMinimum`, When guru membuka Dashboard, Kalender, Rekap Presensi, Nilai & Penilaian, Status Pembelajaran, atau halaman sesi/rapor langsung via URL, Then kelas tersebut tidak memunculkan sesi hari ini, tidak masuk antrean presensi/penilaian/notifikasi, tidak menampilkan persentase 100% semu, dan rute langsung menampilkan pesan bahwa kelas belum dimulai hingga kuota minimum terpenuhi.
3. **AC-3 (Server Guard & Export):** Given kelas dengan `kuotaTerisi < kuotaMinimum`, When dipanggil server action guru (`savePresensi`, `saveNilai`, `saveSingleStudentGrade`, `saveCatatanPertemuan`, `savePenilaianBatch`, `bagikanStatusPembelajaran`, `simpanRaporSiswa`, `tarikRaporSiswa`) atau `/api/export/class/[classId]`, Then server menolak dengan error/409 yang jelas.
4. **AC-4 (Portal Orang Tua):** Given pendaftaran anak berada pada kelas dengan `kuotaTerisi < kuotaMinimum`, When orang tua membuka `/home` atau `/schedule-attendance` atau `/enrollments/[id]/report`, Then tidak ada data kehadiran atau nilai yang ditampilkan untuk kelas tersebut.
5. **AC-5 (Demo Seeder):** Given `scripts/seed-demo.ts` dijalankan setelah `scripts/seed-prod.ts`, When query dilakukan, Then kelas yang belum memenuhi kuota minimum (`Matematika SD Kelas 4`) memiliki 0 `SesiPertemuan`, 0 `Presensi`, 0 `Penilaian`, 0 `HasilPenilaian`, 0 `StatusPembelajaran`, dan `catatanRapor = null`, sedangkan kelas yang memenuhi kuota minimum (`Bahasa Inggris SMP Kelas 7`) memiliki data sesi, presensi, dan nilai demo yang lengkap.

## 5. Out-of-Scope
- Mengubah aturan bisnis evaluasi kuota minimum saat penutupan periode pendaftaran (`BR#10`) atau skema database (`contract.prisma`).
- Mengubah fitur manajemen kuota di portal Admin.
