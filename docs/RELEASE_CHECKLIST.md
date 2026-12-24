# Checklist Rilis Bertahap & Pemeliharaan

Dokumen ini menjadi panduan standar sebelum merilis perubahan dari `dev` → `staging` → `production`.

## 1. Sebelum Merge / Rilis

- [ ] Pesan commit mengikuti *Conventional Commits* (`feat:`, `fix:`, `security:`, `refactor:`, `docs:`, `test:`).
- [ ] `npx tsc --noEmit` lulus tanpa error.
- [ ] `npm run test:run` lulus seluruhnya.
- [ ] Tidak ada file `.env` atau secret baru yang ikut ter-commit.
- [ ] Seluruh *Server Actions* / API baru sudah memvalidasi autentikasi, role, dan input.
- [ ] Jika ada perubahan skema database: migrasi & policy **RLS Supabase** sudah diuji di environment staging.

## 2. Rilis Bertahap (Staging → Production)

1. Deploy ke environment **staging/preview**.
2. Smoke test alur utama:
   - Login dengan NIP (`@kemenagpohuwato.go.id`) dan *Dual Role Switcher*.
   - Pengajuan PTSP publik (`/ptsp/tambah`) & pelacakan tiket (`/ptsp/lacak`, pastikan PII ter-masking).
   - Verifikasi PTSP admin (`/admin/ptsp`) & notifikasi email/WA.
   - Modul Kepegawaian (`/pegawai`) & Kebimasislaman (`/admin/kebimasislaman`).
   - Akses `/admin/users` (pastikan non-super-admin ditolak untuk aksi mutasi akun).
3. Promosikan ke **production** setelah smoke test lulus.

## 3. Rencana Rollback & Pemulihan

- Simpan tag versi rilis (`git tag vX.Y.Z`) untuk memudahkan rollback.
- Jika terjadi regresi kritis di production, lakukan rollback deployment ke versi stabil sebelumnya terlebih dahulu, lalu investigasi melalui log server/Supabase.
- Lakukan verifikasi backup database Supabase dan uji *restore* secara berkala.

## 4. Prioritas Refaktor Jangka Menengah

- Satukan layer akses data (pilih **Supabase JS** atau **Prisma** sebagai standar tunggal).
- Pecah file monolitik (`ArahKiblatTab.tsx`, `useMasterData.ts`, `AdminPtspClient.tsx`, `KebimasislamanClient.tsx`).
- Tambahkan pagination server-side untuk daftar pegawai & masjid/mushalla.
- Migrasikan `<img>` ke `next/image` dan ganti/perketat dependensi `xlsx@0.18.5`.
- Tambahkan error tracking (mis. Sentry) dan audit log untuk aksi sensitif.
