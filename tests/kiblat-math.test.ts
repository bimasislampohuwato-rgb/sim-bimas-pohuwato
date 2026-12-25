import { describe, it, expect } from 'vitest';
import {
  buildKiblatVerifyUrl,
  formatTanggalIndoSafe,
  hitungAzimutKiblatOtomatis,
  hitungPenyimpanganNormalized,
} from '@/lib/kiblat/math';

describe('kiblat math helper', () => {
  it('hitungAzimutKiblatOtomatis akurat untuk koordinat Pohuwato (~291 derajat)', () => {
    const hasil = hitungAzimutKiblatOtomatis(0.4547, 121.9502);
    expect(hasil).not.toBeNull();
    expect(hasil!).toBeGreaterThan(290.5);
    expect(hasil!).toBeLessThan(292.5);
  });

  it('hitungAzimutKiblatOtomatis menolak koordinat tidak valid', () => {
    expect(hitungAzimutKiblatOtomatis(null, 121.95)).toBeNull();
    expect(hitungAzimutKiblatOtomatis(95, 121.95)).toBeNull();
  });

  it('hitungPenyimpanganNormalized menangani wrap-around 0/360 derajat', () => {
    const res = hitungPenyimpanganNormalized(1, 359);
    expect(res.selisih).toBe(2);
    expect(res.status).toBe('Perlu Koreksi');

    const presisi = hitungPenyimpanganNormalized(291.5, 291.2);
    expect(presisi.selisih).toBe(0.3);
    expect(presisi.status).toBe('Sesuai / Presisi');
  });

  it('formatTanggalIndoSafe mengembalikan "-" saat kosong (tanpa tanggal hardcoded)', () => {
    expect(formatTanggalIndoSafe(null)).toBe('-');
    expect(formatTanggalIndoSafe('')).toBe('-');
  });

  it('buildKiblatVerifyUrl menghasilkan URL verifikasi publik yang valid', () => {
    const url = buildKiblatVerifyUrl('KLB-2026-001');
    expect(url).toContain('/verifikasi/kiblat/KLB-2026-001');
  });
});
