# Demo Seeder (data presentasi)

## Objective
Mengisi database dengan satu set data demo yang saling berelasi secara logis, agar portal orang tua, guru, dan admin tidak kosong saat presentasi. Data asli dan master data tidak diubah selain `kuota_terisi` yang dihitung ulang dari pendaftaran aktif.

## Command
```
node --import ./scripts/ts-resolve.mjs scripts/seed-demo.ts
node --import ./scripts/ts-resolve.mjs scripts/seed-demo.ts --clean
```

## Data contract
- Akun 1: `demo+ortu@siedu.id`, role `orang_tua`, email terverifikasi, consent privasi/wali terisi.
- Akun 2: `demo+ortu2@siedu.id`, role `orang_tua`, email terverifikasi, consent privasi/wali terisi.
- Anak:
  - Di akun 1: 2 anak (SD kelas 4, SMP kelas 7), jenjang dan tingkat cocok dengan kelas.
  - Di akun 2: 1 anak utama SMP kelas 7 plus siswa pendamping SMP hingga kelas Bahasa Inggris SMP memenuhi kuota minimum (`kuota_terisi >= kuota_minimum`).
- Pendaftaran:
  - Anak SD (akun 1) ke kelas Matematika, `lunas`, status `terdaftar`, 1 pembayaran `berhasil`. Karena kelas Matematika belum mencapai kuota minimum (`1/6`), kelas ini sengaja tidak diberi sesi, presensi, penilaian, status pembelajaran, maupun rapor.
  - Anak SMP (akun 1) ke kelas Bahasa Inggris, `dp_cicilan` tenor 3, status `terdaftar`, DP dan cicilan 1 `berhasil`, cicilan 2 dan 3 `pending` dengan jatuh tempo di masa depan. Total DP + cicilan = biaya periode.
  - Anak-anak SMP (akun 2) ke kelas Bahasa Inggris, `lunas`, status `terdaftar`, 1 pembayaran `berhasil` per anak hingga kuota minimum terpenuhi.
- Sesi: 4 sesi per kelas yang memenuhi kuota minimum pada tanggal lampau yang cocok dengan hari jadwal, status `selesai`, catatan materi diterbitkan.
- Presensi: tiap sesi punya baris untuk setiap pendaftaran demo di kelas terkait, campuran `hadir`, `izin`, `sakit`.
- Penilaian: 2 per kelas yang memenuhi kuota minimum, sudah diterbitkan, dengan hasil `dinilai` untuk setiap pendaftaran demo di kelas terkait.
- Status pembelajaran: 2 per kelas yang memenuhi kuota minimum, `media_urls` null, kedaluwarsa 90 hari.
- Pesan kontak: 1 pesan dari akun demo, status `baru`.

## Idempotensi dan pembersihan
- Semua baris buatan seeder diberi penanda: email `demo+`, `referensi_gateway` berawalan `DEMO-`, `catatan_materi` / `catatan` / `konten_teks` berawalan `[demo]`.
- Setiap kali dijalankan, data demo lama dihapus lebih dulu lalu dibuat ulang dalam satu transaksi.
- `--clean` hanya menghapus, tidak membuat.
- `kuota_terisi` dihitung ulang dari jumlah pendaftaran yang statusnya bukan `dibatalkan`.

## Acceptance criteria
- Given seeder dijalankan, when query `users where email in ('demo+ortu@siedu.id', 'demo+ortu2@siedu.id')`, then tepat 2 baris.
- Given akun `demo+ortu@siedu.id`, when login, then portal orang tua menampilkan 2 anak dan 2 pendaftaran.
- Given kelas Bahasa Inggris SMP, when guru membuka roster/sesi/nilai, then kuota minimum terpenuhi dan seluruh siswa demo memiliki presensi dan hasil penilaian terisi.
- Given kelas Matematika (1/6, menunggu kuota minimum), when guru atau orang tua membuka halaman kelas/sesi/nilai, then tidak ada sesi pertemuan, presensi, nilai, ataupun rapor yang dibuat oleh seeder.
- Given `--clean`, when dijalankan, then tidak ada baris berpenanda `[demo]` atau `demo+`.
- Given seeder dijalankan dua kali, then jumlah baris demo tidak bertambah (idempoten).

## Out of scope
- Tidak membuat kelas, periode, jadwal, atau akun guru baru.
- Tidak menyentuh pembayaran Midtrans nyata; semua referensi hanya penanda lokal.
- Tidak mengunggah berkas ke Supabase Storage.
