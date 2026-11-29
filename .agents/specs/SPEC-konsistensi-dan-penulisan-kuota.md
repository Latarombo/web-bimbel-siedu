# SPEC: Konsistensi Sumber Data & Standarisasi Penulisan Kuota Kelas

> **Modul ID:** `konsistensi-dan-penulisan-kuota`  
> **Aktor:** Administrator (`role: admin`), Guru (`role: guru`), Tamu/Orang Tua (`public`/`orang_tua`)  
> **Status:** Implemented (Tahap 1 & Tahap 2 Selesai & Terverifikasi)  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [DESIGN.md](../docs/DESIGN.md), [ATURAN_SISTEM.md](../docs/ATURAN_SISTEM.md)

---

## 1. Objective & User Story

### Konteks & Masalah
1. **Tahap 1 — Inkonsistensi Sumber Data Kuota & Validasi:**
   - Tabel `/admin/classes`, `/admin/schedule`, `/admin/dashboard`, dan katalog publik membaca `kelas.kuotaTerisi`, sedangkan halaman detail `/admin/classes/[classId]` dan edit `/admin/classes/[classId]/edit` menghitung ulang dari baris `Pendaftaran` (`terdaftar`, `tertunggak`, `menunggu_pembayaran`), dan `/teacher/classes/[classId]` menampilkan `students.length` (`terdaftar`, `tertunggak`).
   - Di database saat ini, kelas hasil seed (`ID 39–50`) memiliki nilai dummy `kelas.kuota_terisi` (4–22) tanpa baris `Pendaftaran` yang sesuai, sehingga angka kuota di tabel `/admin/classes` berbeda drastis dengan angka di detail kelas.
   - Server action `saveKelas` belum memvalidasi batas bawah `kuota_maksimum >= kelas.kuotaTerisi` saat edit kelas, sehingga mengubah `kuota_maksimum` lebih rendah dari kursi terisi memicu kegagalan constraint PostgreSQL (`kelas_kuota_terisi`) tanpa pesan error form yang ramah.
2. **Tahap 2 — Inkonsistensi Penulisan & Sortir Kuota:**
   - Penulisan rasio kuota belum seragam dan sering membingungkan: `/admin/classes` menulis `10/20` + `{pct}% terisi` dengan sortir angka mentah `kuotaTerisi` (bukan rasio keterisian), `/admin/schedule` menulis `10/20` tanpa keterangan *terisi*, dan `/admin/classes/[classId]` menulis `10/20 siswa terdaftar` di header vs `10 / 20 kursi (50%)` di panel konfigurasi.

### User Story
- *Sebagai Administrator*, saya ingin angka kuota di seluruh halaman admin bersumber konsisten dari `kelas.kuotaTerisi` yang sinkron dengan data `Pendaftaran` nyata, memiliki validasi edit kuota yang aman, serta ditampilkan dengan format penulisan dan sortir yang jelas dan seragam.
- *Sebagai Guru*, saya ingin melihat perbandingan kursi terkunci vs siswa aktif di roster secara jelas pada halaman detail kelas saya.

---

## 2. Commands Verifikasi

```bash
# 1. Verifikasi TypeScript (wajib 0 error via PowerShell Windows)
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null

# 2. Verifikasi build/lint bila diperlukan (via PowerShell Windows)
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npm run lint" < /dev/null
```

Verifikasi database (Tahap 1):
- Query SQL pasca-sinkronisasi memastikan setiap baris `kelas` memiliki `kuota_terisi = COUNT(pendaftaran aktif)` dengan status `IN ('terdaftar', 'tertunggak', 'menunggu_pembayaran')`.

---

## 3. Project Structure & Affected Files

```
src/
├── app/
│   ├── actions/
│   │   └── admin.ts                                  → [Tahap 1] Validasi saveKelas: kuota_maksimum >= kuotaTerisi saat edit
│   └── [locale]/
│       ├── admin/
│       │   └── classes/[classId]/
│       │       ├── page.tsx                          → [Tahap 1] Pakai kelas.kuotaTerisi · [Tahap 2] Seragamkan penulisan kuota
│       │       └── edit/page.tsx                     → [Tahap 1] Pakai kelas.kuotaTerisi
│       └── (teacher)/teacher/classes/[classId]/
│           └── page.tsx                              → [Tahap 1] Kirim kuotaTerisi ke ClassDetailView
├── components/
│   ├── admin/views/
│   │   ├── classes-view.tsx                          → [Tahap 2] Format "{terisi}/{max} kursi" + sortir rasio keterisian
│   │   └── schedule-view.tsx                         → [Tahap 2] Label jelas pada rasio kuota (mis. "{terisi}/{max} terisi")
│   └── teacher/classes/
│       └── class-detail-view.tsx                     → [Tahap 1] Gunakan kuotaTerisi untuk Kapasitas Kuota & tampilkan info siswa aktif
├── i18n/messages/
│   ├── id/adminForms.json & admin.json               → [Tahap 1 & 2] Pesan error validasi & label kuota terstruktur
│   └── en/adminForms.json & admin.json               → [Tahap 1 & 2] Pesan error validasi & label kuota terstruktur
└── scripts/
    └── seed-katalog.ts                               → [Tahap 1] Set kuotaTerisi: 0 (hapus angka dummy tanpa pendaftaran)
```

---

## 4. Data Contracts & Code Style

- **Single Source of Truth Kuota:**
  - `kelas.kuotaTerisi` (integer, `0 <= kuotaTerisi <= kuotaMaksimum`) merepresentasikan jumlah kursi terkunci oleh pendaftaran berstatus `menunggu_pembayaran`, `terdaftar`, dan `tertunggak` (sesuai `BR#1` & `BR#11`).
- **Validasi `saveKelas` (`src/app/actions/admin.ts`):**
  ```ts
  if (kelasId > 0) {
    const [existing] = await collect(
      db.orm.public.Kelas.where({ id: kelasId }).all(),
    );
    if (existing && d.kuota_maksimum < existing.kuotaTerisi) {
      return {
        error: t('validation.checkFields'),
        fieldErrors: {
          kuota_maksimum: t('validation.maxBelowFilled', { filled: existing.kuotaTerisi }),
        },
      };
    }
  }
  ```
- **Standar Penulisan UI (Tahap 2):**
  - Gunakan `tabular-nums`, rata kanan (`text-right`) pada sel tabel (`/admin/classes`).
  - Portal internal (Admin & Guru) menulis `{terisi}/{maksimum}` dengan satuan/keterangan terisi (`kursi`, `% terisi`), tanpa spasi di sekitar `/` agar konsisten di seluruh UI.
  - Katalog publik (`/classes`, `/classes/[id]`) tetap menampilkan **sisa kursi** (`Sisa {available} dari {total} kursi`) sesuai sudut pandang calon pendaftar.

---

## 5. Testing & Verification Strategy

- Tidak ada test runner baru yang ditambahkan; verifikasi dilakukan via:
  1. `npx tsc --noEmit` (strict TypeScript check, 0 error).
  2. Verifikasi SQL langsung ke PostgreSQL (Supabase) bahwa `kuota_terisi` seluruh baris `kelas` cocok dengan `COUNT(pendaftaran)` aktif (`terdaftar`, `tertunggak`, `menunggu_pembayaran`).
  3. Pengecekan manual rute terdampak (`/admin/classes`, `/admin/classes/[classId]`, `/admin/classes/[classId]/edit`, `/admin/schedule`, `/teacher/classes/[classId]`).

---

## 6. Boundaries

- **Always do:**
  - Eksekusi bertahap: selesaikan dan verifikasi **Tahap 1** tuntas sebelum menyentuh **Tahap 2**.
  - Gunakan pattern `ponytail` (diff minimal, tanpa abstraksi spekulatif) dan patuhi `CONSTRAINTS.md` (termasuk `tabular-nums`, tanpa header pill clutter, tanpa suppress type).
  - Jalankan verifikasi `tsc` via `powershell.exe -NonInteractive -NoProfile ... < /dev/null`.
- **Ask first:**
  - Perubahan skema database (`contract.prisma` / migrasi DDL).
  - Perubahan aturan bisnis `BR#1` / `BR#11` atau format katalog publik `/classes`.
- **Never do:**
  - Menghapus data `Pendaftaran` nyata atau menurunkan `CONSTRAINTS.md`.
  - Menjalankan perintah mutating `npm` di WSL.

---

## 7. Detailed Implementation Plan & Acceptance Criteria (GWT)

### Tahap 1: Konsistensi Sumber Data & Validasi Kuota (Prioritas Pertama)

1. **Sinkronisasi Database & Seed (`scripts/seed-katalog.ts` + SQL Update):**
   - **Given** kelas `ID 39–50` di DB memiliki `kuota_terisi` dummy yang tidak sesuai dengan baris `Pendaftaran` aktif,  
   - **When** sinkronisasi dijalankan,  
   - **Then** setiap `kelas.kuota_terisi` di DB bernilai tepat sama dengan jumlah `Pendaftaran` berstatus `('terdaftar', 'tertunggak', 'menunggu_pembayaran')` untuk kelas tersebut, dan `scripts/seed-katalog.ts` tidak lagi mengisi `kuotaTerisi` fiktif (`0`).

2. **Penyatuan Sumber Data di Admin & Guru:**
   - **Given** halaman `/admin/classes/[classId]` dan `/admin/classes/[classId]/edit`,  
   - **When** halaman dimuat,  
   - **Then** nilai kuota terisi dibaca langsung dari `kelas.kuotaTerisi` sehingga identik dengan tabel `/admin/classes`, `/admin/schedule`, dan `/admin/dashboard`.
   - **Given** halaman `/teacher/classes/[classId]`,  
   - **When** tab ringkasan (`Statistik Kelas`) dimuat,  
   - **Then** *Kapasitas Kuota* menampilkan `{kuotaTerisi}/{kuotaMaksimum} ({capacityPct}%)` berdasarkan `kelas.kuotaTerisi`, sedangkan *Siswa Aktif* tetap menampilkan jumlah siswa terdaftar/tertunggak di roster (`stats.activeStudents`).

3. **Validasi Edit `kuota_maksimum` di `saveKelas` (`src/app/actions/admin.ts`):**
   - **Given** kelas dengan `kuotaTerisi = 8`,  
   - **When** admin mengedit kelas dan mengisi `kuota_maksimum = 5`,  
   - **Then** `saveKelas` mengembalikan `fieldErrors.kuota_maksimum` yang terlokalisasi (`id`/`en`) tanpa memicu error database mentah.

---

### Tahap 2: Standarisasi Penulisan & Sortir Kuota (Dikerjakan Setelah Tahap 1 Selesai)

1. **Tabel `/admin/classes` (`src/components/admin/views/classes-view.tsx`):**
   - **Given** tabel daftar kelas di `/admin/classes`,  
   - **When** baris kelas dirender,  
   - **Then** kolom `Kuota` menampilkan `{c.kuotaTerisi}/{c.kuotaMaksimum} kursi` di baris utama dan `{pct}% terisi` (atau `Penuh` bila 100%) sebagai keterangan sekunder di bawahnya, dengan `tabular-nums`.
   - **When** admin mengurutkan kolom `Kuota`,  
   - **Then** sortir membandingkan rasio keterisian (`kuotaTerisi / Math.max(kuotaMaksimum, 1)`), dengan tie-breaker `kuotaTerisi`.

2. **Detail Kelas Admin `/admin/classes/[classId]`:**
   - **Given** halaman detail kelas admin,  
   - **When** header dan panel *Konfigurasi Kuota & Keuangan* dirender,  
   - **Then** keduanya menggunakan format konsisten tanpa spasi di sekitar `/` (`{kuotaTerisi}/{kelas.kuotaMaksimum} kursi ({pctKuota}%)` dan meta `{kuotaTerisi}/{kelas.kuotaMaksimum} kursi terisi`).

3. **Kartu Jadwal `/admin/schedule` (`src/components/admin/views/schedule-view.tsx`):**
   - **Given** kartu sesi di `/admin/schedule`,  
   - **When** kapasitas kelas ditampilkan di footer kartu,  
   - **Then** ditulis `{j.kuotaTerisi}/{j.kuotaMaksimum} terisi` agar jelas maknanya tanpa membuka halaman detail.

---

## 8. Out-of-Scope
- Mengubah cara perhitungan atau tampilan sisa kursi di katalog publik (`/classes`, `/classes/[id]`).
- Menambahkan fitur manajemen/reset kuota manual di UI admin atau mengubah skema tabel `kelas` (`contract.prisma`).
- Memperbaiki kolom legacy lain di `scripts/seed-katalog.ts` di luar `kuotaTerisi` kecuali diperlukan agar tidak menyisipkan kuota fiktif.

---

## 9. Open Questions
Tidak ada pertanyaan terbuka — seluruh keputusan kunci (sumber data tunggal `kelas.kuotaTerisi`, sinkronisasi DB nyata, dan standar format `{terisi}/{maksimum}` per tahap) telah disepakati.
