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
  DeteksiKonflikItem,
  DeteksiKonflikPageData,
  StatusKonflik,
  TingkatRisikoKonflik,
} from '@/lib/deteksi-konflik/types';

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

function normalizeRow(r: any): DeteksiKonflikItem {
  const validRisiko: TingkatRisikoKonflik[] = ['Rendah', 'Sedang', 'Tinggi', 'Kritis'];
  const validStatus: StatusKonflik[] = [
    'Pantauan',
    'Mediasi/Ditangani',
    'Eskalasi',
    'Kondusif/Selesai',
  ];
  return {
    id: String(r.id),
    kode_laporan: r.kode_laporan || null,
    tanggal_temuan: r.tanggal_temuan ? String(r.tanggal_temuan).slice(0, 10) : '',
    kecamatan: r.kecamatan || null,
    desa_kelurahan: r.desa_kelurahan || null,
    lokasi_spesifik: r.lokasi_spesifik || null,
    sumber_informasi: r.sumber_informasi || null,
    kategori_isu: r.kategori_isu || null,
    tingkat_risiko: validRisiko.includes(r.tingkat_risiko) ? r.tingkat_risiko : 'Rendah',
    judul_isu: String(r.judul_isu || ''),
    kronologi: r.kronologi || null,
    pihak_terkait: r.pihak_terkait || null,
    tindak_lanjut: r.tindak_lanjut || null,
    pihak_koordinasi: r.pihak_koordinasi || null,
    status: validStatus.includes(r.status) ? r.status : 'Pantauan',
    file_bukti_url: r.file_bukti_url || null,
    file_bukti_name: r.file_bukti_name || null,
    pj_nama: r.pj_nama || null,
    pj_nip: r.pj_nip || null,
    kasi_nama: r.kasi_nama || null,
    kasi_nip: r.kasi_nip || null,
    created_by: r.created_by || null,
  };
}

export async function getDeteksiKonflikPageData(): Promise<{
  data: DeteksiKonflikPageData | null;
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
        .from('deteksi_dini_konflik')
        .select('*')
        .order('tanggal_temuan', { ascending: false })
        .order('created_at', { ascending: false }),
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
      itemsRes.error && isMissingTable(itemsRes.error, 'deteksi_dini_konflik')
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
    return { data: null, error: err?.message || 'Gagal memuat data deteksi dini konflik.' };
  }
}

export async function saveDeteksiKonflikItem(
  input: Partial<DeteksiKonflikItem> & { judul_isu: string; tanggal_temuan: string }
): Promise<{ success: boolean; data: DeteksiKonflikItem | null; error: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.judul_isu?.trim()) {
    return { success: false, data: null, error: 'Judul / Ringkasan Isu wajib diisi.' };
  }

  const year = (input.tanggal_temuan || new Date().toISOString()).slice(0, 4);
  const autoKode =
    input.kode_laporan?.trim() ||
    `DK-${year}-${String(Date.now()).slice(-5)}`;

  const payload = {
    kode_laporan: autoKode,
    tanggal_temuan: (input.tanggal_temuan || new Date().toISOString()).slice(0, 10),
    kecamatan: input.kecamatan?.trim() || null,
    desa_kelurahan: input.desa_kelurahan?.trim() || null,
    lokasi_spesifik: input.lokasi_spesifik?.trim() || null,
    sumber_informasi: input.sumber_informasi?.trim() || null,
    kategori_isu: input.kategori_isu?.trim() || null,
    tingkat_risiko: input.tingkat_risiko || 'Rendah',
    judul_isu: input.judul_isu.trim(),
    kronologi: input.kronologi?.trim() || null,
    pihak_terkait: input.pihak_terkait?.trim() || null,
    tindak_lanjut: input.tindak_lanjut?.trim() || null,
    pihak_koordinasi: input.pihak_koordinasi?.trim() || null,
    status: input.status || 'Pantauan',
    file_bukti_url: input.file_bukti_url || null,
    file_bukti_name: input.file_bukti_name || null,
    pj_nama: input.pj_nama?.trim() || null,
    pj_nip: input.pj_nip?.trim() || null,
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const res = input.id
      ? await supabaseAdmin
          .from('deteksi_dini_konflik')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single()
      : await supabaseAdmin
          .from('deteksi_dini_konflik')
          .insert({ ...payload, created_by: auth.user.id, created_at: new Date().toISOString() })
          .select('*')
          .single();

    if (res.error) return { success: false, data: null, error: res.error.message };
    revalidatePath('/admin/kebimasislaman/deteksi-konflik');
    return { success: true, data: normalizeRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan laporan.' };
  }
}

export async function deleteDeteksiKonflikItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('deteksi_dini_konflik').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/deteksi-konflik');
  return { success: true, error: null };
}
