import { describe, it, expect } from 'vitest';
import { formatNipEmail, isAdminProfile, isSuperAdminProfile } from '@/lib/auth/roles';
import { buildPtspEmailContent, escapeHtml, sanitizeHttpUrl } from '@/lib/email/ptsp-email';

describe('roles helper', () => {
  it('formatNipEmail memakai domain kemenagpohuwato.go.id', () => {
    expect(formatNipEmail(' 199108212023211018 ')).toBe('199108212023211018@kemenagpohuwato.go.id');
  });

  it('isAdminProfile mengenali super_admin, role admin, dan jabatan_admin', () => {
    expect(isAdminProfile({ role: 'super_admin' })).toBe(true);
    expect(isAdminProfile({ role: 'admin_bimas' })).toBe(true);
    expect(isAdminProfile({ role: 'admin_kua' })).toBe(true);
    expect(isAdminProfile({ role: 'pegawai', jabatan_admin: 'admin_bimas' })).toBe(true);
    expect(isAdminProfile({ role: 'pegawai', jabatan_admin: 'admin_kua' })).toBe(true);
    expect(isAdminProfile({ role: 'pegawai', jabatan_admin: null })).toBe(false);
    expect(isAdminProfile(null)).toBe(false);
  });

  it('isSuperAdminProfile hanya meloloskan super_admin', () => {
    expect(isSuperAdminProfile({ role: 'super_admin' })).toBe(true);
    expect(isSuperAdminProfile({ role: 'pegawai', jabatan_admin: 'admin_bimas' })).toBe(false);
  });
});

describe('ptsp-email security helper', () => {
  it('escapeHtml menetralkan karakter berbahaya', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('sanitizeHttpUrl menolak skema javascript: dan data:', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeHttpUrl('https://kemenagpohuwato.go.id/surat.pdf')).toBe(
      'https://kemenagpohuwato.go.id/surat.pdf'
    );
  });

  it('buildPtspEmailContent meng-escape input user dan menghapus URL berbahaya', () => {
    const { html } = buildPtspEmailContent({
      to: 'pemohon@example.com',
      namaPemohon: '<img src=x onerror=alert(1)>',
      nomorTiket: 'PTSP-001',
      jenisLayanan: 'Ukur Kiblat',
      status: 'selesai',
      catatanAdmin: '<b>Injected</b>',
      linkSuratTugas: 'javascript:alert(1)',
      trackingUrl: 'https://simbimas.kemenagpohuwato.go.id/ptsp/lacak',
    });

    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<b>Injected</b>');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).toContain('https://simbimas.kemenagpohuwato.go.id/ptsp/lacak');
  });
});
