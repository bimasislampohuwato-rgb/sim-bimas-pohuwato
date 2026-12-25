import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isAdminProfile } from '@/lib/auth/roles';

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAuthPage = pathname === '/login';
  const isHomePage = pathname === '/';
  const isHealthRoute = pathname === '/api/health';
  const isApiRoute = pathname.startsWith('/api/');
  const isPublicPtspRoute = pathname === '/ptsp/tambah' || pathname === '/ptsp/lacak';
  const isAdminRoute = pathname.startsWith('/admin');

  // Allow public health check endpoint for uptime monitoring
  if (isHealthRoute) {
    return response;
  }

  // Return 401 JSON for unauthenticated API requests instead of HTML redirect
  if (!user && isApiRoute) {
    return NextResponse.json(
      {
        success: false,
        error: 'Unauthorized: silakan login terlebih dahulu.',
        message: 'Unauthorized: silakan login terlebih dahulu.',
      },
      { status: 401 }
    );
  }

  // Redirect unauthenticated users to login (allow landing page, login & public PTSP routes)
  if (!user && !isAuthPage && !isPublicPtspRoute && !isHomePage) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  // Redirect authenticated users away from login
  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    if (user.user_metadata?.must_change_password === true) {
      url.pathname = '/akun';
      url.searchParams.set('wajib_ganti_sandi', '1');
    } else {
      url.pathname = '/pegawai';
    }
    return NextResponse.redirect(url);
  }

  // Force users with temporary passwords to change their password before accessing app pages
  if (
    user &&
    user.user_metadata?.must_change_password === true &&
    !isApiRoute &&
    pathname !== '/akun'
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/akun';
    url.searchParams.set('wajib_ganti_sandi', '1');
    return NextResponse.redirect(url);
  }

  // Admin route protection: check role & jabatan_admin from profiles table
  if (user && isAdminRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, jabatan_admin')
      .eq('id', user.id)
      .single();

    if (!isAdminProfile(profile)) {
      const url = request.nextUrl.clone();
      url.pathname = '/pegawai';
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};