import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { ok: false, status: 'misconfigured', error: 'Supabase env belum lengkap.' },
      { status: 500 }
    );
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await supabase.from('app_settings').select('key_name').limit(1);
    if (error) {
      return NextResponse.json(
        { ok: false, status: 'error', timestamp: new Date().toISOString() },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, status: 'error', timestamp: new Date().toISOString() },
      { status: 503 }
    );
  }
}
