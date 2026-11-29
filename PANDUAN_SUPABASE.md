# Kafe Kita — Migrasi Database ke Supabase & Integrasi Flutter

Web admin (`C:\xampp\htdocs\cafe_admin`) dan aplikasi mobile Flutter (`C:\src\inventaris_mobile`) sekarang menggunakan database **Supabase** yang sama (`https://qsdfqcmfniqtciyjtdld.supabase.co`), termasuk tabel `menus`, tabel `users` (via RPC `login_admin` & `register_admin`), dan Storage bucket `menu-images`.

## 1. Jalankan SQL Migrasi di Supabase (Wajib, sekali saja)

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan pilih project `qsdfqcmfniqtciyjtdld`.
2. Masuk ke **SQL Editor → New query**.
3. Salin seluruh isi file [`supabase_schema.sql`](supabase_schema.sql), lalu klik **Run**.
4. Script tersebut bersifat idempoten (aman dijalankan ulang) dan akan:
   - mengaktifkan ekstensi `pgcrypto` untuk hashing password bcrypt;
   - membuat/melengkapi tabel `public.users` dan `public.menus` (beserta kolom `gambar`);
   - mengatur Row Level Security (RLS) pada `menus` dan melindungi tabel `users` dari pembacaan langsung;
   - membuat fungsi RPC `register_admin` dan `login_admin` agar web PHP dan Flutter berbagi akun admin yang sama;
   - membuat Storage bucket publik `menu-images` untuk foto menu;
   - mengaktifkan Realtime pada tabel `menus`.

## 2. Menjalankan Web PHP (`cafe_admin`)

1. Jalankan **Apache** dari XAMPP Control Panel (MySQL tidak perlu dinyalakan lagi).
2. Pastikan ekstensi `curl` aktif di PHP (sudah aktif di XAMPP PHP 8.2).
3. Konfigurasi Supabase web berada di [`config/database.php`](config/database.php).
4. Buka `http://localhost/cafe_admin/index.php?page=home` untuk katalog pelanggan, atau `http://localhost/cafe_admin/index.php?page=login` untuk masuk/daftar admin.

## 3. Menjalankan Aplikasi Flutter (`inventaris_mobile`)

1. Konfigurasi Supabase Flutter berada di `C:\src\inventaris_mobile\lib\config\supabase_config.dart`.
2. Jalankan perintah berikut:
   ```powershell
   cd C:\src\inventaris_mobile
   flutter pub get
   flutter run
   ```
3. Login menggunakan akun admin yang sama dengan web `cafe_admin` (atau daftar akun baru dari halaman login).
4. Penambahan, edit detail/foto, perubahan stok, dan penghapusan menu dari web maupun Flutter langsung tersinkron melalui Supabase.
