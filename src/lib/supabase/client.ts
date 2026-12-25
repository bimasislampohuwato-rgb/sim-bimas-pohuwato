import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Konfigurasi Supabase belum lengkap: NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY harus diatur.'
  );
}

// Singleton: menggunakan createBrowserClient (@supabase/ssr) agar sesi disimpan di cookies
// sehingga terbaca oleh proxy.ts, Server Components, Server Actions, dan API Routes.
export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
