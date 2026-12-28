import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isAdminProfile, isAdminBimasProfile, isSuperAdminProfile } from '@/lib/auth/roles';

export interface ApiUser {
  id: string;
  email: string | null;
  role: string | null;
  jabatanAdmin: string | null;
  kuaWilayah: string | null;
  isAdmin: boolean;
  isAdminBimas: boolean;
  isSuperAdmin: boolean;
}

function authError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

export async function getApiUser(): Promise<ApiUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, jabatan_admin, kua_wilayah, email')
    .eq('id', user.id)
    .single();

  const isAdmin = isAdminProfile(profile);
  const isAdminBimas = isAdminBimasProfile(profile);
  const isSuperAdmin = isSuperAdminProfile(profile);

  return {
    id: user.id,
    email: user.email ?? profile?.email ?? null,
    role: profile?.role ?? null,
    jabatanAdmin: profile?.jabatan_admin ?? null,
    kuaWilayah: profile?.kua_wilayah ?? null,
    isAdmin,
    isAdminBimas,
    isSuperAdmin,
  };
}

export async function requireApiUser(): Promise<{ user: ApiUser } | { response: NextResponse }> {
  const user = await getApiUser();
  if (!user) {
    return { response: authError('Unauthorized: silakan login terlebih dahulu.', 401) };
  }
  return { user };
}

export async function requireApiAdmin(): Promise<{ user: ApiUser } | { response: NextResponse }> {
  const user = await getApiUser();
  if (!user) {
    return { response: authError('Unauthorized: silakan login terlebih dahulu.', 401) };
  }
  if (!user.isAdmin) {
    return { response: authError('Forbidden: membutuhkan hak akses admin.', 403) };
  }
  return { user };
}

export async function requireServerUser(): Promise<{ user: ApiUser } | { error: string }> {
  const user = await getApiUser();
  if (!user) {
    return { error: 'Unauthorized: silakan login terlebih dahulu.' };
  }
  return { user };
}

export async function requireServerAdmin(): Promise<{ user: ApiUser } | { error: string }> {
  const user = await getApiUser();
  if (!user) {
    return { error: 'Unauthorized: silakan login terlebih dahulu.' };
  }
  if (!user.isAdmin) {
    return { error: 'Forbidden: membutuhkan hak akses admin.' };
  }
  return { user };
}

export async function requireApiAdminBimas(): Promise<{ user: ApiUser } | { response: NextResponse }> {
  const user = await getApiUser();
  if (!user) {
    return { response: authError('Unauthorized: silakan login terlebih dahulu.', 401) };
  }
  if (!user.isAdminBimas) {
    return { response: authError('Forbidden: khusus Admin Bimas Islam / Super Admin.', 403) };
  }
  return { user };
}

export async function requireServerAdminBimas(): Promise<{ user: ApiUser } | { error: string }> {
  const user = await getApiUser();
  if (!user) {
    return { error: 'Unauthorized: silakan login terlebih dahulu.' };
  }
  if (!user.isAdminBimas) {
    return { error: 'Forbidden: menu ini khusus Admin Bimas Islam / Super Admin.' };
  }
  return { user };
}

export async function requireServerSuperAdmin(): Promise<{ user: ApiUser } | { error: string }> {
  const user = await getApiUser();
  if (!user) {
    return { error: 'Unauthorized: silakan login terlebih dahulu.' };
  }
  if (!user.isSuperAdmin) {
    return { error: 'Forbidden: membutuhkan hak akses super admin.' };
  }
  return { user };
}
