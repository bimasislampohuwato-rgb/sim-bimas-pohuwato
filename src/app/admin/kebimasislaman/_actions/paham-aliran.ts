'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
  type ProfilKantorSimas,
} from '@/lib/layanan-simas/types';
import type {
  KategoriAliran,
  PahamAliranItem,
  PahamAliranPageData,
  StatusPemantauanAliran,
} from '@/lib/paham-aliran/types';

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

function normalizeRow(r: any): PahamAliranItem {
  const validKat: KategoriAliran[] = [
    'Keagamaan',
    'Kepercayaan terhadap Tuhan YME',
    'Sempalan/Dalam Kajian',
    'Lainnya',
  ];
  const validSt: StatusPemantauanAliran[] = [
    'Resmi/Normal',
    'Dalam Pemantauan',
    'Pembinaan',
    'Dinyatakan Sesat MUI/Bakorpakem',
  ];
  return {
    id: String(r.id),
    nama_aliran: String(r.nama_aliran || ''),
    kategori: validKat.includes(r.kategori) ? r.kategori : 'Keagamaan',
    pimpinan_tokoh: r.pimpinan_tokoh || null,
    tahun_muncul: r.tahun_muncul ?? null,
    kecamatan: r.kecamatan || null,
    desa_kelurahan: r.desa_kelurahan || null,
    alamat_titik_kumpul: r.alamat_titik_kumpul || null,
    jumlah_pengikut: Number(r.jumlah_pengikut || 0),
    ciri_ajaran: r.ciri_ajaran || null,
    afiliasi_sumber: r.afiliasi_sumber || null,
    status_pemantauan: validSt.includes(r.status_pemantauan)
      ? r.status_pemantauan
      : 'Dalam Pemantauan',
    catatan_pembinaan: r.catatan_pembinaan || null,
    file_dokumen_url: r.file_dokumen_url || null,
    file_dokumen_name: r.file_dokumen_name || null,
    pj_nama: r.pj_nama || null,
    pj_nip: r.pj_nip || null,
    kasi_nama: r.kasi_nama || null,
    kasi_nip: r.kasi_nip || null,
    created_by: r.created_by || null,
  };
}

export async function getPahamAliranPageData(): Promise<{
  data: PahamAliranPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: null, error: auth.error };

  const isSuperAdmin = Boolean(auth.user.isSuperAdmin);
  const isAdminBimas = Boolean(auth.user.isAdminBimas);
  const isKuaOnly = !isAdminBimas && Boolean(auth.user.kuaWilayah);
  const kuaKecNorm = extractKec(auth.user.kuaWilayah);

  try {
    const [itemsRes, kecRes, pkRes, logoRes, styleRes, kasiRes, userProfRes] = await Promise.all([
      supabaseAdmin
        .from('paham_aliran_keagamaan')
        .select('*')
        .order('nama_aliran', { ascending: true }),
      supabaseAdmin
        .from('master_kecamatan')
        .select('nama_kecamatan')
        .order('nama_kecamatan', { ascending: true }),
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
        .select('*')
        .ilike('nama_jabatan', '%bimas%')
        .limit(1)
        .maybeSingle(),
      supabaseAdmin
        .from('profiles')
        .select('nama_lengkap, nip')
        .eq('id', auth.user.id)
        .maybeSingle(),
    ]);

    const needsMigration = Boolean(
      itemsRes.error && isMissingTable(itemsRes.error, 'paham_aliran_keagamaan')
    );
    if (itemsRes.error && !needsMigration) throw itemsRes.error;

    const allItems = needsMigration ? [] : (itemsRes.data || []).map(normalizeRow);
    const scopedItems =
      isSuperAdmin || isAdminBimas
        ? allItems
        : allItems.filter(
            (it) =>
              it.created_by === auth.user.id ||
              (kuaKecNorm && (it.kecamatan || '').toLowerCase().includes(kuaKecNorm))
          );

    const kecOpts = Array.from(
      new Set((kecRes.data || []).map((k: any) => String(k.nama_kecamatan || '').trim()).filter(Boolean))
    );
    const kuaKecamatanLock =
      isKuaOnly && kuaKecNorm
        ? kecOpts.find((k) => k.toLowerCase().includes(kuaKecNorm)) ||
          auth.user.kuaWilayah?.replace(/^kua\s+/i, '').trim() ||
          null
        : null;

    let kopStyle: KopStyleConfig = DEFAULT_KOP_STYLE;
    if (styleRes.data?.value_text) {
      try {
        kopStyle = normalizeKopStyle(JSON.parse(styleRes.data.value_text));
      } catch {
        kopStyle = DEFAULT_KOP_STYLE;
      }
    }

    const profilKantor: ProfilKantorSimas = {
      unit_key: String(pkRes.data?.unit_key || 'kantor_kemenag_pohuwato'),
      jenis_unit: 'kantor_kemenag',
      nama_kantor: String(pkRes.data?.nama_kantor || 'Kantor Kementerian Agama Kabupaten Pohuwato'),
      alamat: String(pkRes.data?.alamat || ''),
      kop_baris_1: String(pkRes.data?.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA'),
      kop_baris_2: String(
        pkRes.data?.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO'
      ),
      kop_baris_3: String(pkRes.data?.kop_baris_3 || 'SEKSI BIMBINGAN MASYARAKAT ISLAM'),
      kop_baris_4: String(pkRes.data?.kop_baris_4 || pkRes.data?.alamat || ''),
      logo_url: logoRes.data?.value_text || '',
      kop_style: kopStyle,
    };

    return {
      data: {
        items: scopedItems,
        kecamatanOptions: kuaKecamatanLock ? [kuaKecamatanLock] : kecOpts,
        profilKantor,
        kasiBimas: {
          nama: String(kasiRes.data?.nama_pegawai || '').trim(),
          nip: String(kasiRes.data?.nip_pegawai || '').trim(),
          jabatan: String(kasiRes.data?.nama_jabatan || 'Kepala Seksi Bimas Islam').trim(),
        },
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        isAdminBimas,
        isSuperAdmin,
        kuaKecamatanLock,
        needsMigration,
      },
      error: null,
    };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Gagal memuat data paham & aliran.' };
  }
}

export async function savePahamAliranItem(
  input: Partial<PahamAliranItem> & { nama_aliran: string }
): Promise<{ success: boolean; data: PahamAliranItem | null; error: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_aliran?.trim()) {
    return { success: false, data: null, error: 'Nama Paham / Aliran wajib diisi.' };
  }

  const payload = {
    nama_aliran: input.nama_aliran.trim(),
    kategori: input.kategori || 'Keagamaan',
    pimpinan_tokoh: input.pimpinan_tokoh?.trim() || null,
    tahun_muncul: input.tahun_muncul ? Number(input.tahun_muncul) : null,
    kecamatan: input.kecamatan?.trim() || null,
    desa_kelurahan: input.desa_kelurahan?.trim() || null,
    alamat_titik_kumpul: input.alamat_titik_kumpul?.trim() || null,
    jumlah_pengikut: Number(input.jumlah_pengikut || 0),
    ciri_ajaran: input.ciri_ajaran?.trim() || null,
    afiliasi_sumber: input.afiliasi_sumber?.trim() || null,
    status_pemantauan: input.status_pemantauan || 'Dalam Pemantauan',
    catatan_pembinaan: input.catatan_pembinaan?.trim() || null,
    file_dokumen_url: input.file_dokumen_url || null,
    file_dokumen_name: input.file_dokumen_name || null,
    pj_nama: input.pj_nama?.trim() || null,
    pj_nip: input.pj_nip?.trim() || null,
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const res = input.id
      ? await supabaseAdmin
          .from('paham_aliran_keagamaan')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single()
      : await supabaseAdmin
          .from('paham_aliran_keagamaan')
          .insert({ ...payload, created_by: auth.user.id, created_at: new Date().toISOString() })
          .select('*')
          .single();

    if (res.error) return { success: false, data: null, error: res.error.message };
    revalidatePath('/admin/kebimasislaman/paham-aliran');
    return { success: true, data: normalizeRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan data.' };
  }
}

export async function deletePahamAliranItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('paham_aliran_keagamaan').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/paham-aliran');
  return { success: true, error: null };
}
