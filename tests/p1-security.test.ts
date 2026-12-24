import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockEq, mockSingle, mockSelect, mockFrom } = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockEq = vi.fn(() => ({ single: mockSingle }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  return { mockEq, mockSingle, mockSelect, mockFrom };
});

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    from: mockFrom,
  })),
}));

import { getPermohonanByTiket } from '@/app/ptsp/lacak/_actions/ptsp-lacak';

beforeEach(() => {
  mockFrom.mockClear();
  mockSelect.mockClear();
  mockEq.mockClear();
  mockSingle.mockReset();
});

describe('getPermohonanByTiket (P1)', () => {
  it('menolak wildcard % agar tidak bisa enumerasi tiket', async () => {
    const res = await getPermohonanByTiket('%');
    expect(res.data).toBeNull();
    expect(res.error).toContain('tidak valid');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('memakai exact match uppercase dan melakukan masking PII', async () => {
    mockSingle.mockResolvedValue({
      data: {
        id: '1',
        nomor_tiket: 'PTSP-2026-001',
        nama_pemohon: 'Budi Santoso',
        nik_pemohon: '7504032108910001',
        no_hp: '08114326021',
        email: 'budi@example.com',
        jenis_layanan: 'Ukur Kiblat',
        keterangan_permohonan: 'Mohon pengukuran',
        file_lampiran_url: null,
        status: 'Selesai',
        catatan_admin: null,
        petugas_ditunjuk: 'Asram',
        no_hp_petugas: '081234567890',
        link_surat_tugas: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
      },
      error: null,
    });

    const res = await getPermohonanByTiket('ptsp-2026-001');

    expect(mockEq).toHaveBeenCalledWith('nomor_tiket', 'PTSP-2026-001');
    expect(res.error).toBeNull();
    expect(res.data?.nik_pemohon).toBe('7504********0001');
    expect(res.data?.no_hp).toBe('0811****6021');
    expect(res.data?.email).toBe('b***@example.com');
  });
});
