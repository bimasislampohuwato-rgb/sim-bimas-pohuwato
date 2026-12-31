'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
  type PejabatTtdOption,
  type ProfilKantorSimas,
  type StatusPejabatTtd,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';
import type {
  PengukuranKiblatItem,
  PengukuranKiblatPageData,
  StatusPengukuranKiblat,
} from '@/lib/kiblat/permohonan-types';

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

function toDateOnly(val: any): string | null {
  if (!val) return null;
  const s = String(val).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

function normalizeChecklist(raw: any): SyaratChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SyaratChecklistItem[] = [];
  for (const it of raw) {
    if (!it || typeof it !== 'object') continue;
    const key = String(it.key || '').trim();
    const label = String(it.label || '').trim();
    if (!key || !label) continue;
    out.push({
      key,
      label,
      terpenuhi: Boolean(it.terpenuhi),
      opsional: Boolean(it.opsional),
      file_url: it.file_url || null,
      file_name: it.file_name || null,
    });
  }
  return out;
}

function normalizeRow(r: any): PengukuranKiblatItem {
  const validStatus: StatusPengukuranKiblat[] = [
    'Menunggu Pengukuran',
    'Sudah Diukur',
    'Menunggu TTE',
    'Selesai',
    'Dibatalkan',
  ];
  const status: StatusPengukuranKiblat = validStatus.includes(r.status)
    ? r.status
    : 'Menunggu Pengukuran';
  const statusPejabat: StatusPejabatTtd =
    r.status_pejabat === 'Plt.' || r.status_pejabat === 'Plh.'
      ? r.status_pejabat
      : 'Definitif';

  return {
    id: String(r.id),
    nama_masjid: String(r.nama_masjid || ''),
    jenis_lembaga: r.jenis_lembaga === 'MUSHALLA' ? 'MUSHALLA' : 'MASJID',
    kecamatan: r.kecamatan || null,
    desa_kelurahan: r.desa_kelurahan || null,
    alamat: r.alamat || null,
    nama_pemohon: r.nama_pemohon || null,
    no_hp_pemohon: r.no_hp_pemohon || null,
    nomor_surat_permohonan: r.nomor_surat_permohonan || null,
    tanggal_surat_permohonan: toDateOnly(r.tanggal_surat_permohonan),
    tanggal_berkas_lengkap: toDateOnly(r.tanggal_berkas_lengkap),
    nomor_tiket_ptsp: r.nomor_tiket_ptsp || null,
    file_surat_permohonan_url: r.file_surat_permohonan_url || null,
    file_surat_permohonan_name: r.file_surat_permohonan_name || null,
    persyaratan_checklist: normalizeChecklist(r.persyaratan_checklist),
    latitude: r.latitude ?? null,
    longitude: r.longitude ?? null,
    lintang_utara: r.lintang_utara || null,
    bujur_timur: r.bujur_timur || null,
    elevasi_tempat: r.elevasi_tempat ?? null,
    azimut_bangunan: r.azimut_bangunan ?? null,
    azimut_kiblat: r.azimut_kiblat ?? null,
    penyimpangan: r.penyimpangan ?? null,
    tanggal_pengukuran: toDateOnly(r.tanggal_pengukuran),
    petugas_pengukur: r.petugas_pengukur || null,
    foto_pengukuran_url: r.foto_pengukuran_url || null,
    foto_pengukuran_name: r.foto_pengukuran_name || null,
    nomor_register: r.nomor_register || null,
    tanggal_terbit_sertifikat: toDateOnly(r.tanggal_terbit_sertifikat),
    pejabat_nama: r.pejabat_nama || null,
    pejabat_nip: r.pejabat_nip || null,
    pejabat_jabatan: r.pejabat_jabatan || null,
    status_pejabat: statusPejabat,
    file_final_url: r.file_final_url || null,
    file_final_name: r.file_final_name || null,
    status,
    catatan: r.catatan || null,
    pj_nama: r.pj_nama || null,
    pj_nip: r.pj_nip || null,
    kasi_nama: r.kasi_nama || null,
    kasi_nip: r.kasi_nip || null,
    created_by: r.created_by || null,
    created_at: r.created_at || undefined,
    updated_at: r.updated_at || undefined,
  };
}

export async function getPengukuranKiblatPageData(): Promise<{
  data: PengukuranKiblatPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: null, error: auth.error };

  try {
    const [
      itemsRes,
      kecRes,
      pkRes,
      logoRes,
      styleRes,
      pejabatUtamaRes,
      refPejabatRes,
      userProfRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('layanan_pengukuran_kiblat')
        .select('*')
        .order('tanggal_surat_permohonan', { ascending: false, nullsFirst: false })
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
      supabaseAdmin.from('pejabat_utama').select('*').order('urutan', { ascending: true }),
      supabaseAdmin
        .from('rohaniwan_pejabat')
        .select('id, kategori, nama_lengkap, nip, jabatan, is_default, is_active')
        .eq('is_active', true)
        .order('is_default', { ascending: false }),
      supabaseAdmin
        .from('profiles')
        .select('nama_lengkap, nip')
        .eq('id', auth.user.id)
        .maybeSingle(),
    ]);

    const needsMigration = Boolean(
      itemsRes.error && isMissingTable(itemsRes.error, 'layanan_pengukuran_kiblat')
    );
    if (itemsRes.error && !needsMigration) throw itemsRes.error;

    const allItems = needsMigration ? [] : (itemsRes.data || []).map(normalizeRow);
    const scopedItems = auth.user.isSuperAdmin
      ? allItems
      : allItems.filter((it) => it.created_by === auth.user.id);

    const kecamatanOptions = Array.from(
      new Set((kecRes.data || []).map((k: any) => String(k.nama_kecamatan || '').trim()).filter(Boolean))
    );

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

    const utamaRows = pejabatUtamaRes.data || [];
    const pejabatOptions: PejabatTtdOption[] = [];
    for (const r of utamaRows) {
      const nama = String(r.nama_pegawai || '').trim();
      const jabatan = String(r.nama_jabatan || '').trim();
      if (!nama && !jabatan) continue;
      pejabatOptions.push({
        id: `utama_${r.id}`,
        label: `${nama || '(Kosong)'} — ${jabatan}`,
        nama,
        nip: String(r.nip_pegawai || '').trim(),
        jabatan: jabatan || 'Pejabat Penandatangan',
      });
    }
    if (!refPejabatRes.error && Array.isArray(refPejabatRes.data)) {
      for (const r of refPejabatRes.data) {
        if (!r.nama_lengkap) continue;
        pejabatOptions.push({
          id: `ref_${r.id}`,
          label: `${String(r.nama_lengkap).trim()} — ${String(r.jabatan || '').trim()}`,
          nama: String(r.nama_lengkap).trim(),
          nip: String(r.nip || '').trim(),
          jabatan: String(r.jabatan || '').trim(),
        });
      }
    }

    const kepalaRow = utamaRows.find((r: any) => {
      const t = `${r.kode_jabatan || ''} ${r.nama_jabatan || ''}`.toLowerCase();
      return t.includes('kepala_kantor') || t.includes('kepala kantor') || t.includes('kakankemenag');
    });
    const kasiRow = utamaRows.find((r: any) => {
      const t = `${r.kode_jabatan || ''} ${r.nama_jabatan || ''}`.toLowerCase();
      return t.includes('kasi_bimas') || t.includes('kasi bimas') || t.includes('kepala seksi bimas');
    });
    const kasiRef =
      !refPejabatRes.error && Array.isArray(refPejabatRes.data)
        ? refPejabatRes.data.find((r: any) => r.kategori === 'KEPALA_SEKSI' && r.is_default) ||
          refPejabatRes.data.find((r: any) => r.kategori === 'KEPALA_SEKSI')
        : null;

    const kepalaKantor = {
      nama: String(kepalaRow?.nama_pegawai || '').trim(),
      nip: String(kepalaRow?.nip_pegawai || '').trim(),
      jabatan: String(
        kepalaRow?.nama_jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
      ).trim(),
    };
    const kasiBimas = kasiRef
      ? {
          nama: String(kasiRef.nama_lengkap || '').trim(),
          nip: String(kasiRef.nip || '').trim(),
          jabatan: String(kasiRef.jabatan || 'Kepala Seksi Bimas Islam').trim(),
        }
      : {
          nama: String(kasiRow?.nama_pegawai || '').trim(),
          nip: String(kasiRow?.nip_pegawai || '').trim(),
          jabatan: String(kasiRow?.nama_jabatan || 'Kepala Seksi Bimas Islam').trim(),
        };

    return {
      data: {
        items: scopedItems,
        kecamatanOptions,
        pejabatOptions,
        profilKantor,
        kepalaKantor,
        kasiBimas,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        needsMigration,
      },
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Gagal memuat data permohonan pengukuran arah kiblat.',
    };
  }
}

export interface SavePengukuranKiblatInput {
  id?: string;
  nama_masjid: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  kecamatan?: string | null;
  desa_kelurahan?: string | null;
  alamat?: string | null;
  nama_pemohon?: string | null;
  no_hp_pemohon?: string | null;
  nomor_surat_permohonan?: string | null;
  tanggal_surat_permohonan?: string | null;
  tanggal_berkas_lengkap?: string | null;
  nomor_tiket_ptsp?: string | null;
  file_surat_permohonan_url?: string | null;
  file_surat_permohonan_name?: string | null;
  persyaratan_checklist?: SyaratChecklistItem[];
  latitude?: number | null;
  longitude?: number | null;
  lintang_utara?: string | null;
  bujur_timur?: string | null;
  elevasi_tempat?: number | null;
  azimut_bangunan?: number | null;
  azimut_kiblat?: number | null;
  penyimpangan?: number | null;
  tanggal_pengukuran?: string | null;
  petugas_pengukur?: string | null;
  foto_pengukuran_url?: string | null;
  foto_pengukuran_name?: string | null;
  nomor_register?: string | null;
  tanggal_terbit_sertifikat?: string | null;
  pejabat_nama?: string | null;
  pejabat_nip?: string | null;
  pejabat_jabatan?: string | null;
  status_pejabat?: StatusPejabatTtd;
  file_final_url?: string | null;
  file_final_name?: string | null;
  status: StatusPengukuranKiblat;
  catatan?: string | null;
  pj_nama?: string | null;
  pj_nip?: string | null;
  kasi_nama?: string | null;
  kasi_nip?: string | null;
}

export async function savePengukuranKiblatItem(input: SavePengukuranKiblatInput): Promise<{
  success: boolean;
  data: PengukuranKiblatItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_masjid?.trim()) {
    return { success: false, data: null, error: 'Nama Masjid / Mushalla wajib diisi.' };
  }

  const payload = {
    nama_masjid: input.nama_masjid.trim(),
    jenis_lembaga: input.jenis_lembaga === 'MUSHALLA' ? 'MUSHALLA' : 'MASJID',
    kecamatan: input.kecamatan?.trim() || null,
    desa_kelurahan: input.desa_kelurahan?.trim() || null,
    alamat: input.alamat?.trim() || null,
    nama_pemohon: input.nama_pemohon?.trim() || null,
    no_hp_pemohon: input.no_hp_pemohon?.trim() || null,
    nomor_surat_permohonan: input.nomor_surat_permohonan?.trim() || null,
    tanggal_surat_permohonan: toDateOnly(input.tanggal_surat_permohonan),
    tanggal_berkas_lengkap: toDateOnly(input.tanggal_berkas_lengkap),
    nomor_tiket_ptsp: input.nomor_tiket_ptsp?.trim() || null,
    file_surat_permohonan_url: input.file_surat_permohonan_url || null,
    file_surat_permohonan_name: input.file_surat_permohonan_name || null,
    persyaratan_checklist: Array.isArray(input.persyaratan_checklist)
      ? input.persyaratan_checklist
      : [],
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    lintang_utara: input.lintang_utara?.trim() || null,
    bujur_timur: input.bujur_timur?.trim() || null,
    elevasi_tempat: input.elevasi_tempat ?? null,
    azimut_bangunan: input.azimut_bangunan ?? null,
    azimut_kiblat: input.azimut_kiblat ?? null,
    penyimpangan: input.penyimpangan ?? null,
    tanggal_pengukuran: toDateOnly(input.tanggal_pengukuran),
    petugas_pengukur: input.petugas_pengukur?.trim() || null,
    foto_pengukuran_url: input.foto_pengukuran_url || null,
    foto_pengukuran_name: input.foto_pengukuran_name || null,
    nomor_register: input.nomor_register?.trim() || null,
    tanggal_terbit_sertifikat: toDateOnly(input.tanggal_terbit_sertifikat),
    pejabat_nama: input.pejabat_nama?.trim() || null,
    pejabat_nip: input.pejabat_nip?.trim() || null,
    pejabat_jabatan: input.pejabat_jabatan?.trim() || null,
    status_pejabat:
      input.status_pejabat === 'Plt.' || input.status_pejabat === 'Plh.'
        ? input.status_pejabat
        : 'Definitif',
    file_final_url: input.file_final_url || null,
    file_final_name: input.file_final_name || null,
    status: input.status || 'Menunggu Pengukuran',
    catatan: input.catatan?.trim() || null,
    pj_nama: input.pj_nama?.trim() || null,
    pj_nip: input.pj_nip?.trim() || null,
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const res = input.id
      ? await supabaseAdmin
          .from('layanan_pengukuran_kiblat')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single()
      : await supabaseAdmin
          .from('layanan_pengukuran_kiblat')
          .insert({
            ...payload,
            created_by: auth.user.id,
            created_at: new Date().toISOString(),
          })
          .select('*')
          .single();

    if (res.error) {
      if (isMissingTable(res.error, 'layanan_pengukuran_kiblat')) {
        return {
          success: false,
          data: null,
          error:
            'Tabel layanan_pengukuran_kiblat belum dibuat. Jalankan docs/sql/layanan_pengukuran_kiblat.sql pada Supabase SQL Editor.',
        };
      }
      return { success: false, data: null, error: res.error.message };
    }

    revalidatePath('/admin/kebimasislaman/pengukuran-kiblat');
    revalidatePath('/admin/kebimasislaman/laporan');
    return { success: true, data: normalizeRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan data.' };
  }
}

export async function deletePengukuranKiblatItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('layanan_pengukuran_kiblat').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/pengukuran-kiblat');
  revalidatePath('/admin/kebimasislaman/laporan');
  return { success: true, error: null };
}
