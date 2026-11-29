# SPEC: Konsistensi & Dinamisasi Penulisan Sisa Kursi Katalog Publik

> **Modul ID:** `katalog-penulisan-sisa-kursi`  
> **Aktor:** Tamu / Orang Tua (`public`, `orang_tua`)  
> **Status:** Ready for Implementation  
> **Rujukan Aturan:** [AGENTS.md](../../AGENTS.md), [CONSTRAINTS.md](../../CONSTRAINTS.md), [SPEC-konsistensi-dan-penulisan-kuota.md](./SPEC-konsistensi-dan-penulisan-kuota.md)

---

## 1. Objective & User Story

### Konteks & Masalah
Pada halaman katalog kelas (`/classes`) dan halaman detail kelas (`/classes/[id]`), penulisan sisa kursi masih memiliki beberapa inkonsistensi dan teks statis (*hardcoded*):
1. `src/components/kelas/kelas-card.tsx` (`daftarFitur`) menulis `"Kuota kelas sudah penuh"` secara statis (Bahasa Indonesia saja, tanpa format `0 dari total`) saat `sisa <= 0`, dan menempelkan akhiran statis `" (hampir penuh)"` di belakang `tr("cardAvailableSeats")` dengan ambang `sisa <= 5 && k.kuota.maksimum > 5`, sementara header kartu (`KelasCardView`) memakai ambang `terisi / maksimum >= 0.85` untuk menampilkan `tr("text189")` (`"Hampir penuh"` / `"Almost full"`).
2. `src/components/kelas/kelas-card.tsx` juga masih menyimpan teks statis `"Pembayaran lunas satu kali"` dan `"Jenjang {k.jenjang}"` tanpa dukungan locale `en`.
3. `src/i18n/messages/en/public.json` kunci `cardAvailableSeats` belum mendukung bentuk pluralisasi `1 seat` vs `N seats`.
4. `src/app/[locale]/(public)/classes/[id]/page.tsx` memakai ternary `locale === "en"` statis untuk teks sisa kursi (`"Available ... empty seats"` / `"Tersedia ... kursi kosong"`) serta `"dari"` yang statis pada ringkasan `"{terisi} dari {maksimum} siswa"`, dan belum memakai helper rasio kuota yang sama (`>= 85%` aman terhadap `maksimum <= 0`).

### User Story
- *Sebagai calon pendaftar (orang tua/tamu)*, saya ingin informasi sisa kursi di kartu katalog dan halaman detail kelas tampil dinamis sesuai bahasa aktif (`id`/`en`), selalu menggunakan format konsisten `Sisa {available} dari {total} kursi`, dan memiliki indikator status "Hampir penuh" dengan ambang tunggal yang seragam.

---

## 2. Commands Verifikasi

```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Affected Files

- `src/lib/kelas.ts`
  - Tambah helper `hitungStatusKuota(kuota: { terisi: number; maksimum: number })` yang mengembalikan `{ terisi, maksimum, sisa, rasio, pct, penuh, hampirPenuh }` dengan aturan tunggal `hampirPenuh = !penuh && rasio >= 0.85` dan guard `maksimum > 0`.
- `src/i18n/messages/id/public.json` & `src/i18n/messages/en/public.json`
  - `cardAvailableSeats`:
    - `id`: `"Sisa {available} dari {total} kursi"`
    - `en`: `"{total, plural, one {{available} of # seat remaining} other {{available} of # seats remaining}}"`
  - `cardLevel`:
    - `id`: `"Jenjang {level}"`
    - `en`: `"{level} Level"`
  - `cardFullPayment`:
    - `id`: `"Pembayaran lunas satu kali"`
    - `en`: `"One-time full payment"`
  - `detailQuotaStudents`:
    - `id`: `"<filledTag>{filled}</filledTag> dari <totalTag>{total}</totalTag> siswa"`
    - `en`: `"{total, plural, one {<filledTag>{filled}</filledTag> of <totalTag>#</totalTag> student} other {<filledTag>{filled}</filledTag> of <totalTag>#</totalTag> students}}"`
  - `detailSeatsRemaining`:
    - `id`: `"Sisa {available} dari {total} kursi untuk semester ini."`
    - `en`: `"{total, plural, one {{available} of # seat remaining for this semester.} other {{available} of # seats remaining for this semester.}}"`
  - `detailSeatsFull`:
    - `id`: `"Sisa 0 dari {total} kursi — kuota penuh."`
    - `en`: `"{total, plural, one {0 of # seat remaining — class is full.} other {0 of # seats remaining — class is full.}}"`
- `src/components/kelas/kelas-card.tsx`
  - Gunakan `hitungStatusKuota(k.kuota)` di `daftarFitur` dan `KelasCardView`.
  - Selalu tampilkan `tr("cardAvailableSeats", { available: sisa, total: maksimum })` pada baris kuota tanpa akhiran `" (hampir penuh)"` dan tanpa mengganti dengan `"Kuota kelas sudah penuh"`.
  - Gunakan `tr("cardLevel", { level: k.jenjang })` dan `tr("cardFullPayment")`.
- `src/app/[locale]/(public)/classes/[id]/page.tsx`
  - Gunakan `hitungStatusKuota(kc.kuota)` dan kunci i18n `detailQuotaStudents`, `detailSeatsRemaining`, `detailSeatsFull`.

---

## 4. Acceptance Criteria (Given-When-Then)

1. **Format baris kursi kartu katalog konsisten di semua kondisi kuota**
   - **Given** sebuah kartu kelas di `/classes` dengan kapasitas `maksimum = 20` dan `terisi = 20` (`sisa = 0`),
   - **When** kartu dirender pada locale `id` maupun `en`,
   - **Then** baris fitur kuota tetap menampilkan `"Sisa 0 dari 20 kursi"` (`"0 of 20 seats remaining"`), sementara label header menampilkan `"Penuh"` (`"Full"`) dan CTA menampilkan `"Kuota Penuh"` (`"Fully Booked"`).
2. **Aturan tunggal "Hampir penuh" (`>= 85%`) tanpa duplikasi di baris fitur**
   - **Given** sebuah kartu kelas dengan `terisi / maksimum >= 0.85` dan `sisa > 0`,
   - **When** kartu dirender,
   - **Then** hanya header kartu yang menampilkan `"Hampir penuh"` (`"Almost full"`), dan baris fitur kuota tetap bersih menampilkan `"Sisa {available} dari {total} kursi"` tanpa akhiran `" (hampir penuh)"`.
   - **Given** kelas dengan `terisi = 15, maksimum = 20` (`75%`, `sisa = 5`),
   - **When** kartu dirender,
   - **Then** baik header maupun baris fitur tidak menandai kelas sebagai hampir penuh.
3. **Dukungan i18n & pluralisasi penuh pada kartu dan detail kelas**
   - **Given** pengguna membuka `/en/classes` atau `/en/classes/[id]`,
   - **When** halaman dirender,
   - **Then** label jenjang, skema lunas, jumlah siswa terisi, dan sisa kursi (termasuk kasus `1 seat` vs `N seats`) seluruhnya terlokalisasi dalam Bahasa Inggris tanpa kata Bahasa Indonesia tersisa.
4. **Aman terhadap `kuota.maksimum <= 0`**
   - **Given** data kelas dengan `maksimum = 0`,
   - **When** `hitungStatusKuota` dipanggil,
   - **Then** `pct = 0`, `penuh = true`, `hampirPenuh = false`, dan tidak menghasilkan `NaN`/`Infinity`.

---

## 5. Out-of-Scope
- Mengubah format `{terisi}/{maksimum}` pada portal Admin atau Guru (sudah tercakup di `SPEC-konsistensi-dan-penulisan-kuota.md`).
- Mengubah komponen `SkemaPembayaran` di luar cakupan teks sisa kursi.
