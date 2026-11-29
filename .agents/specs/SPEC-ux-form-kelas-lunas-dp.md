# SPEC: Peningkatan UX Form Kelas (Pilihan Lunas / DP & Auto-Kalkulasi Harga)

> **Modul ID:** `ux-form-kelas-lunas-dp`  
> **Aktor:** Administrator (`role: admin`)  
> **Status:** Implemented (Selesai & Terverifikasi `tsc --noEmit`)  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [DESIGN.md](../docs/DESIGN.md), [ATURAN_SISTEM.md](../docs/ATURAN_SISTEM.md)

---

## 1. Objective & User Story

### Konteks & Masalah
Pada form tambah/edit kelas ([KelasForm](file:///mnt/d/projek_react/PJBL/siedu/src/components/admin/kelas-form.tsx)) yang dipakai di modal `/admin/classes`, `/admin/classes/new`, dan `/admin/classes/[classId]/edit`:
1. Admin dihadapkan pada 3 input angka sejajar (`Biaya per semester`, `Biaya DP (kosong = non-DP)`, `Tenor maksimum (kosong = non-DP)`) tanpa pemilih skema pembayaran yang eksplisit.
2. Admin harus memahami aturan implisit bahwa kedua kolom DP dan tenor wajib kosong bersama atau terisi bersama (`BR#12`), tanpa ada bantuan kalkulasi otomatis.
3. Tidak ada umpan balik langsung (*live preview*) berapa nominal cicilan per tahap yang akan dilihat orang tua sesuai rumus `BR#28`: `(biaya_periode - biaya_dp) / (tenor - 1)`.
4. Struktur form belum dikelompokkan secara visual berdasarkan bagian tugas (Identitas & Pengajar · Kuota & Status · Biaya & Skema Pembayaran · Jadwal).
5. **Hilangnya isian form saat terjadi error validasi (flash message):** Karena React 19 secara otomatis me-reset input uncontrolled (`defaultValue`) pada `<form action={formAction}>` setelah server action selesai, isian yang sudah diketik admin langsung hilang kembali ke nilai awal setiap kali muncul pesan error validasi (mis. jadwal bentrok atau field kurang lengkap) — hal ini terjadi di `KelasForm` maupun form admin lain (`PeriodeForm`, `GuruForm`, `OrangTuaForm`, `JadwalForm`, `AnakForm`).

### User Story
*Sebagai Administrator*, saat menambah atau mengedit kelas, saya ingin:
- Memilih secara eksplisit apakah kelas hanya mendukung pembayaran **Lunas saja** atau juga menyediakan **Lunas & DP (Cicilan)**.
- Saat memilih **Lunas & DP (Cicilan)** dan mengisi Biaya Semester serta Tenor (atau memilih preset DP), nominal **Biaya DP terisi otomatis** (tetap bisa diedit manual) dan **simulasi nominal cicilan per tahap** langsung terlihat akurat.
- Mengisi form dengan alur yang terstruktur, cepat dipindai, responsif di mobile/desktop, aksesibel lewat keyboard, dan **seluruh input yang sudah diisi tidak hilang saat muncul pesan error/flash message**.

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
│   └── admin/
│       ├── kelas-form.tsx                    → Redesign UX form terstruktur + pemilih Lunas/DP + auto-fill DP + simulasi + preserve state saat flash message
│       ├── periode-form.tsx                  → Preserve isian form saat error flash message (hindari auto-reset React 19)
│       ├── guru-form.tsx                     → Preserve isian form saat error flash message
│       └── views/
│           ├── parents-view.tsx              → Preserve isian OrangTuaForm saat error flash message
│           ├── schedule-view.tsx             → Preserve isian JadwalForm saat error flash message
│           └── students-view.tsx             → Preserve isian AnakForm saat error flash message
├── app/
│   └── actions/
│       └── admin.ts                          → Validasi server tetap selaras BR#12 (pastikan mode Lunas mengirim kosong/null, DP wajib valid)
└── i18n/messages/
    ├── id/adminForms.json                    → Label & teks helper baru untuk skema Lunas/DP, preset, dan simulasi
    └── en/adminForms.json                    → Label & teks helper EN yang sejajar
```

*(Catatan: `src/app/[locale]/admin/classes/new/page.tsx`, `src/app/[locale]/admin/classes/[classId]/edit/page.tsx`, dan `src/components/admin/views/classes-view.tsx` semuanya sudah memanggil `KelasForm`, sehingga perubahan pada `KelasForm` otomatis berlaku di ketiga titik masuk tersebut tanpa duplikasi.)*

---

## 4. Data Contracts & UX Behavior

### A. Grouping Section Form (Operate Mode — Clean & Scannable)
`KelasForm` dikelompokkan ke dalam 4 bagian berurutan menggunakan `<fieldset>` + `<legend>` semantik dengan pemisah visual halus (`border-slate-200 dark:border-slate-800`, tanpa nomor urut `01/02/03`, tanpa decorative icon, sesuai [CONSTRAINTS.md](../../CONSTRAINTS.md)):
1. **Identitas & Pengajar:** `Nama Kelas`, `Mata Pelajaran`, `Guru Pengampu`, `Semester`, `Jenjang`, `Tingkat / Kelas`, `Ruang Kelas`.
2. **Kuota & Status:** `Kuota Maksimum`, `Kuota Minimum`, `Status Kelas`.
3. **Biaya & Skema Pembayaran:**
   - **Biaya per semester (`biaya_periode`)**: input nominal Rp dengan format preview rupiah (`tabular-nums`) di bawah/samping saat bernilai > 0.
   - **Pilihan Skema Pembayaran (`payment_mode` — native `<input type="radio">`):**
     - **Opsi 1 — `Lunas saja` (`lunas`):** Orang tua membayar penuh satu kali di awal. Input `biaya_dp` dan `tenor_maksimum` disembunyikan dari tampilan (tidak dirender ke DOM sehingga `FormData` mengirim `undefined` / tersimpan `null` sesuai `BR#12`).
     - **Opsi 2 — `Lunas & DP (Cicilan)` (`dp_cicilan`):** Orang tua dapat memilih bayar lunas atau DP + cicilan. Memunculkan kontrol `Tenor maksimum` dan `Biaya DP` + panel simulasi rincian pembayaran.
4. **Jadwal Sesi Mingguan:** Mempertahankan fungsi multi-row jadwal (1–7 hari, tombol `Isi 7 Hari` dan `+ Tambah Sesi`, `type="button"`).

### B. Logika Auto-Fill DP & Kalkulasi Simulasi (`BR#12` & `BR#28`)
- **State awal saat Edit vs Tambah Baru:**
  - Jika `defaults?.biayaDp` dan `defaults?.tenorMaksimum` ada → mode awal `dp_cicilan`, `dpEditedManually = true` (melindungi nilai asli kelas saat edit).
  - Jika kelas baru (`!defaults`) → mode awal `lunas` (atau langsung berpindah ke `dp_cicilan` saat admin memilih opsi DP).
- **Mekanisme Auto-Fill Top-Down (`computeAutoDp`):**
  - Default tenor saat pertama kali pindah ke mode `dp_cicilan` (bila belum ada): **`4` tahap** (1 DP + 3 cicilan).
  - Pilihan cepat Tenor (`2`, `3`, `4`, `5`, `6` tahap — tombol `type="button"` dengan `aria-pressed`) plus input angka `tenor_maksimum` (min `2`, max `12` atau sesuai angka input) agar tetap fleksibel.
  - Rumus auto-fill DP default (saat `dpEditedManually === false` dan `biayaPeriode > 0`):
    - **Proporsional 1 tahap** (`Math.round(biayaPeriode / tenor / 1000) * 1000`, dijaga minimal `1000` dan `< biayaPeriode`), sehingga misal Rp 1.200.000 dengan tenor 4 menghasilkan **DP Rp 300.000** + **3× cicilan Rp 300.000**.
  - Tombol preset persentase DP cepat (`20%`, `25%`, `30%`, `50%` — `type="button"`): menghitung `Math.round((biayaPeriode * pct) / 1000) * 1000` dan mengisi langsung input `biaya_dp`, sekaligus menyinkronkan simulasi.
  - Jika admin mengetik langsung di input `biaya_dp`, flag `dpEditedManually = true` aktif sehingga perubahan `biaya_periode` atau `tenor` tidak menimpa angka manual admin; tersedia tombol kecil `"Hitung ulang DP"` (`type="button"`) untuk mengembalikan auto-fill bila diinginkan.
- **Simulasi Ringkas Pembayaran (Live Preview):**
  - Saat `biayaPeriode > 0`, `biayaDp > 0`, `biayaDp < biayaPeriode`, dan `tenor >= 2`:
    - Menampilkan ringkasan jujur ber-`tabular-nums`:
      - `Uang Muka (DP): Rp X`
      - `Cicilan: (tenor - 1) × Rp Y / tahap` (dengan `Math.floor((biayaPeriode - biayaDp) / (tenor - 1))`, selaras 100% dengan `SkemaPembayaran` & `DaftarForm`, plus catatan bila ada sisa pembulatan pada cicilan terakhir).
      - `Total: Rp biayaPeriode`
  - Bila `biayaDp >= biayaPeriode` atau `biayaPeriode <= 0`, menampilkan pesan panduan tenang agar `Biaya DP` lebih kecil dari `Biaya Semester` (`BR#12`).

### C. Aksesibilitas & Standar Web (`modern-web-guidance`)
- Gunakan `<fieldset>` + `<legend>` untuk pengelompokan skema pembayaran dan setiap grup form.
- Gunakan native `<input type="radio">` yang terhubung ke `<label>` untuk pilihan `Lunas saja` vs `Lunas & DP (Cicilan)`, dengan `.sr-only` / `clip-path: inset(50%)` dan indikator `:focus-visible` yang jelas (bukan `display: none`).
- Seluruh tombol preset/aksi sekunder wajib `type="button"` dan memiliki target sentuh memadai (`min-h-10` / `min-h-11` di mobile).
- Angka input harga dan preview menggunakan `tabular-nums`, tetap `text-base sm:text-sm` agar tidak memicu auto-zoom di iOS.

### D. Preservasi Isian Form Saat Muncul Flash Message Error
- Seluruh form admin yang memakai `useActionState` (`KelasForm`, `PeriodeForm`, `GuruForm`, `OrangTuaForm`, `JadwalForm`, `AnakForm`) tidak boleh kehilangan nilai input ketika server action mengembalikan `{ error, fieldErrors }`.
- Implementasi memakai `onSubmit` dengan `e.preventDefault()` + `startTransition(() => formAction(new FormData(e.currentTarget)))` (mengikuti pola [DaftarForm](file:///mnt/d/projek_react/PJBL/siedu/src/components/pendaftaran/daftar-form.tsx#L116-L120)) serta state terkontrol pada field interaktif di `KelasForm`, sehingga React 19 tidak me-reset input DOM saat validasi gagal.
- Status loading tombol submit memakai `pending || isPendingTransition`. Pada modal edit/create, form hanya ditutup/di-reset ketika `res.ok && !res.error`.

---

## 5. Acceptance Criteria (Given-When-Then)

1. **Mode Lunas Saja (Default Kelas Baru):**
   - **Given** admin membuka Tambah Kelas Baru (`/admin/classes` modal atau `/admin/classes/new`),  
   - **When** opsi `Lunas saja` aktif,  
   - **Then** input `Biaya DP` dan `Tenor maksimum` tidak muncul, dan saat disubmit ke `saveKelas`, `biayaDp` serta `tenorMaksimum` tersimpan sebagai `null`.

2. **Pindah ke Mode DP & Auto-Fill Harga:**
   - **Given** admin mengisi `Biaya per semester = 1200000`,  
   - **When** admin memilih opsi `Lunas & DP (Cicilan)`,  
   - **Then** tenor default terisi (`4`), field `Biaya DP` otomatis terisi (`300000`), dan simulasi menampilkan `DP Rp 300.000` + `3× cicilan Rp 300.000`.

3. **Ubah Tenor atau Preset Persentase DP:**
   - **Given** mode `Lunas & DP (Cicilan)` aktif dan `Biaya DP` belum diubah manual (atau admin klik preset `25%` / pilih tenor `3`),  
   - **When** admin mengubah `Tenor` menjadi `3` (atau mengubah `Biaya per semester`),  
   - **Then** `Biaya DP` dan simulasi cicilan per tahap otomatis diperbarui secara real-time.

4. **Edit Manual DP & Proteksi Saat Edit Kelas Eksisting:**
   - **Given** admin membuka Edit Kelas yang sudah memiliki `biayaDp` dan `tenorMaksimum`,  
   - **When** halaman/modal edit dimuat,  
   - **Then** mode `Lunas & DP (Cicilan)` aktif dengan nilai asli `biayaDp` & `tenorMaksimum` terjaga (tidak tertimpa auto-fill), dan tetap menampilkan simulasi cicilan.

5. **Validasi Konsistensi Server & Error Handling:**
   - **Given** admin memilih `Lunas & DP (Cicilan)` namun mengosongkan DP atau mengisi DP `>= biaya_periode`,  
   - **When** form disubmit,  
   - **Then** mode `Lunas & DP (Cicilan)` tetap terbuka menampilkan `fieldErrors` dari server (`saveKelas`) tanpa mereset input admin.

6. **Preservasi Nilai Input Saat Ada Flash Message Error (Semua Form Admin):**
   - **Given** admin mengisi sebagian atau seluruh field di `KelasForm` (atau `PeriodeForm`, `GuruForm`, `OrangTuaForm`, `JadwalForm`, `AnakForm`) lalu memicu error validasi server (mis. jadwal bentrok, nomor telepon tidak valid, atau kuota maksimum di bawah terisi),  
   - **When** flash message error tampil (`state.error` / `state.fieldErrors`),  
   - **Then** seluruh nilai yang sudah diisi admin tetap bertahan di dalam input dan tidak hilang/kosong kembali.

---

## 6. Out-of-Scope
- Mengubah skema database `kelas` (`contract.prisma`) atau logika perhitungan tagihan di `src/lib/services/pendaftaran.ts` / `pembayaran.ts`.
- Menambahkan preset harga otomatis berdasarkan jenjang (TK/SD/SMP/SMA).
- Mengubah komponen checkout orang tua (`SkemaPembayaran` / `DaftarForm`).

---

## 7. Open Questions
Tidak ada pertanyaan terbuka — seluruh keputusan UX dan kontrak domain telah dikonfirmasi.
