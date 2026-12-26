'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin, requireServerUser } from '@/lib/auth/api-auth';

export interface KuaProfileData {
  id: string;
  namaKua: string;
  alamat: string;
  telepon: string | null;
  email: string | null;
  kepalaKuaNip: string | null;
  kecamatanId: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  kecamatan?: {
    namaKecamatan: string | null;
    kodeKecamatan: string | null;
  } | null;
}

export interface KuaProfilPageData {
  kuaProfile: KuaProfileData | null;
  riwayatKepala: Array<{
    id: number;
    nama: string;
    periode: string;
    nip: string;
  }>;
}

export async function getKuaProfilPageData(): Promise<{
  data: KuaProfilPageData | null;
  error: string | null;
}> {
  const auth = await requireServerUser();
  if ('error' in auth) return { data: null, error: auth.error };

  try {
    let query = supabaseAdmin.from('KuaProfile').select('*');

    // Jika user adalah admin_kua dengan wilayah tertentu, prioritaskan profil KUA miliknya
    if (auth.user.jabatanAdmin === 'admin_kua' && auth.user.kuaWilayah) {
      query = query.ilike('namaKua', `%${auth.user.kuaWilayah.trim()}%`);
    }

    const { data: rows, error } = await query.limit(1);
    if (error) throw error;

    let kuaProfile = rows && rows.length > 0 ? rows[0] : null;

    // Fallback jika filter wilayah tidak cocok persis
    if (!kuaProfile) {
      const { data: fallbackRows, error: fallbackError } = await supabaseAdmin
        .from('KuaProfile')
        .select('*')
        .limit(1);
      if (fallbackError) throw fallbackError;
      kuaProfile = fallbackRows && fallbackRows.length > 0 ? fallbackRows[0] : null;
    }

    let kecamatanInfo: { namaKecamatan: string | null; kodeKecamatan: string | null } | null = null;
    if (kuaProfile?.kecamatanId) {
      const { data: kecRow } = await supabaseAdmin
        .from('MasterKecamatan')
        .select('namaKecamatan, kodeKecamatan')
        .eq('id', kuaProfile.kecamatanId)
        .maybeSingle();
      if (kecRow) {
        kecamatanInfo = {
          namaKecamatan: kecRow.namaKecamatan ?? null,
          kodeKecamatan: kecRow.kodeKecamatan ?? null,
        };
      }
    }

    const riwayatKepala = [
      { id: 1, nama: 'H. Rais Abaidata, S.Ag, M.H', periode: '2023 - Sekarang', nip: '197501012000031002' },
      { id: 2, nama: 'Drs. H. Mohamad Randa', periode: '2019 - 2023', nip: '197005121998031001' },
      { id: 3, nama: 'Arfan Adam, S.Hi', periode: '2015 - 2019', nip: '198003152005011004' },
    ];

    return {
      data: {
        kuaProfile: kuaProfile
          ? {
              id: kuaProfile.id,
              namaKua: kuaProfile.namaKua,
              alamat: kuaProfile.alamat || '',
              telepon: kuaProfile.telepon ?? null,
              email: kuaProfile.email ?? null,
              kepalaKuaNip: kuaProfile.kepalaKuaNip ?? null,
              kecamatanId: kuaProfile.kecamatanId || '',
              createdAt: kuaProfile.createdAt,
              updatedAt: kuaProfile.updatedAt,
              kecamatan: kecamatanInfo,
            }
          : null,
        riwayatKepala,
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memuat data profil KUA';
    return { data: null, error: message };
  }
}

export async function updateKuaProfil(
  id: string,
  payload: {
    namaKua?: string;
    alamat?: string;
    telepon?: string | null;
    email?: string | null;
    kepalaKuaNip?: string | null;
  }
): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  if (!id) {
    return { success: false, error: 'ID profil tidak valid.' };
  }

  try {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (payload.namaKua !== undefined) updateData.namaKua = payload.namaKua;
    if (payload.alamat !== undefined) updateData.alamat = payload.alamat;
    if (payload.telepon !== undefined) updateData.telepon = payload.telepon;
    if (payload.email !== undefined) updateData.email = payload.email;
    if (payload.kepalaKuaNip !== undefined) updateData.kepalaKuaNip = payload.kepalaKuaNip;

    const { error } = await supabaseAdmin
      .from('KuaProfile')
      .update(updateData)
      .eq('id', id);

    if (error) return { success: false, error: error.message };

    revalidatePath('/kua/profil');
    revalidatePath('/admin/master');
    return { success: true, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan.';
    return { success: false, error: message };
  }
}
