'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin, requireServerAdminBimas } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
} from '@/lib/layanan-simas/types';

export interface KiblatPejabatOption {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  urutan: number;
}

export interface KiblatKopData {
  kop_baris_1: string;
  kop_baris_2: string;
  kop_baris_3: string;
  kop_baris_4: string;
  logo_url: string;
  style: KopStyleConfig;
  pejabatList: KiblatPejabatOption[];
}

export async function getKemenagKopAndPejabat(): Promise<{
  data: KiblatKopData;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return {
      data: {
        kop_baris_1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
        kop_baris_2: 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
        kop_baris_3: 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
        kop_baris_4: 'Jl. Kompleks Perkantoran Blok C, Marisa, Kab. Pohuwato',
        logo_url: '',
        style: DEFAULT_KOP_STYLE,
        pejabatList: [],
      },
      error: auth.error,
    };
  }

  try {
    const [pkRes, logoRes, styleRes, pjRes] = await Promise.all([
      supabaseAdmin
        .from('profil_kantor')
        .select('*')
        .eq('jenis_unit', 'kantor_kemenag')
        .limit(1)
        .maybeSingle(),
      supabaseAdmin
        .from('app_settings')
        .select('value_text')
        .eq('key_name', 'logo_bimas_url')
        .maybeSingle(),
      supabaseAdmin
        .from('app_settings')
        .select('value_text')
        .eq('key_name', 'kop_style_kantor_kemenag_pohuwato')
        .maybeSingle(),
      supabaseAdmin
        .from('pejabat_utama')
        .select('id, nama_pegawai, nip_pegawai, nama_jabatan, urutan')
        .order('urutan', { ascending: true }),
    ]);

    let style: KopStyleConfig = DEFAULT_KOP_STYLE;
    if (styleRes.data?.value_text) {
      try {
        style = normalizeKopStyle(JSON.parse(styleRes.data.value_text));
      } catch {
        style = DEFAULT_KOP_STYLE;
      }
    }

    const pejabatList: KiblatPejabatOption[] = (pjRes.data || []).map((r: any) => ({
      id: String(r.id),
      nama: String(r.nama_pegawai || '').trim(),
      nip: String(r.nip_pegawai || '').trim(),
      jabatan: String(r.nama_jabatan || '').trim(),
      urutan: Number(r.urutan || 99),
    }));

    return {
      data: {
        kop_baris_1:
          pkRes.data?.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
        kop_baris_2:
          pkRes.data?.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
        kop_baris_3:
          pkRes.data?.kop_baris_3 || 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
        kop_baris_4:
          pkRes.data?.kop_baris_4 ||
          pkRes.data?.alamat ||
          'Jl. Kompleks Perkantoran Blok C, Marisa, Kab. Pohuwato',
        logo_url: logoRes.data?.value_text || '',
        style,
        pejabatList,
      },
      error: null,
    };
  } catch (err: any) {
    return {
      data: {
        kop_baris_1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
        kop_baris_2: 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
        kop_baris_3: 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
        kop_baris_4: 'Jl. Kompleks Perkantoran Blok C, Marisa, Kab. Pohuwato',
        logo_url: '',
        style: DEFAULT_KOP_STYLE,
        pejabatList: [],
      },
      error: err?.message || 'Gagal memuat KOP & pejabat.',
    };
  }
}

export async function approveKiblatTteInternal(input: {
  nomorRegister: string;
  pejabatNama: string;
  pejabatNip: string;
  pejabatJabatan: string;
}): Promise<{ success: boolean; approvedAt?: string; error: string | null }> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  if (!input.nomorRegister?.trim()) {
    return { success: false, error: 'Nomor Register wajib diisi terlebih dahulu.' };
  }

  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from('masjid_arah_kiblat')
      .update({
        tte_status: 'DISETUJUI_INTERNAL',
        tte_pejabat_nama: input.pejabatNama.trim() || null,
        tte_pejabat_nip: input.pejabatNip.trim() || null,
        tte_pejabat_jabatan: input.pejabatJabatan.trim() || null,
        tte_approved_at: nowIso,
        tte_approved_by: auth.user.id,
        status_verifikasi: 'TERVERIFIKASI',
        updated_at: nowIso,
      })
      .eq('nomor_register', input.nomorRegister.trim());

    if (error) {
      return {
        success: false,
        error: String(error.message || '').includes('tte_')
          ? 'Kolom TTE belum dibuat di database. Jalankan docs/sql/arah_kiblat_tte.sql di Supabase SQL Editor.'
          : error.message,
      };
    }

    revalidatePath('/admin/kebimasislaman');
    return { success: true, approvedAt: nowIso, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyimpan persetujuan TTE.' };
  }
}

export async function saveKiblatFinalPdf(input: {
  nomorRegister: string;
  fileUrl: string;
  fileName: string;
}): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const { error } = await supabaseAdmin
      .from('masjid_arah_kiblat')
      .update({
        file_sertifikat_final_url: input.fileUrl,
        file_sertifikat_final_name: input.fileName,
        tte_status: 'TERBIT_BSRE',
        status_verifikasi: 'TERVERIFIKASI',
        updated_at: new Date().toISOString(),
      })
      .eq('nomor_register', input.nomorRegister.trim());

    if (error) {
      return {
        success: false,
        error: String(error.message || '').includes('file_sertifikat_final')
          ? 'Kolom file PDF final belum dibuat di database. Jalankan docs/sql/arah_kiblat_tte.sql di Supabase SQL Editor.'
          : error.message,
      };
    }

    revalidatePath('/admin/kebimasislaman');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menyimpan PDF final.' };
  }
}

// ======================================================
// Kontrol Izin Edit Kalibrasi KUA (Per Kecamatan & Per Masjid)
// ======================================================

export interface KiblatEditPermissions {
  unlockedKecamatan: string[];
  unlockedMasjidIds: string[];
}

const PERMISSIONS_SETTINGS_KEY = 'kiblat_edit_permissions';

export async function getKiblatEditPermissions(): Promise<{
  data: KiblatEditPermissions;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { data: { unlockedKecamatan: [], unlockedMasjidIds: [] }, error: auth.error };
  }

  try {
    const { data } = await supabaseAdmin
      .from('app_settings')
      .select('value_text')
      .eq('key_name', PERMISSIONS_SETTINGS_KEY)
      .maybeSingle();

    if (!data?.value_text) {
      return { data: { unlockedKecamatan: [], unlockedMasjidIds: [] }, error: null };
    }
    const parsed = JSON.parse(data.value_text);
    return {
      data: {
        unlockedKecamatan: Array.isArray(parsed?.unlockedKecamatan)
          ? parsed.unlockedKecamatan.map((s: any) => String(s).trim()).filter(Boolean)
          : [],
        unlockedMasjidIds: Array.isArray(parsed?.unlockedMasjidIds)
          ? parsed.unlockedMasjidIds.map((s: any) => String(s).trim()).filter(Boolean)
          : [],
      },
      error: null,
    };
  } catch {
    return { data: { unlockedKecamatan: [], unlockedMasjidIds: [] }, error: null };
  }
}

export async function saveKiblatEditPermissions(
  perms: KiblatEditPermissions
): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const clean: KiblatEditPermissions = {
      unlockedKecamatan: Array.from(
        new Set((perms.unlockedKecamatan || []).map((s) => s.trim()).filter(Boolean))
      ),
      unlockedMasjidIds: Array.from(
        new Set((perms.unlockedMasjidIds || []).map((s) => s.trim()).filter(Boolean))
      ),
    };

    const { error } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          key_name: PERMISSIONS_SETTINGS_KEY,
          value_text: JSON.stringify(clean),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key_name' }
      );

    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/kebimasislaman');
    return { success: true, error: null };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Gagal menyimpan izin edit kalibrasi.',
    };
  }
}
