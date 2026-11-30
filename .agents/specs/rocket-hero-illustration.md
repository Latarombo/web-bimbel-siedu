# Rocket Hero Illustration (Sidebar Orang Tua)

## Objective & User Story

Portal orang tua terasa fungsional dan datar. Sebagai orang tua yang membuka
dashboard setiap hari, saya ingin sidebar punya satu sentuhan ilustrasi hidup
(roket, matahari, awan) supaya ruang kerja terasa ramah tanpa mengganggu
navigasi atau menambah beban halaman.

## Scope

- Satu komponen ilustrasi SVG inline beranimasi CSS murni (tanpa dependency baru).
- Dipasang nanti di `ParentSidebar` (desktop expanded + drawer mobile), disembunyikan
  saat sidebar collapsed (72px).
- Halaman preview `/dev-hero` untuk memeriksa komposisi 16:9 dan varian ukuran
  sidebar.
- Dekoratif: `aria-hidden`, tidak memuat teks, tidak ada watermark.

## Data Contracts

```ts
export function RocketHeroIllustration(props: { className?: string }): JSX.Element;
```

- Tanpa props data/state. Tidak ada fetch, tidak ada client-only API kecuali
  `useId` untuk id gradient unik per instance.

## Komposisi & Lapisan

viewBox `0 0 1600 900`, urutan render:

1. Langit (gradient vertikal) + bintang (bintang hanya tema malam).
2. Glow + matahari (siang) / bulan (malam) di posisi sama.
3. Burung (`rh-birds` + `rh-wing`).
4. Roket (3 segmen `rh-cruise`, api `rh-flame-outer/inner`).
5. Semua awan (termasuk awan atas) — sengaja dirender SETELAH roket: roket lewat di
   belakang awan sehingga tidak ada awan yang hilang tertutup badan roket.
6. Meteor (hanya tema malam).

Semua awan/roket/burung berada pada `<g>` penempatan terpisah, animasi hanya
mentransformasi grup dalam sehingga posisi dasar tidak bertabrakan.

## Animasi (semua infinite, seamless)

| Elemen | Keyframe | Durasi |
| --- | --- | --- |
| Roket lintasan | `rh-cruise` 3 segmen | 66s linear |
| Roket goyang | `rh-float` (tegak lurus arah) | 7.5s ease-in-out |
| Matahari | `rh-sun-pulse` scale + opacity | 6.5s ease-in-out |
| Api | `rh-flicker` scaleX/scaleY | 1.05s / 0.78s |
| Awan | `rh-drift` 0 → -2600px | 52s s.d. 96s (parallax) |
| Burung | `rh-bird-flight` + `rh-bird-bob` | 64s + 3.4s |

Lintasan roket (`rh-cruise`, hidung selalu mengikuti arah terbang):

1. 0%–40%: diagonal naik ke kanan, (-430, 900) → (1805, 174), rotasi -18°.
2. 40%–74%: horizontal kanan ke kiri, (1960, 470) → (-520, 470), rotasi 180°.
3. 74%–100%: diagonal kanan atas ke kiri bawah, (1960, 120) → (-430, 860), rotasi 162.8°.

Semua titik sambung dan wrap diverifikasi berada di luar frame 1600×900, sehingga
tidak ada lompatan yang terlihat dan roket tidak pernah bergerak mundur.

Awan dan burung ditempatkan mulai dari x = 2100 (luar kanan) dan bergeser sampai
seluruh bentuknya keluar kiri, jadi wrap animasi selalu tak terlihat.


`prefers-reduced-motion: reduce` mematikan seluruh animasi (aturan global repo
hanya mengecilkan durasi, jadi komponen menambahkan `animation: none`).

## Acceptance Criteria

1. Given halaman `/dev-hero` dibuka, when viewport 16:9, then ilustrasi tampil
   penuh tanpa scroll horizontal, roket terpotong tepi kiri, matahari kiri atas,
   awan tersebar di tengah-kanan.
2. Given sidebar orang tua dibuka (>= lg), when lebar 260px, then kartu
   ilustrasi tampil rapi di atas footer tema dan hilang saat sidebar collapsed.
3. Given perangkat dengan reduced motion, when halaman dibuka, then tidak ada
   animasi berjalan (semua elemen diam pada posisi awal).
4. Given komponen dirender dua kali (desktop + drawer), when diperiksa,
   then id gradient unik per instance dan tidak ada error hydration.
5. `npx tsc --noEmit` dan `npm run lint` bersih.

## Out of Scope

- Tidak ada interaksi hover/klik, tidak ada teks, tidak ada parallax berbasis
  scroll, tidak menambah animasi di luar daftar di atas.
