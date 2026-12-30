'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { requireServerAdmin, requireServerAdminBimas } from '@/lib/auth/api-auth';
import type {
  FotoKegiatanItem,
  JenisLayananRohaniwan,
  KategoriPejabatRohaniwan,
  LayananRohaniwanItem,
  PejabatSigner,
  PegawaiPickerItem,
  PeranPetugas,
  PetugasRohaniwan,
  ProfilKantorKop,
  RohaniwanDaftarPetugasItem,
  RohaniwanPageData,
  RohaniwanPejabatItem,
  StatusLayananRohaniwan,
} from '@/lib/rohaniwan/types';

function isMissingTableError(error: any, tableName?: string): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  if (code === '42P01' || code === 'PGRST205') return true;
  const target = tableName ? tableName.toLowerCase() : 'layanan_rohaniwan';
  return (
    msg.includes(target) &&
    (msg.includes('does not exist') || msg.includes('not find the table'))
  );
}

function normalizePetugasList(raw: any): PetugasRohaniwan[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: String(item.id || `ptg_${idx}`),
      pegawai_id: item.pegawai_id ? String(item.pegawai_id) : null,
      peran:
        item.peran === 'Pembaca Doa' || item.peran === 'Rohaniwan & Pembaca Doa'
          ? item.peran
          : 'Rohaniwan',
      nama_lengkap: String(item.nama_lengkap || '').trim(),
      nip: String(item.nip || '').trim(),
      pangkat_gol: String(item.pangkat_gol || '').trim(),
      jabatan: String(item.jabatan || '').trim(),
    }));
}

function normalizeFotoList(raw: any): FotoKegiatanItem[] {
  if (!Array.isArray(raw)) return [];
  const result: FotoKegiatanItem[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      result.push({ url: item.trim(), name: '', caption: '' });
    } else if (item && typeof item === 'object' && typeof item.url === 'string' && item.url.trim()) {
      result.push({
        url: item.url.trim(),
        name: item.name ? String(item.name) : '',
        caption: item.caption ? String(item.caption) : '',
      });
    }
  }
  return result;
}

function normalizeRow(row: any): LayananRohaniwanItem {
  const validJenis: JenisLayananRohaniwan =
    row.jenis_layanan === 'ROHANIWAN' || row.jenis_layanan === 'PEMBACA_DOA'
      ? row.jenis_layanan
      : 'ROHANIWAN_DAN_PEMBACA_DOA';
  const validStatus: StatusLayananRohaniwan =
    row.status === 'Diproses' || row.status === 'Selesai' || row.status === 'Dibatalkan'
      ? row.status
      : 'Menunggu';

  return {
    id: String(row.id),
    jenis_layanan: validJenis,
    instansi_pemohon: String(row.instansi_pemohon || ''),
    nomor_surat_permohonan: String(row.nomor_surat_permohonan || ''),
    tanggal_surat_permohonan: row.tanggal_surat_permohonan
      ? String(row.tanggal_surat_permohonan).slice(0, 10)
      : '',
    nama_kegiatan: String(row.nama_kegiatan || ''),
    tanggal_kegiatan: row.tanggal_kegiatan ? String(row.tanggal_kegiatan).slice(0, 10) : '',
    waktu_kegiatan: String(row.waktu_kegiatan || ''),
    tempat_kegiatan: String(row.tempat_kegiatan || ''),
    file_surat_permohonan_url: row.file_surat_permohonan_url || null,
    file_surat_permohonan_name: row.file_surat_permohonan_name || null,
    petugas_list: normalizePetugasList(row.petugas_list),
    file_surat_tugas_url: row.file_surat_tugas_url || null,
    file_surat_tugas_name: row.file_surat_tugas_name || null,
    foto_kegiatan_urls: normalizeFotoList(row.foto_kegiatan_urls),
    status: validStatus,
    catatan: row.catatan || null,
    pj_nama: row.pj_nama || null,
    pj_nip: row.pj_nip || null,
    pj_jabatan: row.pj_jabatan || null,
    kasi_nama: row.kasi_nama || null,
    kasi_nip: row.kasi_nip || null,
    kasi_jabatan: row.kasi_jabatan || null,
    created_by: row.created_by || null,
    created_at: row.created_at || undefined,
    updated_at: row.updated_at || undefined,
  };
}

function normalizePejabatRow(row: any): RohaniwanPejabatItem {
  const kategori: KategoriPejabatRohaniwan =
    row.kategori === 'KEPALA_SEKSI' ? 'KEPALA_SEKSI' : 'PENANGGUNG_JAWAB';
  return {
    id: String(row.id),
    kategori,
    pegawai_id: row.pegawai_id ? String(row.pegawai_id) : null,
    nama_lengkap: String(row.nama_lengkap || '').trim(),
    nip: String(row.nip || '').trim(),
    jabatan: String(row.jabatan || '').trim(),
    is_default: Boolean(row.is_default),
    is_active: row.is_active !== false,
  };
}

function normalizeDaftarPetugasRow(row: any): RohaniwanDaftarPetugasItem {
  const peran: PeranPetugas =
    row.peran_default === 'Rohaniwan' || row.peran_default === 'Pembaca Doa'
      ? row.peran_default
      : 'Rohaniwan & Pembaca Doa';
  return {
    id: String(row.id),
    pegawai_id: String(row.pegawai_id),
    nama_lengkap: String(row.nama_lengkap || '').trim(),
    nip: String(row.nip || '').trim(),
    pangkat_gol: String(row.pangkat_gol || '').trim(),
    jabatan: String(row.jabatan || '').trim(),
    peran_default: peran,
    is_active: row.is_active !== false,
  };
}

function findKasiBimas(rows: any[]): PejabatSigner {
  const matched = rows.find((r) => {
    const text = `${r.kode_jabatan || ''} ${r.nama_jabatan || ''} ${r.kategori || ''}`.toLowerCase();
    return (
      text.includes('kasi_bimas') ||
      text.includes('kasi bimas') ||
      text.includes('kepala seksi bimas') ||
      text.includes('bimbingan masyarakat islam')
    );
  });

  if (matched) {
    return {
      nama: String(matched.nama_pegawai || '').trim(),
      nip: String(matched.nip_pegawai || '').trim(),
      jabatan: String(matched.nama_jabatan || 'Kepala Seksi Bimas Islam').trim(),
    };
  }

  return {
    nama: '',
    nip: '',
    jabatan: 'Kepala Seksi Bimas Islam',
  };
}

function buildProfilKantorKop(pkRows: any[], logoUrl: string): ProfilKantorKop {
  const kantorUtama =
    pkRows.find((r) => r.jenis_unit === 'kantor_kemenag') ||
    pkRows.find((r) => String(r.nama_kantor || '').toLowerCase().includes('kemenag')) ||
    pkRows[0];

  return {
    nama_kantor:
      kantorUtama?.nama_kantor || 'Kantor Kementerian Agama Kabupaten Pohuwato',
    alamat:
      kantorUtama?.alamat || 'Jl. Trans Sulawesi, Kec. Marisa, Kab. Pohuwato',
    kop_baris_1:
      kantorUtama?.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
    kop_baris_2:
      kantorUtama?.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
    kop_baris_3:
      kantorUtama?.kop_baris_3 || 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
    kop_baris_4:
      kantorUtama?.kop_baris_4 ||
      kantorUtama?.alamat ||
      'Jl. Trans Sulawesi, Kec. Marisa, Kabupaten Pohuwato, Gorontalo',
    logo_url: logoUrl,
  };
}

export async function getRohaniwanPageData(): Promise<{
  data: RohaniwanPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { data: null, error: auth.error };
  }

  const supabase = await createClient();

  try {
    const [
      itemsRes,
      pegawaiRes,
      pejabatRes,
      profilRes,
      logoRes,
      userProfRes,
      refPejabatRes,
      daftarPetugasRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('layanan_rohaniwan')
        .select('*')
        .order('tanggal_kegiatan', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('pegawai')
        .select('id, nama_lengkap, nip, pangkat_gol, jabatan')
        .order('nama_lengkap', { ascending: true }),
      supabase.from('pejabat_utama').select('*').order('urutan', { ascending: true }),
      supabase.from('profil_kantor').select('*').limit(20),
      supabase
        .from('app_settings')
        .select('value_text')
        .eq('key_name', 'logo_bimas_url')
        .maybeSingle(),
      supabase
        .from('profiles')
        .select('nama_lengkap, nip')
        .eq('id', auth.user.id)
        .maybeSingle(),
      supabaseAdmin
        .from('rohaniwan_pejabat')
        .select('*')
        .order('is_default', { ascending: false })
        .order('nama_lengkap', { ascending: true }),
      supabaseAdmin
        .from('rohaniwan_daftar_petugas')
        .select('*')
        .order('nama_lengkap', { ascending: true }),
    ]);

    const needsMigration = Boolean(
      itemsRes.error && isMissingTableError(itemsRes.error, 'layanan_rohaniwan')
    );
    if (itemsRes.error && !needsMigration) {
      throw itemsRes.error;
    }

    const missingRefPejabat = Boolean(
      refPejabatRes.error && isMissingTableError(refPejabatRes.error, 'rohaniwan_pejabat')
    );
    const missingDaftarPetugas = Boolean(
      daftarPetugasRes.error &&
        isMissingTableError(daftarPetugasRes.error, 'rohaniwan_daftar_petugas')
    );
    const needsMasterMigration = missingRefPejabat || missingDaftarPetugas;

    const pegawaiOptions: PegawaiPickerItem[] = (pegawaiRes.data || []).map((p: any) => ({
      id: String(p.id),
      nama_lengkap: String(p.nama_lengkap || '').trim(),
      nip: String(p.nip || '').trim(),
      pangkat_gol: String(p.pangkat_gol || '').trim(),
      jabatan: String(p.jabatan || '').trim(),
    }));

    const pejabatList: RohaniwanPejabatItem[] = missingRefPejabat
      ? []
      : (refPejabatRes.data || []).map(normalizePejabatRow);

    // Sinkronkan juga pejabat Kasi dari Master Data Utama (pejabat_utama) agar tidak perlu input 2x
    const existingKasiNames = new Set(
      pejabatList
        .filter((p) => p.kategori === 'KEPALA_SEKSI')
        .map((p) => p.nama_lengkap.toLowerCase())
    );
    const syncedKasiFromMaster: RohaniwanPejabatItem[] = (pejabatRes.data || [])
      .filter((r: any) => {
        const text = `${r.kode_jabatan || ''} ${r.nama_jabatan || ''} ${r.kategori || ''}`.toLowerCase();
        return (
          text.includes('seksi_bimas') ||
          text.includes('kasi_bimas') ||
          text.includes('kasi bimas') ||
          text.includes('kepala seksi bimas') ||
          text.includes('subbag') ||
          text.includes('kepala seksi')
        );
      })
      .filter((r: any) => {
        const nm = String(r.nama_pegawai || '').trim();
        return nm && !existingKasiNames.has(nm.toLowerCase());
      })
      .map((r: any) => ({
        id: `utama_${r.id}`,
        kategori: 'KEPALA_SEKSI' as KategoriPejabatRohaniwan,
        pegawai_id: r.pegawai_id ? String(r.pegawai_id) : null,
        nama_lengkap: String(r.nama_pegawai || '').trim(),
        nip: String(r.nip_pegawai || '').trim(),
        jabatan: String(r.nama_jabatan || 'Kepala Seksi Bimas Islam').trim(),
        is_default: false,
        is_active: true,
      }));

    const combinedPejabatList: RohaniwanPejabatItem[] = [
      ...pejabatList,
      ...syncedKasiFromMaster,
    ];

    const daftarPetugasList: RohaniwanDaftarPetugasItem[] = missingDaftarPetugas
      ? []
      : (daftarPetugasRes.data || []).map(normalizeDaftarPetugasRow);

    const defaultKasiRef = combinedPejabatList.find(
      (p) => p.kategori === 'KEPALA_SEKSI' && p.is_active && p.is_default
    ) || combinedPejabatList.find((p) => p.kategori === 'KEPALA_SEKSI' && p.is_active);

    const kasiBimas: PejabatSigner = defaultKasiRef
      ? {
          nama: defaultKasiRef.nama_lengkap,
          nip: defaultKasiRef.nip,
          jabatan: defaultKasiRef.jabatan || 'Kepala Seksi Bimas Islam',
        }
      : findKasiBimas(pejabatRes.data || []);

    const profilKantor = buildProfilKantorKop(
      profilRes.data || [],
      logoRes.data?.value_text || ''
    );

    const allItems = needsMigration ? [] : (itemsRes.data || []).map(normalizeRow);
    // Super Admin melihat semua data; Admin Bimas & Admin KUA hanya data milik akun sendiri
    const scopedItems = auth.user.isSuperAdmin
      ? allItems
      : allItems.filter((it) => it.created_by === auth.user.id);

    return {
      data: {
        items: scopedItems,
        pegawaiOptions,
        daftarPetugasList,
        pejabatList: combinedPejabatList,
        kasiBimas,
        profilKantor,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        needsMigration,
        needsMasterMigration,
      },
      error: needsMigration
        ? 'Tabel database layanan_rohaniwan belum tersedia. Jalankan skrip SQL di docs/sql/layanan_rohaniwan.sql pada Supabase SQL Editor.'
        : null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Gagal memuat data layanan rohaniwan & pembaca doa.',
    };
  }
}

export interface SaveRohaniwanInput {
  id?: string;
  jenis_layanan: JenisLayananRohaniwan;
  instansi_pemohon: string;
  nomor_surat_permohonan: string;
  tanggal_surat_permohonan: string;
  nama_kegiatan: string;
  tanggal_kegiatan: string;
  waktu_kegiatan: string;
  tempat_kegiatan: string;
  file_surat_permohonan_url?: string | null;
  file_surat_permohonan_name?: string | null;
  petugas_list: PetugasRohaniwan[];
  file_surat_tugas_url?: string | null;
  file_surat_tugas_name?: string | null;
  foto_kegiatan_urls: FotoKegiatanItem[];
  status: StatusLayananRohaniwan;
  catatan?: string | null;
  pj_nama?: string | null;
  pj_nip?: string | null;
  pj_jabatan?: string | null;
  kasi_nama?: string | null;
  kasi_nip?: string | null;
  kasi_jabatan?: string | null;
}

export async function saveRohaniwanItem(input: SaveRohaniwanInput): Promise<{
  success: boolean;
  data: LayananRohaniwanItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { success: false, data: null, error: auth.error };
  }

  if (!input.instansi_pemohon?.trim()) {
    return { success: false, data: null, error: 'Instansi/Lembaga Pemohon wajib diisi.' };
  }
  if (!input.nomor_surat_permohonan?.trim()) {
    return { success: false, data: null, error: 'Nomor Surat Permohonan wajib diisi.' };
  }
  if (!input.tanggal_surat_permohonan?.trim()) {
    return { success: false, data: null, error: 'Tanggal Surat Permohonan wajib diisi.' };
  }
  if (!input.nama_kegiatan?.trim()) {
    return { success: false, data: null, error: 'Nama Kegiatan wajib diisi.' };
  }
  if (!input.tanggal_kegiatan?.trim()) {
    return { success: false, data: null, error: 'Tanggal Kegiatan wajib diisi.' };
  }
  if (!input.waktu_kegiatan?.trim()) {
    return { success: false, data: null, error: 'Waktu Kegiatan wajib diisi.' };
  }
  if (!input.tempat_kegiatan?.trim()) {
    return { success: false, data: null, error: 'Tempat Kegiatan wajib diisi.' };
  }

  const cleanPetugas = normalizePetugasList(input.petugas_list).filter(
    (p) => p.nama_lengkap.length > 0
  );
  const cleanFotos = normalizeFotoList(input.foto_kegiatan_urls);

  const payload = {
    jenis_layanan: input.jenis_layanan || 'ROHANIWAN_DAN_PEMBACA_DOA',
    instansi_pemohon: input.instansi_pemohon.trim(),
    nomor_surat_permohonan: input.nomor_surat_permohonan.trim(),
    tanggal_surat_permohonan: input.tanggal_surat_permohonan.slice(0, 10),
    nama_kegiatan: input.nama_kegiatan.trim(),
    tanggal_kegiatan: input.tanggal_kegiatan.slice(0, 10),
    waktu_kegiatan: input.waktu_kegiatan.trim(),
    tempat_kegiatan: input.tempat_kegiatan.trim(),
    file_surat_permohonan_url: input.file_surat_permohonan_url || null,
    file_surat_permohonan_name: input.file_surat_permohonan_name || null,
    petugas_list: cleanPetugas,
    file_surat_tugas_url: input.file_surat_tugas_url || null,
    file_surat_tugas_name: input.file_surat_tugas_name || null,
    foto_kegiatan_urls: cleanFotos,
    status: input.status || 'Menunggu',
    catatan: input.catatan?.trim() || null,
    pj_nama: input.pj_nama?.trim() || null,
    pj_nip: input.pj_nip?.trim() || null,
    pj_jabatan: input.pj_jabatan?.trim() || null,
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
    kasi_jabatan: input.kasi_jabatan?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    if (input.id && input.id.trim()) {
      const { data, error } = await supabaseAdmin
        .from('layanan_rohaniwan')
        .update(payload)
        .eq('id', input.id)
        .select('*')
        .single();

      if (error) {
        if (isMissingTableError(error)) {
          return {
            success: false,
            data: null,
            error:
              'Tabel layanan_rohaniwan belum dibuat di database. Jalankan docs/sql/layanan_rohaniwan.sql terlebih dahulu.',
          };
        }
        return { success: false, data: null, error: error.message };
      }

      revalidatePath('/admin/kebimasislaman/rohaniwan');
      return { success: true, data: normalizeRow(data), error: null };
    } else {
      const { data, error } = await supabaseAdmin
        .from('layanan_rohaniwan')
        .insert({
          ...payload,
          created_by: auth.user.id,
          created_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (error) {
        if (isMissingTableError(error)) {
          return {
            success: false,
            data: null,
            error:
              'Tabel layanan_rohaniwan belum dibuat di database. Jalankan docs/sql/layanan_rohaniwan.sql terlebih dahulu.',
          };
        }
        return { success: false, data: null, error: error.message };
      }

      revalidatePath('/admin/kebimasislaman/rohaniwan');
      return { success: true, data: normalizeRow(data), error: null };
    }
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Gagal menyimpan data layanan.',
    };
  }
}

export async function deleteRohaniwanItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { success: false, error: auth.error };
  }

  if (!id?.trim()) {
    return { success: false, error: 'ID data tidak valid.' };
  }

  try {
    const { error } = await supabaseAdmin.from('layanan_rohaniwan').delete().eq('id', id);
    if (error) {
      return { success: false, error: error.message };
    }
    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghapus data.' };
  }
}

// ======================================================
// Master Pejabat (Kepala Seksi) & Ketua Tim / PJ
// ======================================================

export interface SaveRohaniwanPejabatInput {
  id?: string;
  kategori: KategoriPejabatRohaniwan;
  pegawai_id?: string | null;
  nama_lengkap: string;
  nip?: string | null;
  jabatan: string;
  is_default?: boolean;
  is_active?: boolean;
}

export async function saveRohaniwanPejabat(input: SaveRohaniwanPejabatInput): Promise<{
  success: boolean;
  data: RohaniwanPejabatItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_lengkap?.trim()) {
    return { success: false, data: null, error: 'Nama lengkap pejabat wajib diisi.' };
  }
  if (!input.jabatan?.trim()) {
    return { success: false, data: null, error: 'Jabatan wajib diisi.' };
  }

  try {
    const isDefault = Boolean(input.is_default);
    if (isDefault) {
      await supabaseAdmin
        .from('rohaniwan_pejabat')
        .update({ is_default: false })
        .eq('kategori', input.kategori);
    }

    const payload = {
      kategori: input.kategori,
      pegawai_id: input.pegawai_id || null,
      nama_lengkap: input.nama_lengkap.trim(),
      nip: input.nip?.trim() || null,
      jabatan: input.jabatan.trim(),
      is_default: isDefault,
      is_active: input.is_active !== false,
      updated_at: new Date().toISOString(),
    };

    const res =
      input.id && input.id.trim()
        ? await supabaseAdmin
            .from('rohaniwan_pejabat')
            .update(payload)
            .eq('id', input.id)
            .select('*')
            .single()
        : await supabaseAdmin
            .from('rohaniwan_pejabat')
            .insert({ ...payload, created_at: new Date().toISOString() })
            .select('*')
            .single();

    if (res.error) {
      if (isMissingTableError(res.error, 'rohaniwan_pejabat')) {
        return {
          success: false,
          data: null,
          error:
            'Tabel rohaniwan_pejabat belum dibuat. Jalankan docs/sql/layanan_rohaniwan_master.sql di Supabase SQL Editor.',
        };
      }
      return { success: false, data: null, error: res.error.message };
    }

    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, data: normalizePejabatRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan pejabat.' };
  }
}

export async function deleteRohaniwanPejabat(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const { error } = await supabaseAdmin.from('rohaniwan_pejabat').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghapus pejabat.' };
  }
}

// ======================================================
// Master Daftar Pegawai Rohaniwan & Pembaca Doa
// ======================================================

export interface SaveDaftarPetugasInput {
  id?: string;
  pegawai_id: string;
  nama_lengkap: string;
  nip?: string | null;
  pangkat_gol?: string | null;
  jabatan?: string | null;
  peran_default: PeranPetugas;
  is_active?: boolean;
}

export async function saveDaftarPetugas(input: SaveDaftarPetugasInput): Promise<{
  success: boolean;
  data: RohaniwanDaftarPetugasItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.pegawai_id?.trim()) {
    return { success: false, data: null, error: 'Pilih pegawai terlebih dahulu.' };
  }
  if (!input.nama_lengkap?.trim()) {
    return { success: false, data: null, error: 'Nama pegawai wajib diisi.' };
  }

  try {
    const payload = {
      pegawai_id: input.pegawai_id.trim(),
      nama_lengkap: input.nama_lengkap.trim(),
      nip: input.nip?.trim() || null,
      pangkat_gol: input.pangkat_gol?.trim() || null,
      jabatan: input.jabatan?.trim() || null,
      peran_default: input.peran_default || 'Rohaniwan & Pembaca Doa',
      is_active: input.is_active !== false,
      updated_at: new Date().toISOString(),
    };

    const res =
      input.id && input.id.trim()
        ? await supabaseAdmin
            .from('rohaniwan_daftar_petugas')
            .update(payload)
            .eq('id', input.id)
            .select('*')
            .single()
        : await supabaseAdmin
            .from('rohaniwan_daftar_petugas')
            .upsert(
              { ...payload, created_at: new Date().toISOString() },
              { onConflict: 'pegawai_id' }
            )
            .select('*')
            .single();

    if (res.error) {
      if (isMissingTableError(res.error, 'rohaniwan_daftar_petugas')) {
        return {
          success: false,
          data: null,
          error:
            'Tabel rohaniwan_daftar_petugas belum dibuat. Jalankan docs/sql/layanan_rohaniwan_master.sql di Supabase SQL Editor.',
        };
      }
      return { success: false, data: null, error: res.error.message };
    }

    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, data: normalizeDaftarPetugasRow(res.data), error: null };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Gagal menyimpan daftar rohaniwan.',
    };
  }
}

export async function deleteDaftarPetugas(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const { error } = await supabaseAdmin
      .from('rohaniwan_daftar_petugas')
      .delete()
      .eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/kebimasislaman/rohaniwan');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghapus dari daftar rohaniwan.' };
  }
}
