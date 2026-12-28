'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { requireServerAdminBimas } from '@/lib/auth/api-auth';
import type {
  FotoKegiatanItem,
  JenisLayananRohaniwan,
  LayananRohaniwanItem,
  PejabatSigner,
  PegawaiPickerItem,
  PetugasRohaniwan,
  ProfilKantorKop,
  RohaniwanPageData,
  StatusLayananRohaniwan,
} from '@/lib/rohaniwan/types';

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('layanan_rohaniwan') && (msg.includes('does not exist') || msg.includes('not find the table'))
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
    kasi_nama: row.kasi_nama || null,
    kasi_nip: row.kasi_nip || null,
    created_by: row.created_by || null,
    created_at: row.created_at || undefined,
    updated_at: row.updated_at || undefined,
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
  const auth = await requireServerAdminBimas();
  if ('error' in auth) {
    return { data: null, error: auth.error };
  }

  const supabase = await createClient();

  try {
    const [itemsRes, pegawaiRes, pejabatRes, profilRes, logoRes, userProfRes] = await Promise.all([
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
    ]);

    const needsMigration = Boolean(itemsRes.error && isMissingTableError(itemsRes.error));
    if (itemsRes.error && !needsMigration) {
      throw itemsRes.error;
    }

    const pegawaiOptions: PegawaiPickerItem[] = (pegawaiRes.data || []).map((p: any) => ({
      id: String(p.id),
      nama_lengkap: String(p.nama_lengkap || '').trim(),
      nip: String(p.nip || '').trim(),
      pangkat_gol: String(p.pangkat_gol || '').trim(),
      jabatan: String(p.jabatan || '').trim(),
    }));

    const kasiBimas = findKasiBimas(pejabatRes.data || []);
    const profilKantor = buildProfilKantorKop(
      profilRes.data || [],
      logoRes.data?.value_text || ''
    );

    return {
      data: {
        items: needsMigration ? [] : (itemsRes.data || []).map(normalizeRow),
        pegawaiOptions,
        kasiBimas,
        profilKantor,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        needsMigration,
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
  kasi_nama?: string | null;
  kasi_nip?: string | null;
}

export async function saveRohaniwanItem(input: SaveRohaniwanInput): Promise<{
  success: boolean;
  data: LayananRohaniwanItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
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
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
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
  const auth = await requireServerAdminBimas();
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
