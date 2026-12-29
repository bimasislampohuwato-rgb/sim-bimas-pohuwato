'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
} from '@/lib/layanan-simas/types';

export interface PejabatUtamaRecord {
  id: string;
  kode_jabatan: string;
  kategori: string;
  nama_jabatan: string;
  nama_pegawai: string;
  nip_pegawai: string;
  urutan: number;
}

export async function getDaftarPejabatList(): Promise<{
  data: PejabatUtamaRecord[];
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: [], error: auth.error };

  try {
    const { data, error } = await supabaseAdmin
      .from('pejabat_utama')
      .select('id, kode_jabatan, kategori, nama_jabatan, nama_pegawai, nip_pegawai, urutan')
      .order('urutan', { ascending: true })
      .order('nama_jabatan', { ascending: true });

    if (error) return { data: [], error: error.message };
    return {
      data: (data || []).map((r: any) => ({
        id: String(r.id),
        kode_jabatan: String(r.kode_jabatan || ''),
        kategori: String(r.kategori || 'pejabat'),
        nama_jabatan: String(r.nama_jabatan || ''),
        nama_pegawai: String(r.nama_pegawai || ''),
        nip_pegawai: String(r.nip_pegawai || ''),
        urutan: Number(r.urutan || 1),
      })),
      error: null,
    };
  } catch (err: any) {
    return { data: [], error: err?.message || 'Gagal memuat daftar pejabat.' };
  }
}

export async function saveDaftarPejabatItem(input: {
  id?: string;
  nama_pegawai: string;
  nip_pegawai: string;
  nama_jabatan: string;
  kategori?: string;
  urutan?: number;
}): Promise<{ success: boolean; data: PejabatUtamaRecord | null; error: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_pegawai?.trim()) {
    return { success: false, data: null, error: 'Nama Lengkap pejabat wajib diisi.' };
  }
  if (!input.nama_jabatan?.trim()) {
    return { success: false, data: null, error: 'Nama Jabatan wajib diisi.' };
  }

  try {
    const slugBase = input.nama_jabatan
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40);

    const nowIso = new Date().toISOString();

    if (input.id && input.id.trim()) {
      const { data, error } = await supabaseAdmin
        .from('pejabat_utama')
        .update({
          nama_pegawai: input.nama_pegawai.trim(),
          nip_pegawai: (input.nip_pegawai || '').trim(),
          nama_jabatan: input.nama_jabatan.trim(),
          kategori: input.kategori?.trim() || 'pejabat',
          urutan: Number.isFinite(Number(input.urutan)) ? Number(input.urutan) : 1,
          updated_at: nowIso,
        })
        .eq('id', input.id)
        .select('id, kode_jabatan, kategori, nama_jabatan, nama_pegawai, nip_pegawai, urutan')
        .single();

      if (error) return { success: false, data: null, error: error.message };
      revalidatePath('/admin/master');
      revalidatePath('/admin/kebimasislaman/layanan-simas');
      revalidatePath('/admin/kebimasislaman/rohaniwan');
      return { success: true, data: data as PejabatUtamaRecord, error: null };
    }

    const kodeJabatan = `${slugBase || 'pejabat'}_${Date.now().toString(36)}`;
    const { data, error } = await supabaseAdmin
      .from('pejabat_utama')
      .insert({
        kode_jabatan: kodeJabatan,
        kategori: input.kategori?.trim() || 'pejabat',
        nama_jabatan: input.nama_jabatan.trim(),
        nama_pegawai: input.nama_pegawai.trim(),
        nip_pegawai: (input.nip_pegawai || '').trim(),
        urutan: Number.isFinite(Number(input.urutan)) ? Number(input.urutan) : 10,
        updated_at: nowIso,
      })
      .select('id, kode_jabatan, kategori, nama_jabatan, nama_pegawai, nip_pegawai, urutan')
      .single();

    if (error) return { success: false, data: null, error: error.message };
    revalidatePath('/admin/master');
    revalidatePath('/admin/kebimasislaman/layanan-simas');
    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, data: data as PejabatUtamaRecord, error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan data pejabat.' };
  }
}

export async function deleteDaftarPejabatItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const { error } = await supabaseAdmin.from('pejabat_utama').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/master');
    revalidatePath('/admin/kebimasislaman/layanan-simas');
    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghapus data pejabat.' };
  }
}

export async function getKopStyleSetting(unitKey: string): Promise<{
  data: KopStyleConfig;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: DEFAULT_KOP_STYLE, error: auth.error };

  try {
    const keyName = `kop_style_${unitKey || 'kantor_kemenag_pohuwato'}`;
    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .select('value_text')
      .eq('key_name', keyName)
      .maybeSingle();

    if (error || !data?.value_text) {
      return { data: DEFAULT_KOP_STYLE, error: null };
    }
    const parsed = JSON.parse(data.value_text);
    return { data: normalizeKopStyle(parsed), error: null };
  } catch {
    return { data: DEFAULT_KOP_STYLE, error: null };
  }
}

export async function saveKopStyleSetting(
  unitKey: string,
  style: KopStyleConfig
): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const keyName = `kop_style_${unitKey || 'kantor_kemenag_pohuwato'}`;
    const normalized = normalizeKopStyle(style);
    const { error } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          key_name: keyName,
          value_text: JSON.stringify(normalized),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key_name' }
      );
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/master');
    revalidatePath('/admin/kebimasislaman/layanan-simas');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyimpan gaya kop surat.' };
  }
}
