# SPEC: Deskripsi Kelas Dinamis

> **Status:** Approved (Dikonfirmasi Pengguna pada 29 Nov 2026)  
> **Ruang Lingkup:** Skema Database (`Kelas.deskripsi`), Migrasi PostgreSQL/Supabase, Form Buat/Edit Kelas Admin (`KelasForm`), Server Action `saveKelas`, Tab Info Detail Kelas Admin (`/admin/classes/[classId]`), dan Halaman Detail Kelas Publik (`/classes/[id]`).

---

## 1. Objective & User Story

Menambahkan field opsional **Deskripsi Kelas** (maks 1.000 karakter) agar admin dapat menuliskan gambaran singkat mengenai metode, fokus materi, atau karakteristik kelas saat membuat/mengedit kelas. Deskripsi ditampilkan di bagian atas kartu *Detail Pelaksanaan Kelas* pada halaman Detail Kelas Publik (`/classes/[id]`) jika terisi, serta pada tab *Info & Pengajar* di Detail Kelas Admin (`/admin/classes/[classId]`).

---

## 2. Command Verifikasi

```bash
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx prisma contract emit" < /dev/null
powershell.exe -NonInteractive -NoProfile -Command "Set-Location 'D:\projek_react\PJBL\siedu'; npx tsc --noEmit" < /dev/null
```

---

## 3. Data Contracts & Schema Changes

- **Model `Kelas` (`src/prisma/contract.prisma`):**
  - Tambah kolom nullable `deskripsi String? @map("deskripsi")`
  - Tambah check constraint `@@check(expression: "deskripsi IS NULL OR length(deskripsi) <= 1000", name: "kelas_deskripsi_len")`
- **Validasi Server Action (`saveKelas`):**
  - `deskripsi`: `z.string().trim().max(1000, ...).optional().or(z.literal(''))` → simpan `null` jika kosong.

---

## 4. Acceptance Criteria (Given-When-Then)

1. **Input Admin:** Admin dapat mengisi atau mengosongkan *Deskripsi Kelas* (maks 1.000 karakter) di Bagian Identitas & Pengajar pada modal Tambah/Edit Kelas maupun halaman Edit Kelas.
2. **Tampilan Detail Kelas Publik (`/classes/[id]`):**
   - *Given* `kelas.deskripsi` terisi, *When* pengunjung membuka `/classes/[id]`, *Then* blok ringkasan deskripsi kelas tampil di bagian atas body kartu *Detail Pelaksanaan Kelas* tepat di atas *Jadwal Sesi Belajar*.
   - *Given* `kelas.deskripsi` kosong/`null`, *When* pengunjung membuka `/classes/[id]`, *Then* blok deskripsi tidak ditampilkan.
3. **Tampilan Detail Kelas Admin (`/admin/classes/[classId]?tab=info`):** Menampilkan deskripsi kelas di panel informasi kelas bila tersedia (atau keterangan belum diisi).
4. **Kartu Katalog (`/classes`):** Tetap tidak terpengaruh (`mapelDeskripsi` tetap tidak diubah).
