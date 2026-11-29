# SPEC: Konsistensi Penulisan Metode DP & Cicilan pada Halaman Detail Kelas dan Checkout

> **Modul ID:** `konsistensi-metode-dp-cicilan`  
> **Aktor:** Tamu / Orang Tua (`public`, `orang_tua`)  
> **Status:** Ready for Implementation  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [SPEC-ux-form-kelas-lunas-dp.md](./SPEC-ux-form-kelas-lunas-dp.md)

---

## 1. Objective & User Story

### Konteks & Masalah
Pada card sebelah kanan halaman detail kelas (`/classes/[id]`, misalnya `/classes/51` via `SkemaPembayaran`) dan halaman ringkasan pendaftaran (`/classes/[id]/daftar` via `DaftarForm`), penulisan skema/metode pembayaran DP dan cicilan belum konsisten serta masih mengandung string statis:
1. Di `src/components/kelas/skema-pembayaran.tsx`:
   - Badge header menulis `"DP & Cicilan"` / `"Bayar Penuh"` (hardcoded ID), tombol metode menulis `tr("text199")` (`"DP + Cicilan"`), sedangkan baris `Metode` memakai `tr("downCount", { count: nCicilan })` (`"DP + 4 cicilan"` tanpa `"x"`).
   - Di halaman `/classes/[id]/daftar` (`src/components/pendaftaran/daftar-form.tsx`), baris `Skema Pembayaran` menulis `` `DP + ${nCicilan}x Cicilan` `` (dengan `"x"` dan `"Cicilan"` kapital) / `"Pelunasan Penuh (1x)"`, sedangkan badge header menulis `"DP & Cicilan"` / `"Bayar Penuh"`.
   - `SkemaPembayaran` menyimpan `globalSkemaState.tenor` tanpa meng-clamp ke `tenorMaksimum` kelas yang sedang dibuka, sehingga nilai `tenor` dan `nCicilan` dapat melebihi batas opsi tenor kelas.
   - Teks `{tenor} bulan ({nCicilan}x cicilan)`, `± {estimasiCicilan} / bln`, dan `/ uang muka (DP)` masih hardcoded Bahasa Indonesia.
2. Di `src/i18n/messages/en/public.json`, kunci `downCount` (`"Down payment + {count} installments"`) belum menangani bentuk singular (`1 installment`).

### User Story
- *Sebagai calon pendaftar (orang tua/tamu)*, saya ingin penulisan metode pembayaran (`DP + 4x cicilan`, `Lunas`, `DP + Cicilan`), batas tenor, dan rincian cicilan pada card kanan halaman `/classes/[id]` dan halaman `/classes/[id]/daftar` selalu konsisten, akurat sesuai `tenorMaksimum` kelas, dan terlokalisasi penuh dalam Bahasa Indonesia & Inggris.

---

## 2. Commands Verifikasi

```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Affected Files

- `src/lib/kelas-konten.ts`
  - Tambah fungsi client-safe `hitungSkemaCicilan({ biayaPeriode, biayaDp, tenorMaksimum, tenorDipilih })` yang mengembalikan `{ cicilanTersedia, tenor, nCicilan, opsiTenor, estimasiCicilan }` dengan clamp `tenor` pada `[2, tenorMaksimum]`.
- `src/i18n/messages/id/public.json` & `src/i18n/messages/en/public.json`
  - `downCount`:
    - `id`: `"DP + {count}x cicilan"`
    - `en`: `"{count, plural, one {Down payment + # installment} other {Down payment + # installments}}"`
  - `tenorSummary`:
    - `id`: `"{tenor} bulan ({count}x cicilan)"`
    - `en`: `"{tenor, plural, one {# month} other {# months}} ({count, plural, one {# installment} other {# installments}})"`
  - `monthlyEstimate`:
    - `id`: `"± {amount} / bln"`
    - `en`: `"± {amount} / mo"`
  - `perDownPayment`:
    - `id`: `"/ uang muka (DP)"`
    - `en`: `"/ down payment"`
- `src/components/kelas/skema-pembayaran.tsx`
  - Gunakan `hitungSkemaCicilan` agar `tenor` ter-clamp ke `[2, tenorMaksimum]` dan tidak mengirim/menampilkan nilai tenor di luar batas kelas.
  - Samakan badge header memakai `tr("text199")` (`"DP + Cicilan"`) dan `tr("text203")` (`"Lunas"`).
  - Gunakan `tr("tenorSummary")`, `tr("downCount")`, `tr("monthlyEstimate")`, dan `tr("perDownPayment")`.
- `src/components/pendaftaran/daftar-form.tsx`
  - Gunakan `hitungSkemaCicilan` dan `useTranslations("public")` agar badge header, baris `Skema Pembayaran` (`DP + {count}x cicilan` / `Lunas`), estimasi bulanan, dan satuan DP konsisten dengan `SkemaPembayaran`.

---

## 4. Acceptance Criteria (Given-When-Then)

1. **Format seragam `DP + {count}x cicilan` dan `Lunas` di card kanan & halaman `/daftar`**
   - **Given** kelas dengan opsi DP dan `tenorMaksimum >= 5`,
   - **When** pengguna memilih tenor `5x` pada `/classes/51` lalu lanjut ke `/classes/51/daftar`,
   - **Then** baris `Metode` pada `/classes/51` dan baris `Skema Pembayaran` pada `/classes/51/daftar` sama-sama menampilkan `"DP + 4x cicilan"` (ID) atau `"Down payment + 4 installments"` (EN); dan saat memilih Lunas keduanya menampilkan `"Lunas"` (ID) atau `"In full"` (EN).
2. **Badge header & tombol metode seragam**
   - **Given** card kanan di `/classes/[id]` dan `/classes/[id]/daftar`,
   - **When** metode DP dipilih,
   - **Then** badge header dan tombol pilihan metode sama-sama menggunakan `"DP + Cicilan"` (ID) / `"Down Payment + Installments"` (EN), bukan `"DP & Cicilan"`.
3. **Clamp batas `tenorMaksimum` antar kelas**
   - **Given** `globalSkemaState.tenor = 5` dari kunjungan kelas sebelumnya dan pengguna membuka kelas dengan `tenorMaksimum = 3`,
   - **When** `SkemaPembayaran` dirender dan form disubmit,
   - **Then** `tenor` ter-clamp ke `3`, `Metode` menampilkan `"DP + 2x cicilan"`, dan URL checkout mengirim `tenor=3`.
4. **Dukungan i18n & pluralisasi Bahasa Inggris penuh**
   - **Given** pengguna membuka `/en/classes/[id]` dengan `tenor = 2` (`nCicilan = 1`),
   - **When** card kanan dirender,
   - **Then** `Metode` menampilkan `"Down payment + 1 installment"`, label tenor menampilkan `"2 months (1 installment)"`, estimasi menampilkan `"± Rp... / mo"`, dan satuan DP menampilkan `"/ down payment"`.

---

## 5. Out-of-Scope
- Mengubah perhitungan tagihan backend di `src/lib/services/pembayaran.ts` atau `src/lib/services/pendaftaran.ts`.
- Mengubah skema database atau form admin (`KelasForm`).
