'use server';

import { createClient } from '@/lib/supabase/server';

export interface PtspPermohonanItem {
  id: string;
  nomor_tiket: string;
  nama_pemohon: string;
  nik_pemohon: string;
  no_hp: string;
  email: string | null;
  jenis_layanan: string;
  keterangan_permohonan: string;
  file_lampiran_url: string | null;
  status: string;
  catatan_admin: string | null;
  petugas_ditunjuk: string | null;
  no_hp_petugas: string | null;
  link_surat_tugas: string | null;
  created_at: string;
  updated_at: string;
}

export interface PtspLacakPageData {
  logoUrl: string;
}

function maskNik(nik: string | null | undefined): string {
  const clean = String(nik ?? '').trim();
  if (clean.length <= 6) return clean ? '****' : '';
  return `${clean.slice(0, 4)}${'*'.repeat(Math.max(4, clean.length - 8))}${clean.slice(-4)}`;
}

function maskPhone(phone: string | null | undefined): string {
  const clean = String(phone ?? '').trim();
  if (clean.length <= 6) return clean ? '****' : '';
  return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
}

function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return null;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function getPtspLacakPageData(): Promise<{ data: PtspLacakPageData | null; error: string | null }> {
  const supabase = await createClient();

  try {
    const { data: logoData } = await supabase
      .from('app_settings')
      .select('value_text')
      .eq('key_name', 'logo_bimas_url')
      .single();

    return {
      data: {
        logoUrl: logoData?.value_text || '',
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memuat data halaman lacak PTSP';
    return { data: null, error: message };
  }
}

export async function getPermohonanByTiket(
  nomorTiket: string
): Promise<{ data: PtspPermohonanItem | null; error: string | null }> {
  const normalizedTiket = String(nomorTiket ?? '').trim();
  if (!normalizedTiket || normalizedTiket.length > 64 || !/^[a-zA-Z0-9\-_/.]+$/.test(normalizedTiket)) {
    return {
      data: null,
      error: 'Format nomor tiket tidak valid. Silakan periksa kembali.',
    };
  }

  const supabase = await createClient();

  try {
    const { data, error } = await supabase
      .from('ptsp_permohonan')
      .select(
        'id, nomor_tiket, nama_pemohon, nik_pemohon, no_hp, email, jenis_layanan, keterangan_permohonan, file_lampiran_url, status, catatan_admin, petugas_ditunjuk, no_hp_petugas, link_surat_tugas, created_at, updated_at'
      )
      .eq('nomor_tiket', normalizedTiket.toUpperCase())
      .single();

    if (error || !data) {
      return { data: null, error: 'Nomor tiket permohonan tidak ditemukan. Silakan periksa kembali.' };
    }

    const row = data as PtspPermohonanItem;
    return {
      data: {
        ...row,
        nik_pemohon: maskNik(row.nik_pemohon),
        no_hp: maskPhone(row.no_hp),
        email: maskEmail(row.email),
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mencari nomor tiket';
    return { data: null, error: message };
  }
}
