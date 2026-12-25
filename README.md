# Vidoo

Electron frontend dengan backend Bun dan database MySQL `vidoo`. Backend ini berdiri sendiri dan tidak memakai engine atau database Drado. Konfigurasi OmniRoute awal dapat disalin ke Vidoo, lalu dikelola terpisah.

Sumber SuperDirector disalin apa adanya ke `backend/super-director` untuk dibaca backend saat memilih lensa. Atribusi dan lisensi asli ada di `backend/super-director/LICENSE.md`.

## Menjalankan

1. Jalankan MySQL DBngin di `127.0.0.1:3306`. Buat `.env` dari [.env.example](.env.example) jika user/password MySQL berbeda dari `root` tanpa password.
2. Jalankan `npm run db:migrate` untuk membuat database `vidoo` dan tabelnya. Backend juga menjalankan migrasi saat startup.
3. Jalankan `npm start`. Electron akan mencoba menjalankan backend Bun otomatis. Bun harus terpasang di mesin. Untuk pengembangan backend terpisah, gunakan `npm run backend`.
4. Isi URL dan API key OmniRoute di **Api Key**. Pilih model skrip di **Pick Your Engine**. Gambar memakai plugin ChatGPT image Hermes yang sudah login; video memakai prompt OmniFlash untuk disalin manual.

Data runtime (kunci enkripsi lokal dan gambar PNG hasil) tersimpan di `~/.vidoo`. API key OmniRoute dienkripsi sebelum disimpan di MySQL. Set `VIDOO_DATA_DIR` bila ingin lokasi lain. Jangan menghapus kunci lokal saat API key masih tersimpan, karena key tersebut tidak bisa didekripsi lagi.

## Alur

- Pilih Auto SuperDirector atau maksimal lima lensa. Satu episode selalu 60 detik: tujuh shot `9/9/9/9/8/8/8` detik.
- Sidebar memuat workspace dan recent task dari tabel MySQL `workspaces` dan `tasks`. Tombol tambah, rename, dan hapus langsung menyimpan perubahan ke database.
- Setelah brief dikirim, Bun meminta visual bible dan master karakter lalu menyusun setiap episode melalui OmniRoute. Hasil disimpan di tabel `runs`, `characters`, `episodes`, `shots`, dan `actions`.
- Setiap prompt gambar master, gambar storyboard, dan video manual dapat diperiksa di tabel hasil. Tombol **Allow** pada gambar menjalankan ChatGPT image via Hermes; **Deny** menolak aksi. Tombol **Allow** untuk video membuka **Copy prompt** agar dapat ditempel ke OmniFlash secara manual.
- Prompt video memasukkan master karakter, start frame storyboard, aksi dan dialog per detik, OTS saat relevan, serta aturan kontinuitas posisi dan ekspresi natural. Prompt melarang dead air, dialog bertabrakan, SFX, glitch, musik, subtitle, dan panel storyboard masuk frame.

## Pemeriksaan

`npm run test:director` menguji mapping 60 detik, pilihan lensa, dan aturan prompt. `npm run typecheck` dan `npm run lint` memeriksa kode. Endpoint lokal berjalan di `http://127.0.0.1:4187`.
