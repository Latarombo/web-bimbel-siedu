# Spec: Foto Status Pembelajaran Pindah ke Supabase Storage

## 1. Objective & User Story
Sebagai guru, saya ingin mengunggah foto kegiatan tanpa mengirim base64 lewat server action,
sehingga tidak kena batas body 1 MB dan database tidak membengkak. Foto disimpan di Supabase
Storage (bucket privat), database hanya menyimpan path objek.

## 2. Verification Commands
```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
node --import ./scripts/ts-resolve.mjs scripts/selfcheck-status-media.ts
node scripts/setup-storage.mjs   # sekali, setelah SUPABASE_* diisi
```

## 3. Data Contracts
- `status_pembelajaran.media_urls` (jsonb) tetap array string, isinya berubah dari data URL
  menjadi salah satu dari:
  - path objek: `status/<guruId>/<yyyy-mm>/<uuid>.<jpg|jpeg|png|webp>`
  - token tema teks: `bg:...` (tidak berubah, ini bukan foto)
  - URL eksternal `http(s)://` hanya untuk data lama; tidak lagi dibuat oleh UI
- Bucket: `status-media`, **privat**. Tidak ada policy storage karena akses hanya lewat
  service role di server (signed upload) dan signed URL berumur pendek untuk render.
- Env baru: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `SUPABASE_STORAGE_BUCKET`
  (default `status-media`).

## 4. Alur
1. Guru memilih file. Klien mengompres ke JPEG (sisi maks 1200 px, q0.8).
2. Klien `POST /api/status-media/sign` (wajib sesi guru, rate limit 40 / 10 menit).
   Server membuat path milik guru tersebut dan meminta signed upload URL ke Supabase.
3. Klien `PUT` blob ke signed URL. Tidak ada byte gambar yang melewati server aplikasi.
4. Form submit hanya berisi path.
5. Saat render (halaman guru dan orang tua), server menukar path menjadi signed URL
   (batch, TTL 6 jam). `bg:` dan URL eksternal dilewatkan apa adanya.
6. Retensi: saat status diarsipkan atau dihapus dan melewati 90 hari, objek storage dihapus
   sebelum `media_urls` dikosongkan.

## 5. Acceptance Criteria (Given-When-Then)
- **AC1: Upload Tidak Lewat Server Action**
  - Given guru memilih 5 foto.
  - When form disimpan.
  - Then payload server action hanya berisi path, dan tidak ada `data:image/` di database.
- **AC2: Foto Tampil di Guru dan Orang Tua**
  - Given status berisi path storage.
  - When halaman `/teacher/status` dan `/home` dibuka.
  - Then gambar tampil dari signed URL, bukan path mentah.
- **AC3: Tanpa Kunci Storage, Fitur Turun Anggun**
  - Given `SUPABASE_SERVICE_ROLE_KEY` kosong.
  - When guru membuka form status.
  - Then tombol kamera/galeri nonaktif dengan keterangan, dan endpoint sign membalas 503.
- **AC4: Tidak Bisa Menyisipkan Path Orang Lain**
  - Given guru id 7 mengirim `status/9/...`.
  - When action menyimpan status.
  - Then path ditolak.
- **AC5: Objek Ikut Terhapus Saat Retensi**
  - Given status berstatus arsip/hapus yang lebih tua dari 90 hari.
  - When `bersihkanRetensiStatus` dijalankan.
  - Then objek di storage dihapus dan `media_urls` menjadi null.

## 6. Catatan Operasional
- `scripts/` ada di `.gitignore`; file baru di sana (setup & selfcheck) perlu `git add -f`
  kalau ingin ikut ter-commit.
- Bucket harus privat. Kalau dibuat manual di dashboard, set juga batas 5 MB dan MIME
  `image/jpeg, image/png, image/webp`.
- Signed URL render berlaku 6 jam; halaman sudah dynamic sehingga selalu diperbarui.
- Objek dari unggahan yang ditinggalkan (diunggah lalu form ditutup) tidak punya pemilik
  di database. Kalau nanti jadi masalah, tambahkan cron pembersih berbasis daftar objek.

## 7. Out-of-Scope
- Migrasi data lama (DB kosong).
- Thumbnail/transformasi gambar di sisi storage.
- Antivirus/pemindaian isi file.
