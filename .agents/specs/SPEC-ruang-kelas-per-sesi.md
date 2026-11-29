# SPEC: Ruang Kelas per Sesi Jadwal & Override Sesi Pertemuan

> **Status:** Approved (Dikonfirmasi Pengguna pada 29 Nov 2026)  
> **Ruang Lingkup:** Skema Database (`Kelas`, `JadwalItem`, `SesiPertemuan`), Migrasi PostgreSQL/Supabase, Form Buat/Edit Kelas Admin, Server Actions Admin, Detail Kelas Admin (Override Sesi), serta Tampilan Ruangan di Portal Admin, Guru, Orang Tua, dan Katalog.

---

## 1. Objective & User Story

Memindahkan alokasi **Ruang Kelas** dari tingkat entitas `Kelas` (satu ruangan tetap per kelas) ke tingkat **sesi jadwal mingguan** (`JadwalItem.tempat`) serta mendukung **override ruang kelas per tanggal pertemuan** (`SesiPertemuan.tempat`). Dengan perubahan ini, satu kelas dapat memiliki ruang kelas berbeda tiap hari (misalnya Senin di Gedung A, Selasa di Gedung B) dan admin dapat melakukan penyesuaian ruang untuk tanggal pertemuan tertentu tanpa memengaruhi jadwal mingguan atau histori presensi.

### User Stories
1. **Sebagai Admin (Buat/Edit Kelas):** Saat membuat atau mengedit kelas, field *Ruang Kelas* tidak lagi berada di bagian Identitas Kelas, melainkan di setiap baris Jadwal Sesi Mingguan (menggantikan label *"Tempat / Alamat"* menjadi *"Ruang Kelas"*).
2. **Sebagai Admin (Kelas Sudah Berjalan):** Saya dapat memperbarui *Ruang Kelas* pada slot jadwal yang sudah ada (hari & jam sama) meskipun kelas tersebut sudah memiliki catatan presensi atau sesi pertemuan, tanpa merusak histori presensi.
3. **Sebagai Admin (Override Tanggal Pertemuan):** Di halaman Detail Kelas (`/admin/classes/[classId]?tab=jadwal`), saya dapat menetapkan atau menghapus override *Ruang Kelas* untuk tanggal pertemuan tertentu (`SesiPertemuan`). Jika dikosongkan (`null`), ruang pertemuan otomatis mengikuti *Ruang Kelas* pada jadwal mingguan (`JadwalItem`).
4. **Sebagai Guru & Orang Tua:** Jadwal, kalender sesi, tiket pendaftaran kelas, dan halaman detail menampilkan informasi ruangan yang diturunkan dari sesi jadwal (dan override tanggal sesi bila ada).

---

## 2. Command Verifikasi

```bash
# Emit kontrak Prisma Next setelah perubahan contract.prisma
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma contract emit" < /dev/null

# Verifikasi TypeScript bersih tanpa error
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null

# Verifikasi sinkronisasi kontrak & database
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma db verify" < /dev/null
```

---

## 3. Data Contracts & Schema Changes

### A. Skema Database (`src/prisma/contract.prisma`)
1. **Model `Kelas`:**
   - Hapus kolom `ruangan String? @map("ruangan")`.
   - Hapus check constraint `@@check(expression: "ruangan IS NULL OR length(ruangan) <= 50", name: "kelas_ruangan_len")`.
2. **Model `JadwalItem`:**
   - Pertahankan `tempat String? @map("tempat")` (`@@check(expression: "tempat IS NULL OR length(tempat) <= 150", name: "jadwal_tempat_len")`) sebagai penyimpan **Ruang Kelas** per slot jadwal mingguan.
3. **Model `SesiPertemuan`:**
   - Tambah kolom nullable `tempat String? @map("tempat")`.
   - Tambah check constraint `@@check(expression: "tempat IS NULL OR length(tempat) <= 150", name: "sesi_tempat_len")`.
   - Resolusi ruang pertemuan konkret: `sesiPertemuan.tempat ?? jadwalItem.tempat ?? null`.

### B. Migrasi PostgreSQL/Supabase
1. Backfill data sebelum menghapus `kelas.ruangan`:
   ```sql
   UPDATE public.jadwal_item ji
   SET tempat = k.ruangan
   FROM public.kelas k
   WHERE ji.kelas_id = k.id
     AND ji.tempat IS NULL
     AND k.ruangan IS NOT NULL;
   ```
2. Hapus constraint `kelas_ruangan_len` (bila ada) dan kolom `kelas.ruangan`.
3. Tambah kolom `sesi_pertemuan.tempat text` dan constraint `sesi_tempat_len CHECK (tempat IS NULL OR length(tempat) <= 150)`.
4. Sign marker `prisma_contract.marker` agar sinkron dengan `contract.json`.

### C. Kontrak Helper & Server Actions
- **Helper Ringkasan Ruang Kelas (`src/lib/format/ruangan.ts` atau util ringkas):**
  - `ringkasanRuanganJadwal(jadwal: { hari: string; tempat?: string | null }[]): string | null`
    - Jika tidak ada ruangan terisi: `null`.
    - Jika seluruh ruangan terisi bernilai identik (1 unik): kembalikan nilai ruangan tersebut (mis. `"Gedung A"`).
    - Jika berbeda antar sesi: kembalikan ringkasan terurut per hari (mis. `"Senin: Gedung A · Selasa: Gedung B"`).
- **Server Action `saveKelas` (`src/app/actions/admin.ts`):**
  - Hapus field `ruangan` dari `kelasSchema` dan `values`.
  - Validasi `jadwal_tempat_${i}` maks 150 karakter.
  - Saat `kelasId > 0` dan `presensiAda.length > 0 || sesiAda.length > 0`:
    - Jika komposisi slot (`hari`, `jamMulai`, `jamSelesai`) sama dengan `existingJadwal`, perbarui kolom `tempat` pada setiap baris `JadwalItem` yang cocok tanpa menghapus `JadwalItem` maupun menyentuh `Presensi`/`SesiPertemuan`.
    - Jika admin mencoba menambah/menghapus/mengubah hari atau jam slot saat presensi/sesi sudah ada, kembalikan pesan error yang jelas bahwa slot hari/jam terkunci (hanya ruang kelas yang dapat diubah).
- **Server Action `simpanRuangSesiPertemuan` (`src/app/actions/admin.ts`):**
  - Guard ketat: `guardAdmin()` (Hanya Admin).
  - Input: `kelas_id`, `jadwal_item_id`, `tanggal_pertemuan`, `tempat` (kosong = reset ke `null` / ikut jadwal mingguan; maks 150 karakter).
  - Validasi `jadwalItem` milik `kelasId`, `tanggalPertemuan` berada di rentang periode kelas & sesuai hari slot (atau sudah tersimpan di `SesiPertemuan`).
  - Jika baris `SesiPertemuan` untuk `(jadwalItemId, tanggalPertemuan)` sudah ada → `update({ tempat })`; jika belum ada → `create({ jadwalItemId, tanggalPertemuan, jamMulai: slot.jamMulai, jamSelesai: slot.jamSelesai, tempat })`.

---

## 4. Vertical Slices & Task Breakdown

### Slice 1: Skema Database, Migrasi & Helper Ruangan
- Update `src/prisma/contract.prisma` (hapus `Kelas.ruangan` & check-nya; tambah `SesiPertemuan.tempat` & check-nya).
- Jalankan `npx prisma contract emit`.
- Eksekusi migrasi backfill + DDL di Supabase dan sinkronkan marker (`npx prisma db sign`).
- Tambahkan helper ringkasan ruangan jadwal di `src/lib/format/ruangan.ts`.

### Slice 2: Form Buat/Edit Kelas & Action `saveKelas`
- **`src/components/admin/kelas-form.tsx`**:
  - Hapus input `ruangan` dari Bagian 1 (Identitas & Pengajar) dan properti `ruangan` dari `defaults`.
  - Di Bagian 4 (Jadwal Sesi Mingguan), ubah label `"Tempat / Alamat"` menjadi `"Ruang Kelas"` (`t("kelas.room")`), placeholder `"cth. Gedung A - Ruang 2A"`, dan tampilkan pesan error per baris jika ada.
- **`src/app/actions/admin.ts`**:
  - Hapus `ruangan` dari `kelasSchema` dan `saveKelas`.
  - Izinkan pembaruan `tempat` pada `JadwalItem` saat edit kelas yang sudah memiliki `Presensi` / `SesiPertemuan`.
- **`src/app/[locale]/admin/classes/page.tsx`**, **`src/components/admin/views/classes-view.tsx`**, **`src/app/[locale]/admin/classes/[classId]/edit/page.tsx`**:
  - Hapus passing `ruangan` dari `Kelas` ke `KelasForm`.
- **`src/i18n/messages/{id,en}/adminForms.json`**:
  - Sesuaikan pesan validasi `roomMax` menjadi 150 karakter bila diperlukan.

### Slice 3: Override Ruang Kelas per Sesi Pertemuan (Hanya Admin)
- **`src/app/actions/admin.ts`**: Tambah `simpanRuangSesiPertemuan`.
- **`src/components/admin/session-room-override.tsx`** & **`src/app/[locale]/admin/classes/[classId]/page.tsx`**:
  - Di tab `Jadwal & Presensi`, tampilkan ruangan masing-masing slot (`j.tempat || 'Belum ditentukan'`), serta panel/bagian pengelolaan **Penyesuaian Ruang per Tanggal Sesi** (daftar tanggal pertemuan dari `rencanakanSesi` + `SesiPertemuan` tersimpan, dengan kontrol edit cepat ruang override per tanggal & tombol reset ke jadwal mingguan).

### Slice 4: Sinkronisasi Tampilan Ruangan di Seluruh Portal
- **`src/app/[locale]/admin/classes/[classId]/page.tsx`**: Header `desc` turunkan dari `ringkasanRuanganJadwal(jadwalAll)` dan tiap slot menampilkan `j.tempat`.
- **`src/app/[locale]/admin/schedule/page.tsx`**: `tempat: j.tempat ?? ''` (tanpa fallback `kelas.ruangan`).
- **`src/app/[locale]/admin/enrollments/[id]/page.tsx`**: Tampilkan ringkasan ruangan dari `jadwal`.
- **`src/app/[locale]/(parent)/enrollments/[id]/page.tsx`** & **`payment-result/page.tsx`** & **`src/components/parent/class-ticket.tsx`**: Kirim `ruangan` dari ringkasan jadwal (dan opsional per-jadwal ruangan di `ClassTicket`).
- **`src/lib/orang-tua-dashboard.ts`**, **`src/app/[locale]/(parent)/schedule-attendance/page.tsx`**, **`src/app/[locale]/(parent)/home/page.tsx`**: Hapus seleksi `Kelas.ruangan`, resolve dari `SesiPertemuan.tempat ?? JadwalItem.tempat` untuk pertemuan nyata, serta ringkasan jadwal untuk header kelas.
- **`src/app/[locale]/(teacher)/teacher/calendar/page.tsx`**, **`src/app/[locale]/(teacher)/teacher/classes/[classId]/page.tsx`**, **`src/app/[locale]/(teacher)/teacher/classes/[classId]/sessions/[date]/attendance/page.tsx`**: Sertakan/tampilkan ruangan sesi dari `stored?.tempat ?? slot.tempat` bila relevan (read-only untuk guru).
- **`src/lib/katalog.ts`**: Ganti `coalesce(k.ruangan, '')` di query SQL pencarian katalog dengan `coalesce(ji.tempat, '')` yang diagregasi di CTE `jadwal_teks`.

---

## 5. Acceptance Criteria (Given-When-Then)

1. **Form Buat/Edit Kelas:**
   - *Given* Admin membuka modal Tambah Kelas atau halaman Edit Kelas, *When* form dirender, *Then* tidak ada field *Ruang Kelas* di bagian Identitas Kelas, dan setiap baris di bagian Jadwal Sesi Mingguan memiliki field *Ruang Kelas* (`jadwal_tempat_i`).
   - *Given* Admin mengisi Senin di `"Gedung A - R.101"` dan Selasa di `"Gedung B - Lab 2"`, *When* kelas disimpan, *Then* masing-masing baris `JadwalItem` tersimpan dengan kolom `tempat` sesuai harinya.
2. **Edit Ruang Kelas pada Kelas Berjalan:**
   - *Given* Kelas sudah memiliki catatan presensi atau `SesiPertemuan`, *When* Admin mengubah *Ruang Kelas* pada jadwal Senin tanpa mengubah hari/jam, *Then* perubahan tersimpan ke `JadwalItem.tempat` dan histori presensi/sesi tetap utuh.
3. **Override Ruang per Tanggal Pertemuan (Hanya Admin):**
   - *Given* Admin membuka Detail Kelas tab Jadwal & Presensi, *When* Admin mengatur override ruangan untuk tanggal tertentu (mis. `"Aula Lt. 3"`), *Then* `SesiPertemuan.tempat` tersimpan untuk tanggal tersebut dan jika dikosongkan (`null`), tampilan kembali mengikuti `JadwalItem.tempat`.
   - *Given* Pengguna non-admin (Guru/Orang Tua), *When* memanggil action override ruang sesi, *Then* sistem menolak permintaan.
4. **Konsistensi Lintas Portal & Katalog:**
   - *Given* `Kelas.ruangan` dihapus dari skema dan DB, *When* halaman Admin, Guru, Orang Tua, dan Katalog dibuka atau dicari berdasarkan nama ruangan, *Then* seluruh halaman berjalan tanpa error SQL/TypeScript dan menampilkan ruangan sesuai jadwal/sesi.

---

## 6. Out-of-Scope
- Pemilihan ruangan dari master data tabel `Ruangan` terpisah (saat ini tetap teks bebas per sesi hingga ada kebutuhan manajemen aset ruangan).
- Deteksi bentrok ruangan antar kelas berbeda (saat ini hanya bentrok jadwal guru BR#6).
- Perubahan ruang pertemuan oleh guru (dibatasi hanya Admin).
