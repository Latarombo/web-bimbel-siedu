# SPEC: Pembatalan Pendaftaran & Pembayaran oleh Admin + Penyatuan Status `dibatalkan`

> **Status:** Approved (Dikonfirmasi oleh Pengguna pada 29 Nov 2026)  
> **Ruang Lingkup:** Skema Database (`StatusPendaftaran`), Migrasi PostgreSQL/Supabase, Service Cron/Pembayaran, Server Actions Admin, dan UI Portal Admin (`/admin/enrollments`, `/admin/enrollments/[id]`, `/admin/payments`) serta sinkronisasi label status di seluruh portal.

---

## 1. Objective & User Story

Memberikan kemampuan kepada Admin untuk membatalkan pendaftaran siswa yang masih aktif beserta tagihan/pembayarannya, sekaligus menyederhanakan status pembatalan pendaftaran (`StatusPendaftaran`) menjadi satu status tunggal `dibatalkan` agar konsisten dan mudah dipahami di seluruh sistem, dengan penyebab serta alasan pembatalan tercatat lengkap di `AuditPerubahan`.

### User Stories
1. **Sebagai Admin (Daftar & Rincian Pendaftaran):** Saya dapat membatalkan pendaftaran siswa yang masih berstatus `menunggu_pembayaran`, `terdaftar`, atau `tertunggak` dengan menyertakan alasan wajib; sistem otomatis mengubah status pendaftaran ke `dibatalkan`, membatalkan tagihan `pending` terkait menjadi `gagal`, melepas kuota kelas (`kuota_terisi - 1`), dan mencatatnya di log audit.
2. **Sebagai Admin (Daftar Pembayaran & Rincian Pendaftaran):** Saya dapat membatalkan tagihan berstatus `pending` menjadi `gagal`, maupun melakukan *void* pembayaran berstatus `berhasil` (misalnya akibat kesalahan konfirmasi manual) kembali menjadi `gagal` dengan evaluasi ulang status pendaftaran terkait dan pencatatan log audit.
3. **Sebagai Admin / Orang Tua / Guru:** Seluruh status pembatalan pendaftaran menggunakan satu nilai enum seragam `dibatalkan`, dengan riwayat alasan tersimpan di `AuditPerubahan`.

---

## 2. Command Verifikasi

```bash
# 1. Emit kontrak Prisma Next setelah ubah contract.prisma
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma contract emit" < /dev/null

# 2. Verifikasi TypeScript bersih tanpa error
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Schema Changes

### A. Skema Prisma (`src/prisma/contract.prisma`)
- Sederhanakan enum `StatusPendaftaran`:
  ```prisma
  enum StatusPendaftaran {
    menunggu_pembayaran
    terdaftar
    tertunggak
    dibatalkan
  }
  ```
- Perbarui partial unique index pada model `Pendaftaran`:
  ```prisma
  @@index([anakId, kelasId, periodeId], unique: true, where: "(status NOT IN ('dibatalkan'))", name: "pendaftaran_aktif_unique")
  ```
- Jalankan `npx prisma contract emit` untuk memperbarui `src/prisma/contract.json` dan `src/prisma/contract.d.ts`.
- Terapkan migrasi DDL + data transform di PostgreSQL (Supabase):
  1. Konversi data lama (`dibatalkan_timeout`, `dibatalkan_tunggakan`, `dibatalkan_orang_tua`, `dibatalkan_kelas`) menjadi `'dibatalkan'`.
  2. Perbarui CHECK constraint `status` pada `public.pendaftaran` dan recreate partial unique index `pendaftaran_aktif_unique`.

### B. Kontrak Server Actions (`src/app/actions/admin.ts`)
1. `batalkanPendaftaranAdmin(pendaftaranId: number, alasan: string): Promise<{ ok?: boolean; error?: string }>`
   - Guard admin (`guardAdmin()`).
   - Validasi `alasan` wajib diisi (trim, min 3 karakter, max 500 karakter).
   - Transaksi dengan row-level lock (`SELECT ... FOR UPDATE` pada `pendaftaran` dan `kelas`):
     - Tolak jika pendaftaran tidak ditemukan atau `status === 'dibatalkan'`.
     - Update `pendaftaran.status = 'dibatalkan'`, `updated_at = now()`.
     - Update semua `pembayaran` milik `pendaftaranId` yang berstatus `'pending'` menjadi `'gagal'`, `updated_at = now()`.
     - Lepas kuota kelas: `kelas.kuota_terisi = GREATEST(kuota_terisi - 1, 0)`.
     - Catat `AuditPerubahan` (`entitas: 'pendaftaran'`, `entitasId: pendaftaranId`, `aksi: 'batalkan_pendaftaran_admin'`, `sebelum`, `sesudah`, `alasan`, `aktorId`).
2. `batalkanPembayaranAdmin(pembayaranId: number, alasan: string): Promise<{ ok?: boolean; error?: string }>`
   - Guard admin (`guardAdmin()`).
   - Validasi `alasan` wajib diisi (trim, min 3 karakter, max 500 karakter).
   - Transaksi dengan row-level lock (`SELECT ... FOR UPDATE` pada `pembayaran` dan `pendaftaran`):
     - Tolak jika pembayaran tidak ditemukan atau sudah berstatus `'gagal'`.
     - Jika sebelumnya `'pending'`: ubah `pembayaran.status = 'gagal'`, `updated_at = now()`.
     - Jika sebelumnya `'berhasil'` (*void*): ubah `pembayaran.status = 'gagal'`, `dibayar_pada = null`, `updated_at = now()`. Lalu evaluasi ulang `pendaftaran.status` (jika pendaftaran tidak `'dibatalkan'`):
       - Hitung sisa pembayaran `'berhasil'` untuk pendaftaran tersebut.
       - Jika masih ada pembayaran `'berhasil'` (mis. DP lunas, cicilan yang di-void): cek apakah ada pembayaran `'pending'` yang `jatuh_tempo < current_date` -> jika ada set `'tertunggak'`, selain itu `'terdaftar'`.
       - Jika tidak ada pembayaran `'berhasil'` sama sekali -> kembalikan ke `'menunggu_pembayaran'`.
     - Catat `AuditPerubahan` (`entitas: 'pembayaran'`, `entitasId: pembayaranId`, `aksi: previousStatus === 'berhasil' ? 'void_pembayaran_admin' : 'batalkan_pembayaran_admin'`, `sebelum`, `sesudah`, `alasan`, `aktorId`).

### C. Keamanan Konfirmasi Pembayaran Manual
- Perbarui `konfirmasiPembayaranManualAdmin` agar menolak konfirmasi pembayaran untuk pendaftaran yang sudah berstatus `'dibatalkan'`.

---

## 4. Vertical Slices & Task Breakdown

### Slice 1: Penyatuan Status `dibatalkan` (Schema, Migrasi DB, Cron, Format, i18n, Docs)
- `src/prisma/contract.prisma` + `npx prisma contract emit` + migrasi Supabase.
- `src/lib/services/pendaftaran.ts` (`processTimeouts` -> `status = 'dibatalkan'`) & `src/lib/services/pembayaran.ts` (`processTunggakan` -> `status = 'dibatalkan'`).
- `src/app/api/cron/check-timeout/route.ts` (update komentar/response keys jika perlu tanpa merusak kontrak cron, atau pertahankan key count dengan penjelasan).
- `src/components/common/status-badge.tsx`, `src/lib/format/label.ts`, `src/i18n/messages/{id,en}/{admin,shared,teacher}.json`.
- `src/app/[locale]/(parent)/enrollments/[id]/page.tsx`, `src/app/[locale]/admin/enrollments/flagged/page.tsx`, `src/app/[locale]/admin/enrollments/page.tsx`, `src/components/admin/views/enrollments-view.tsx`.
- `.agents/docs/ATURAN_SISTEM.md` (sinkronisasi BR#2, BR#7, BR#10, BR#11, BR#29, BR#31 dan diagram mesin status).

### Slice 2: Pembatalan Pendaftaran oleh Admin (Action + UI)
- `batalkanPendaftaranAdmin` di `src/app/actions/admin.ts` + revalidate seluruh rute admin, guru, orang tua terkait.
- Modal konfirmasi pembatalan pendaftaran dengan input alasan wajib di:
  - `src/components/admin/views/enrollments-view.tsx` (tombol aksi per baris aktif)
  - `src/components/admin/cancel-enrollment-dialog.tsx` (dipakai di `src/app/[locale]/admin/enrollments/[id]/page.tsx` dan/atau shared di view)

### Slice 3: Pembatalan / Void Pembayaran oleh Admin (Action + UI)
- `batalkanPembayaranAdmin` di `src/app/actions/admin.ts` + guard pada `konfirmasiPembayaranManualAdmin`.
- Modal konfirmasi pembatalan / void pembayaran dengan input alasan wajib di:
  - `src/components/admin/views/payments-view.tsx` (aksi batal/void pada status `pending` & `berhasil`)
  - `src/components/admin/cancel-payment-dialog.tsx` (dipakai pada tabel termin di `src/app/[locale]/admin/enrollments/[id]/page.tsx`)

---

## 5. Acceptance Criteria (Given-When-Then)

1. **AC-1 (Penyatuan Status):** Given pendaftaran dibatalkan melalui cron timeout, cron tunggakan, atau admin, When status disimpan di database, Then nilainya adalah `'dibatalkan'`, UI menampilkan badge "Dibatalkan" / "Cancelled", dan siswa diperbolehkan mendaftar ulang ke kelas & periode yang sama (BR#29).
2. **AC-2 (Batalkan Pendaftaran Admin):** Given pendaftaran berstatus `menunggu_pembayaran`, `terdaftar`, atau `tertunggak`, When admin membatalkan pendaftaran beserta alasan yang valid, Then status pendaftaran menjadi `'dibatalkan'`, seluruh tagihan `'pending'` terkait berubah menjadi `'gagal'`, `kelas.kuota_terisi` berkurang 1 (minimal 0), dan entri `AuditPerubahan` tercatat.
3. **AC-3 (Batalkan Tagihan Pending):** Given tagihan berstatus `'pending'`, When admin membatalkan tagihan dengan alasan wajib di `/admin/payments` atau `/admin/enrollments/[id]`, Then status tagihan berubah menjadi `'gagal'` dan entri `AuditPerubahan` tercatat.
4. **AC-4 (Void Pembayaran Berhasil):** Given tagihan berstatus `'berhasil'`, When admin melakukan *void* pembayaran dengan alasan wajib, Then status tagihan berubah menjadi `'gagal'`, `dibayar_pada` dikosongkan, total nominal masuk berkurang, status pendaftaran dievaluasi ulang (`'menunggu_pembayaran'` jika tidak ada pembayaran berhasil lain, atau `'terdaftar'`/`'tertunggak'` jika masih ada pembayaran berhasil lain seperti DP), dan entri `AuditPerubahan` tercatat.
5. **AC-5 (Validasi & Guard):** Given alasan kosong (< 3 karakter) atau user non-admin atau pendaftaran sudah `'dibatalkan'` / pembayaran sudah `'gagal'`, When action dipanggil, Then sistem menolak perubahan data dan mengembalikan pesan error yang jelas.

## Out-of-Scope
- Integrasi API refund/cancel ke Midtrans secara otomatis (penarikan/pengembalian dana finansial tetap dikelola manual oleh lembaga di luar sistem sesuai BR#19).
- Pembatalan mandiri oleh orang tua dari portal orang tua.
