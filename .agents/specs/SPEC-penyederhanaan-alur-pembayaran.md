# SPEC: Penyederhanaan Alur Pendaftaran & Pembayaran (2 Langkah + Auto-Snap)

> **Modul ID:** `penyederhanaan-alur-pembayaran`  
> **Aktor:** Orang Tua (`role: orang_tua`)  
> **Status:** Ready for Implementation  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [SPEC-midtrans-snap-checkout.md](./SPEC-midtrans-snap-checkout.md)

---

## 1. Objective & User Story

### Konteks & Masalah
Alur pendaftaran hingga jendela Midtrans Snap terbuka saat ini memerlukan **4 halaman terpisah**:
1. `/classes/[id]` (`SkemaPembayaran`) → pilih anak, metode, tenor → *Lanjut ke Pembayaran*.
2. `/classes/[id]/daftar` (`DaftarForm`) → ringkasan ulang *read-only* → *Pilih Metode Bayar* (`daftarKelas`).
3. `/enrollments/[id]` → halaman menunggu pembayaran → *Bayar Sekarang*.
4. `/enrollments/[id]/pay` (`SnapCashier`) → *Lanjutkan Pembayaran via Midtrans* → popup Snap.

Langkah 2 (`/classes/[id]/daftar`) menduplikasi ringkasan yang sudah dipilih di `/classes/[id]`, dan langkah 3 (`/enrollments/[id]`) menjadi persinggahan ekstra sebelum masuk ke kasir `/enrollments/[id]/pay`.

### User Story
- *Sebagai Orang Tua*, setelah memilih anak, metode pembayaran, dan tenor di halaman detail kelas (`/classes/[id]`), saya ingin klik **1 tombol** untuk langsung membuat pendaftaran dan masuk ke kasir (`/enrollments/[id]/pay`) yang otomatis membuka jendela Midtrans Snap tanpa melalui halaman konfirmasi berulang.

---

## 2. Commands Verifikasi

```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Affected Files

- **Dihapus permanen:**
  - `src/app/[locale]/(public)/classes/[id]/daftar/page.tsx` (dan folder `daftar/`)
  - `src/components/pendaftaran/daftar-form.tsx`
- **Diubah:**
  - `src/components/kelas/skema-pembayaran.tsx`:
    - Hubungkan `form#form-pendaftaran` langsung ke server action `daftarKelas` via `useActionState` + `useTransition`.
    - Kirim `anak_id`, `kelas_id`, `metode_bayar` (`lunas` / `dp_cicilan`), dan `tenor_bulan` (saat `dp_cicilan`).
    - Saat `state.ok && state.pendaftaranId`, arahkan langsung ke `/enrollments/${state.pendaftaranId}/pay`.
    - Tampilkan pesan error validasi server (`state.error`) dengan `role="alert"` dan catatan persetujuan Kebijakan & Ketentuan (`/terms`).
    - Sinkronkan state `isSubmitting` ke tombol desktop & mobile (`BarHargaLengket`).
  - `src/components/parent/snap-cashier.tsx`:
    - Tambahkan pelacakan kesiapan skrip `snap.js` (`onLoad` / `onError` + cek `window.snap?.pay` saat mount).
    - Saat `midtransReady` aktif, timer belum kedaluwarsa, dan `snap.js` siap (atau gagal dimuat untuk fallback redirect), otomatis panggil `mulaiPembayaran` sekali (dijaga `useRef`) agar popup Midtrans Snap langsung terbuka.
    - Pertahankan fallback tombol manual (*"Buka Kembali Jendela Kasir"* / *"Lanjutkan Pembayaran via Midtrans"*) jika popup ditutup atau gagal, serta pertahankan tombol simulasi dev saat `!midtransReady`.
  - `src/i18n/messages/id/public.json` & `src/i18n/messages/en/public.json`:
    - Hapus kunci `daftarBackToDetail` yang sudah tidak terpakai; tambah kunci untuk CTA & persetujuan di `SkemaPembayaran` (`enrollAndPay`, `termsConsentPrefix`, `termsConsentLink`, `termsConsentSuffix`).
  - `src/lib/kelas-konten.ts`:
    - Perbarui komentar JSDoc `FASILITAS_KELAS` yang sebelumnya menyebut rute `/classes/[id]/daftar`.

---

## 4. Acceptance Criteria (Given-When-Then)

1. **Pendaftaran langsung ke kasir dari `/classes/[id]` (Langkah 1 → Langkah 2)**
   - **Given** orang tua yang login berada di `/classes/[id]`, memilih profil anak yang valid, dan memilih metode (`Lunas` atau `DP + Cicilan` dengan tenor),
   - **When** tombol **"Daftar & Bayar Sekarang"** (desktop maupun mobile sticky bar) diklik,
   - **Then** `daftarKelas` dipanggil langsung tanpa navigasi ke `/classes/[id]/daftar`, kuota kelas terkunci, dan browser langsung diarahkan ke `/enrollments/[id]/pay`.
2. **Penanganan error server langsung di `/classes/[id]`**
   - **Given** `daftarKelas` mengembalikan error (mis. jadwal bentrok, kuota penuh, atau jenjang tidak sesuai),
   - **When** aksi selesai,
   - **Then** error tampil di dalam `SkemaPembayaran` (`role="alert"`) tanpa pindah halaman.
3. **Popup Midtrans Snap otomatis di `/enrollments/[id]/pay`**
   - **Given** halaman `/enrollments/[id]/pay` dimuat dengan `midtransReady = true` dan tagihan belum kedaluwarsa,
   - **When** skrip `snap.js` selesai dimuat,
   - **Then** `SnapCashier` otomatis memanggil `mulaiPembayaran` satu kali dan membuka popup Midtrans Snap; bila popup ditutup (`onClose`), tombol *"Buka Kembali Jendela Kasir"* tetap tersedia.
4. **Mode Dev (`!midtransReady`) tetap aman**
   - **Given** `midtransReady = false`,
   - **When** `/enrollments/[id]/pay` dimuat,
   - **Then** tidak ada konfirmasi otomatis; tombol *"Simulasikan Lunas (Khusus Dev)"* tetap harus diklik manual.
5. **Pembersihan file terhapus**
   - **Given** `src/app/[locale]/(public)/classes/[id]/daftar/page.tsx` dan `src/components/pendaftaran/daftar-form.tsx` dihapus permanen,
   - **When** `npx tsc --noEmit` dijalankan,
   - **Then** tidak ada import rusak atau error TypeScript.

---

## 5. Out-of-Scope
- Menghapus halaman `/enrollments/[id]` (tetap ada sebagai pusat detail pendaftaran, cicilan berikutnya, WhatsApp reminder, kuitansi, dan tiket kelas).
- Mengubah logika backend `createPendaftaran`, `mulaiPembayaran`, atau webhook Midtrans.
