# Deploy Siedu: Prosedur dan Status

Dokumen ini menggantikan ingatan lisan: semua langkah dari skema produksi sampai
monitoring, plus bukti yang sudah dijalankan dan yang masih menunggu akun/rahasia
milik pemilik proyek.

## 0. Ringkasan status

| # | Tahap | Status | Bukti |
|---|-------|--------|-------|
| 1 | Foto status ke Supabase Storage | Selesai dan teruji | `selfcheck-storage-live.ts`: upload, metadata, download, hapus; health `storage:true` |
| 2 | Skema DB produksi + prosedur | Selesai | `prisma/schema/siedu-schema.sql`, uji restore |
| 3 | Env produksi + rotasi | Selesai lokal | `.env.production.local` (mode 600), `scripts/gen-prod-env.mjs` |
| 4 | Build + uji alur inti | Selesai di lokal (production build) | `scripts/verify-production.ts` SEMUA OK |
| 5 | Midtrans production | Menunggu key produksi | `MIDTRANS_ENV=sandbox` |
| 6 | Master data | Selesai | 1 periode, 2 kelas, 1 guru, admin |
| 7 | Monitoring + backup | Selesai | `/api/health`, workflow backup, cron lokal |

## 1. Skema database produksi

Graph migrasi Prisma di repo ini tidak dipakai untuk produksi. Sumber kebenaran
adalah `src/prisma/contract.prisma` dan dump skema yang sudah diuji:

```bash
# Buat ulang dump bila kontrak berubah (butuh psql + .env)
export DIRECT_URL="$(grep -E '^DIRECT_URL=' .env | cut -d= -f2- | tr -d '"')"
pg_dump "$DIRECT_URL" --schema=public --schema-only --no-owner --no-privileges \
  --no-comments -f /tmp/siedu-schema.sql
grep -vE '^CREATE SCHEMA public;$' /tmp/siedu-schema.sql > prisma/schema/siedu-schema.sql
```

Inisialisasi database baru:

```bash
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/schema/siedu-schema.sql
```

Uji restore yang sudah dijalankan (1 Des 2026): dump diterapkan ke schema
`prodcheck` di database yang sama, lalu dihitung ulang. Hasil identik dengan
`public`: 15 tabel, 165 kolom, 66 indeks, 69 CHECK, 13 trigger, RLS aktif di 15
tabel, 0 policy.

Catatan: RLS aktif tanpa policy berarti Data API tidak bisa membaca apa pun.
Jangan menambahkan policy `anon` hanya agar "jalan"; aplikasi memakai koneksi
Postgres langsung lewat Prisma.

## 2. Env produksi dan rotasi kunci

```bash
node scripts/gen-prod-env.mjs --domain https://<domain-anda>
```

Script menulis `.env.production.local` (gitignored) berisi salinan `.env` dengan:

- `AUTH_SECRET` baru (43 karakter base64url, 32 byte acak)
- `CRON_SECRET` baru (64 hex, 32 byte acak)
- `AUTH_URL` = domain produksi
- `AUTH_TRUST_HOST=true`
- `MIDTRANS_ENV` tetap `sandbox` sampai key produksi siap

Rotasi yang masih manual (wajib sebelum go-live):

1. `AUTH_SECRET` baru: semua sesi lama otomatis logout. Sudah disiapkan.
2. `CRON_SECRET` baru: perbarui juga header di scheduler eksternal.
3. Google OAuth: Authorized redirect URI
   `https://<domain>/api/auth/callback/google`, JavaScript origin `https://<domain>`.
4. Midtrans: key server/client produksi + Payment Notification URL
   `https://<domain>/api/webhooks/midtrans`.
5. SMTP: app password baru bila pernah terekspos. Batas Gmail 500 email/hari.
6. Supabase `service_role`: buat key baru bila pernah terekspos; hanya di server.

Env minimal yang harus ada di hosting: `DATABASE_URL`, `DIRECT_URL` (untuk backup),
`AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST`, `CRON_SECRET`, `MIDTRANS_*`,
`SMTP_*`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`,
`NEXT_PUBLIC_SITE_URL`, `REQUIRE_EMAIL_VERIFICATION`, `ALLOW_MANUAL_PAYMENT`.

## 3. Build dan uji alur inti

```bash
npm ci
npm run build
npx next start -p 3100
BASE=http://<host>:3100 node --import ./scripts/ts-resolve.mjs scripts/verify-production.ts
```

Hasil verifikasi terakhir (1 Des 2026, production build, DB asli, Midtrans sandbox):

- `/api/health` 200, DB ok
- provider Google terdaftar, callback berakhiran `/api/auth/callback/google`
- pendaftaran dibuat, status `menunggu_pembayaran`, tagihan pending, kuota +1
- webhook signature salah → 403; signature valid → 200, pembayaran `berhasil`,
  pendaftaran `terdaftar`
- cron token salah → 401; token benar → 200
- login kredensial → sesi `admin` dengan email, dashboard 200
- SMTP `verify()` berhasil
- data uji dibersihkan di akhir

Bug produksi yang ditemukan dan diperbaiki saat pengujian: URL tanpa prefix locale
(`/classes`, `/admin/dashboard`) mengalami loop 307 tak berujung pada build
production karena next-intl me-rewrite ke `/<locale>/...` lalu permintaan hasil
rewrite masuk proxy lagi dan diredirect balik. Perbaikan ada di `src/proxy.ts`:
path yang sudah berprefix locale default disajikan langsung.

Yang belum bisa diuji tanpa akun: menyelesaikan consent Google, membayar lewat UI
Snap sandbox, dan pengiriman email reset sungguhan (transport sudah diverifikasi).

## 4. Deploy

Belum ada hosting terpasang dan repo tidak punya konfigurasi platform. Pilihan
paling singkat:

```bash
# sekali, dari PowerShell, login lewat browser
npx vercel login
npx vercel --prod
```

Lalu isi Environment Variables dari `.env.production.local` di dashboard Vercel
(semua sekaligus, Production dan Preview), dan set domain.

Alternatif VPS: Node 22+, `npm ci && npm run build && npx next start -p 3000`
di belakang Nginx + HTTPS, dikelola pm2/systemd.

Setelah deploy:

```bash
curl -s https://<domain>/api/health
curl -s -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/check-timeout
```

## 5. Midtrans

Keputusan pemilik: **tetap sandbox** untuk versi ini karena pendaftaran akun
produksi Midtrans butuh proses. Konsekuensinya harus disadari:

- Pembayaran tidak memindahkan uang nyata dan tidak bisa dipakai orang tua asli.
- Webhook sandbox tetap bisa diuji ke `https://<domain>/api/webhooks/midtrans`
  dengan key sandbox.
- `ALLOW_MANUAL_PAYMENT` biarkan `false`. Kalau dinyalakan, orang tua bisa
  menandai tagihannya sendiri lunas.
- Saat nanti pindah produksi: set `MIDTRANS_ENV=production` + dua key produksi,
  lalu set Payment Notification URL di dashboard Midtrans.

## 6. Master data

```bash
node --import ./scripts/ts-resolve.mjs scripts/seed-prod.ts
```

Idempoten. Membuat admin (`ADMIN_EMAIL`, default `admin@siedu.id`), guru
(`GURU_EMAIL`), periode `2026/2027 Ganjil`, dua kelas aktif dengan jadwal.
Password acak ditulis ke `~/.siedu/initial-credentials.txt` (mode 600), tidak
pernah dicetak ke terminal. Ganti password setelah login pertama.

Isi yang masih perlu dilengkapi manusia: foto/logo kelas bila ada, nomor WhatsApp
asli, dan akun orang tua nyata.

## 7. Monitoring dan backup

Monitoring:

- `GET /api/health` mengembalikan `ok`, latensi DB, kesiapan storage dan Midtrans,
  uptime, commit. Tanpa data sensitif, `cache-control: no-store`.
- Daftarkan URL itu di uptime monitor gratis (UptimeRobot 5 menit) dengan alert
  email. Status 503 = DB tidak terjangkau.
- Error tracking opsional: Sentry (`@sentry/nextjs`) bila diinginkan; belum
  ditambahkan agar dependensi tetap ramping.

Backup:

- Harian: `.github/workflows/backup-db.yml` (02:00 WIB) memakai `postgres:17-alpine`
  dan `pg_dump` format custom, artifact disimpan 30 hari. Butuh repository secret
  `DIRECT_URL`.
- Lokal (jembatan sebelum Actions aktif): crontab sistem WSL menjalankan
  `scripts/backup-db.sh` tiap 02:00 (`crontab -l`), menyimpan di
  `~/siedu-backups`, retensi 14 hari, log `backup.log`. Sudah diuji dengan
  environment cron minimal (`env -i PATH=/usr/bin:/bin`). Ini hanya berjalan
  saat WSL hidup; untuk produksi pakai workflow GitHub Actions di atas.
- `pg_dump` memakai `--lock-wait-timeout=30s`: kalau ada lock menggantung, cron
  gagal cepat dan tercatat, bukan menahan proses tanpa batas.
- Uji restore: `pg_restore --clean --if-exists -d "$DIRECT_URL" <berkas>.dump`
  ke database uji, bukan ke produksi.

## 8. Perbaikan keamanan (audit 1 Des 2026)

Tiga lead sudah ditutup sebelum sesi ini: payment-result hanya memakai status
gateway, throttle login di `authorize`, dan kepemilikan penilaian memakai
`guruId`. Empat lead sisanya ditutup di sesi ini:

- `getStatusViewers` dan `catatStatusDilihat` memeriksa akses status: penulis,
  guru pemilik kelas, admin, atau orang tua yang terdaftar di kelas itu.
- `processTunggakan` memakai predikat status (`and status = ...`) dan hanya
  melepas kuota bila transisi benar-benar terjadi.
- `getClientIp` memakai header platform (`x-real-ip`, `x-vercel-forwarded-for`)
  dan entri terakhir `x-forwarded-for`, bukan entri pertama yang bisa dipalsukan.
- `AUTH_URL` produksi `https://siedu.my.id`; URL publik memakai
  `NEXT_PUBLIC_SITE_URL`.

Penguatan lain: `konfirmasiManual` butuh `ALLOW_MANUAL_PAYMENT=true`,
`CRON_SECRET` dibandingkan `timingSafeEqual`, `sesi_id` penilaian divalidasi ke
kelas, CSP + HSTS ditambahkan, `/api/health` dibatasi 30/menit per IP, media
status hanya menerima path storage atau token `bg:`, dan `setup-storage.mjs`
menegakkan policy bucket setiap kali dijalankan.

Keempat butir yang tersisa sudah dikerjakan:

- Rate limiter memakai tabel `rate_limit_hits` (statement atomik, berlaku lintas
  instance). Fallback in-memory hanya bila DB gagal; cron menghapus baris
  kedaluwarsa tiap 5 menit.
- Sesi JWT dipendekkan ke 7 hari dan memakai `token_version`. Reset sandi
  menaikkan versi, sehingga sesi lama langsung dicabut (diuji lewat
  `/api/auth/session`).
- Verifikasi email mode soft: email dikirim saat daftar, halaman
  `/verify-email/[token]`, kirim ulang maksimal 3x/jam, banner di area orang tua.
  Set `REQUIRE_EMAIL_VERIFICATION=true` untuk menjadikannya wajib saat login.
- MIME dan ukuran foto diverifikasi di server lewat metadata objek sebelum status
  disimpan; objek yang tidak lolos dihapus dari bucket.

Sisa kecil yang disengaja: verifikasi email default soft, dan validasi
`token_version` di proxy tidak menyentuh DB (pencabutan efektif di halaman,
route, dan server action yang memanggil `auth()`).

## 9. Rollback
- Aplikasi: redeploy commit sebelumnya di hosting.
- DB: restore dump terakhir. Karena dump memuat skema penuh, restore ke database
  kosong, bukan menimpa produksi yang sedang dipakai.
- Kunci: `AUTH_SECRET` lama membatalkan semua sesi; scheduler memakai
  `CRON_SECRET` yang sesuai.

## 10. Yang masih menunggu pemilik proyek

1. Hosting (Vercel) atau VPS, lalu attach domain `https://siedu.my.id`.
   Status DNS saat ini: nameserver di `NS1.IDWEBHOST.ID` / `NS2.IDWEBHOST.ID`,
   tetapi zona belum menjawab (SERVFAIL, tanpa A/CNAME). Di panel idwebhost
   tambahkan record yang diminta Vercel (A `@` dan CNAME `www`), atau ganti
   nameserver ke Vercel bila registrar mengizinkan.
2. Google Cloud OAuth: tambahkan Authorized redirect URI
   `https://siedu.my.id/api/auth/callback/google` dan JavaScript origin
   `https://siedu.my.id`. Publish consent screen agar orang tua di luar daftar
   test user bisa masuk.
3. Repository secret `DIRECT_URL` untuk backup GitHub Actions.
4. Uptime monitor gratis: pantau `https://siedu.my.id/api/health` tiap 5 menit.

Midtrans produksi tidak masuk daftar karena keputusan pemilik tetap sandbox.
