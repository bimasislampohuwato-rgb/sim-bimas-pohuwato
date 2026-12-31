'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin, requireServerAdminBimas } from '@/lib/auth/api-auth';
import type {
  OrmasIslamItem,
  OrmasIslamPageData,
  StatusKeaktifanOrmas,
} from '@/lib/ormas-islam/types';

function isMissingTable(error: any, tableName: string): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.includes(tableName.toLowerCase()) &&
      (msg.includes('does not exist') || msg.includes('not find the table')))
  );
}

function extractKec(val: string | null | undefined): string {
  return String(val || '')
    .toLowerCase()
    .replace(/^kua\s+/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/^kec\.\s*/i, '')
    .trim();
}

function normalizeRow(r: any): OrmasIslamItem {
  const validStatus: StatusKeaktifanOrmas[] = [
    'Aktif',
    'Pasif',
    'Dalam Pembinaan',
    'Tidak Aktif',
  ];
  return {
    id: String(r.id),
    no_urut: r.no_urut ?? null,
    nomor: r.nomor || null,
    nama_lembaga: String(r.nama_lembaga || ''),
    bidang: r.bidang || null,
    nama_ketua: r.nama_ketua || null,
    pendidikan_ketua: r.pendidikan_ketua || null,
    afiliasi: r.afiliasi || null,
    tahun_berdiri: r.tahun_berdiri ?? null,
    kualifikasi_pendidikan_pengurus: r.kualifikasi_pendidikan_pengurus || null,
    latar_pendidikan_pengurus: r.latar_pendidikan_pengurus || null,
    jumlah_pengurus_l: Number(r.jumlah_pengurus_l || 0),
    jumlah_pengurus_p: Number(r.jumlah_pengurus_p || 0),
    sumber_dana: r.sumber_dana || null,
    struktur_organisasi: r.struktur_organisasi || null,
    izin_organisasi: r.izin_organisasi || null,
    no_akte_notaris: r.no_akte_notaris || null,
    instansi_mengeluarkan: r.instansi_mengeluarkan || null,
    rekening_bank: r.rekening_bank || null,
    nama_bank: r.nama_bank || null,
    no_rekening: r.no_rekening || null,
    provinsi: r.provinsi || null,
    kabupaten_kota: r.kabupaten_kota || null,
    kecamatan: r.kecamatan || null,
    alamat: r.alamat || null,
    situasi: r.situasi || null,
    topografi: r.topografi || null,
    geografi: r.geografi || null,
    transportasi: r.transportasi || null,
    status_tanah: r.status_tanah || null,
    nomor_sertifikat: r.nomor_sertifikat || null,
    luas_tanah: r.luas_tanah || null,
    luas_bangunan: r.luas_bangunan || null,
    papan_tulis: r.papan_tulis || null,
    lemari_arsip: r.lemari_arsip || null,
    meja_kursi: r.meja_kursi || null,
    unit_komputer: r.unit_komputer || null,
    alas_tikar: r.alas_tikar || null,
    papan_nama: r.papan_nama || null,
    latar_belakang: r.latar_belakang || null,
    tujuan_berdiri: r.tujuan_berdiri || null,
    visi: r.visi || null,
    misi: r.misi || null,
    status_keaktifan: validStatus.includes(r.status_keaktifan) ? r.status_keaktifan : 'Aktif',
    sk_url: r.sk_url || null,
    sk_name: r.sk_name || null,
    foto_url: r.foto_url || null,
    foto_name: r.foto_name || null,
    created_by: r.created_by || null,
  };
}

export async function getOrmasIslamPageData(): Promise<{
  data: OrmasIslamPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: null, error: auth.error };

  const isSuperAdmin = Boolean(auth.user.isSuperAdmin);
  const isAdminBimas = Boolean(auth.user.isAdminBimas);
  const isKuaOnly = !isAdminBimas && Boolean(auth.user.kuaWilayah);
  const kuaKecNorm = extractKec(auth.user.kuaWilayah);

  try {
    const [itemsRes, kecRes] = await Promise.all([
      supabaseAdmin.from('ormas_islam').select('*').order('nama_lembaga', { ascending: true }),
      supabaseAdmin
        .from('master_kecamatan')
        .select('nama_kecamatan')
        .order('nama_kecamatan', { ascending: true }),
    ]);

    const needsMigration = Boolean(itemsRes.error && isMissingTable(itemsRes.error, 'ormas_islam'));
    if (itemsRes.error && !needsMigration) throw itemsRes.error;

    const allItems = needsMigration ? [] : (itemsRes.data || []).map(normalizeRow);
    const scopedItems =
      isKuaOnly && kuaKecNorm
        ? allItems.filter((it) => (it.kecamatan || '').toLowerCase().includes(kuaKecNorm))
        : allItems;

    const kecOpts = Array.from(
      new Set((kecRes.data || []).map((k: any) => String(k.nama_kecamatan || '').trim()).filter(Boolean))
    );
    const kuaKecamatanLock =
      isKuaOnly && kuaKecNorm
        ? kecOpts.find((k) => k.toLowerCase().includes(kuaKecNorm)) ||
          auth.user.kuaWilayah?.replace(/^kua\s+/i, '').trim() ||
          null
        : null;

    return {
      data: {
        items: scopedItems,
        kecamatanOptions: kuaKecamatanLock ? [kuaKecamatanLock] : kecOpts,
        isAdminBimas,
        isSuperAdmin,
        kuaKecamatanLock,
        needsMigration,
      },
      error: null,
    };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Gagal memuat data Ormas Islam.' };
  }
}

export async function saveOrmasIslamItem(
  input: Partial<OrmasIslamItem> & { nama_lembaga: string }
): Promise<{ success: boolean; data: OrmasIslamItem | null; error: string | null }> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_lembaga?.trim()) {
    return { success: false, data: null, error: 'Nama Lembaga / Ormas wajib diisi.' };
  }

  const payload = {
    nomor: input.nomor?.trim() || null,
    nama_lembaga: input.nama_lembaga.trim(),
    bidang: input.bidang?.trim() || null,
    nama_ketua: input.nama_ketua?.trim() || null,
    pendidikan_ketua: input.pendidikan_ketua?.trim() || null,
    afiliasi: input.afiliasi?.trim() || null,
    tahun_berdiri: input.tahun_berdiri ? Number(input.tahun_berdiri) : null,
    jumlah_pengurus_l: Number(input.jumlah_pengurus_l || 0),
    jumlah_pengurus_p: Number(input.jumlah_pengurus_p || 0),
    sumber_dana: input.sumber_dana?.trim() || null,
    izin_organisasi: input.izin_organisasi?.trim() || null,
    no_akte_notaris: input.no_akte_notaris?.trim() || null,
    instansi_mengeluarkan: input.instansi_mengeluarkan?.trim() || null,
    kecamatan: input.kecamatan?.trim() || null,
    alamat: input.alamat?.trim() || null,
    nama_bank: input.nama_bank?.trim() || null,
    no_rekening: input.no_rekening?.trim() || null,
    status_tanah: input.status_tanah?.trim() || null,
    nomor_sertifikat: input.nomor_sertifikat?.trim() || null,
    luas_tanah: input.luas_tanah?.trim() || null,
    luas_bangunan: input.luas_bangunan?.trim() || null,
    latar_belakang: input.latar_belakang?.trim() || null,
    tujuan_berdiri: input.tujuan_berdiri?.trim() || null,
    visi: input.visi?.trim() || null,
    misi: input.misi?.trim() || null,
    status_keaktifan: input.status_keaktifan || 'Aktif',
    sk_url: input.sk_url || null,
    sk_name: input.sk_name || null,
    foto_url: input.foto_url || null,
    foto_name: input.foto_name || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const res = input.id
      ? await supabaseAdmin.from('ormas_islam').update(payload).eq('id', input.id).select('*').single()
      : await supabaseAdmin
          .from('ormas_islam')
          .insert({ ...payload, created_by: auth.user.id, created_at: new Date().toISOString() })
          .select('*')
          .single();

    if (res.error) return { success: false, data: null, error: res.error.message };
    revalidatePath('/admin/kebimasislaman/ormas-islam');
    return { success: true, data: normalizeRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan data.' };
  }
}

export async function deleteOrmasIslamItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('ormas_islam').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/ormas-islam');
  return { success: true, error: null };
}
