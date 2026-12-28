export const NIP_EMAIL_DOMAIN = 'kemenagpohuwato.go.id';

export interface RoleFields {
  role?: string | null;
  jabatan_admin?: string | null;
}

export function isSuperAdminProfile(profile: RoleFields | null | undefined): boolean {
  return profile?.role === 'super_admin';
}

export function isAdminBimasProfile(profile: RoleFields | null | undefined): boolean {
  if (!profile) return false;
  return (
    profile.role === 'super_admin' ||
    profile.role === 'admin_bimas' ||
    profile.jabatan_admin === 'admin_bimas'
  );
}

export function isAdminProfile(profile: RoleFields | null | undefined): boolean {
  if (!profile) return false;
  return (
    profile.role === 'super_admin' ||
    profile.role === 'admin_bimas' ||
    profile.role === 'admin_kua' ||
    profile.jabatan_admin === 'admin_bimas' ||
    profile.jabatan_admin === 'admin_kua'
  );
}

export function formatNipEmail(nip: string): string {
  return `${nip.trim()}@${NIP_EMAIL_DOMAIN}`;
}
