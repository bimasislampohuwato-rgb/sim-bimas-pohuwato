# Kebijakan Keamanan — SIM Bimas Islam Kemenag Kab. Pohuwato

## Pelaporan Celah Keamanan

Jika Anda menemukan potensi kerentanan keamanan pada aplikasi ini, **jangan membuat issue publik**. Laporkan secara langsung kepada pengelola/admin TI Seksi Bimas Islam Kantor Kementerian Agama Kabupaten Pohuwato beserta:

- Deskripsi singkat masalah dan dampaknya
- Langkah reproduksi yang jelas
- Rute, file, atau endpoint terkait

## Prinsip Keamanan Wajib

1. **Otorisasi Server-Side**: Seluruh *Server Actions* dan API route sensitif wajib memanggil helper terpusat dari `src/lib/auth/api-auth.ts` (`requireServerAdmin`, `requireServerSuperAdmin`, atau `requireApiAdmin`).
2. **Service Role & Database**: `SUPABASE_SERVICE_ROLE_KEY` dan `prisma` hanya boleh digunakan di sisi server setelah otorisasi terverifikasi.
3. **Row Level Security (RLS)**: Pastikan seluruh tabel pada schema `public` Supabase mengaktifkan RLS dengan policy sesuai peran dan wilayah KUA.
4. **Perlindungan Data Pribadi (UU PDP)**: NIK, NIP, nomor HP, dan email tidak boleh diekspos secara penuh pada rute publik (mis. `/ptsp/lacak` wajib menggunakan masking).
5. **Kredensial & Secret**:
   - Jangan pernah commit file `.env` atau kredensial SMTP/Supabase ke Git.
   - Jangan gunakan password default statis; selalu gunakan password sementara acak unik (`must_change_password: true`).
6. **Sanitasi Output & Input**:
   - Gunakan `escapeHtml()` dan `sanitizeHttpUrl()` (`src/lib/email/ptsp-email.ts`) untuk seluruh konten email HTML.
   - Gunakan allowlist kolom ketat pada endpoint impor massal (`/api/kebimasislaman/import`).
