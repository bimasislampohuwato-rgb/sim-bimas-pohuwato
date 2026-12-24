# SIM Bimas Islam — Kemenag Kab. Pohuwato

Sistem Informasi Manajemen Seksi Bimbingan Masyarakat Islam Kantor Kementerian Agama Kabupaten Pohuwato.

## Modul Utama

- **Kepegawaian** (`/pegawai`): Daftar pegawai, detail, tambah/edit, serta impor data pegawai.
- **PTSP (Pelayanan Terpadu Satu Pintu)** (`/ptsp`):
  - Publik (tanpa login): Pengajuan permohonan (`/ptsp/tambah`) dan pelacakan status tiket (`/ptsp/lacak`, dengan masking PII).
  - Admin (`/admin/ptsp`, `/admin/ptsp/layanan`): Verifikasi, penugasan petugas, notifikasi email/WhatsApp, dan master jenis layanan.
- **Kebimasislaman** (`/admin/kebimasislaman`): Data Masjid/Mushalla, SDM Masjid, dan Arah Kiblat.
- **Profil KUA** (`/kua/profil`) & **Master Data** (`/admin/master`).
- **Manajemen Akun & Peran** (`/admin/users`): Pengelolaan akun pegawai berbasis NIP (`@kemenagpohuwato.go.id`), penetapan `admin_bimas`/`admin_kua`, dan reset kata sandi sementara acak unik.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Styling**: Tailwind CSS 4, Lucide React
- **Auth & Database**: Supabase Auth + PostgreSQL (via `@supabase/ssr`, `@supabase/supabase-js`, dan Prisma)
- **Email**: Nodemailer (SMTP)
- **Testing**: Vitest & Testing Library

## Menjalankan Secara Lokal

1. Salin environment variable:
   ```bash
   cp .env.example .env
   ```
   Lalu lengkapi seluruh nilai Supabase, PostgreSQL, dan SMTP.

2. Instal dependensi:
   ```bash
   npm install
   ```

3. Generate Prisma Client:
   ```bash
   npm run prisma:generate
   ```

4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

Buka [http://localhost:3000](http://localhost:3000).

## Skrip Tersedia

| Skrip | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan server produksi |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run test:run` | Menjalankan seluruh unit test Vitest sekali jalan |
| `npx tsc --noEmit` | Pengecekan tipe TypeScript |

## Catatan Keamanan

- Jangan pernah commit file `.env` atau mengekspos `SUPABASE_SERVICE_ROLE_KEY` ke client component.
- Seluruh *Server Actions* administratif wajib memanggil `requireServerAdmin()` atau `requireServerSuperAdmin()` dari `@/lib/auth/api-auth`.
- Pastikan **Row Level Security (RLS)** di Supabase aktif pada seluruh tabel `public`.
- Pembuatan akun baru dan reset kata sandi menghasilkan kata sandi sementara acak unik (`must_change_password: true`).
