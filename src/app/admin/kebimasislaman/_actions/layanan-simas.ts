'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type JenisSuratSimas,
  type KategoriPemohonSimas,
  type KopStyleConfig,
  type LayananSimasPageData,
  type LayananSuratSimasItem,
  type MasjidPickerItem,
  type PejabatTtdOption,
  type ProfilKantorSimas,
  type StatusPejabatTtd,
  type StatusSuratSimas,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';

function isMissingTableError(error: any, tableName = 'layanan_surat_simas'): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.includes(tableName.toLowerCase()) &&
      (msg.includes('does not exist') || msg.includes('not find the table')))
  );
}

function normalizeChecklist(raw: any): SyaratChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SyaratChecklistItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const key = String(item.key || '').trim();
    const label = String(item.label || '').trim();
    if (!key || !label) continue;
    out.push({
      key,
      label,
      terpenuhi: Boolean(item.terpenuhi),
      opsional: Boolean(item.opsional),
      file_url: item.file_url || null,
      file_name: item.file_name || null,
    });
  }
  return out;
}

function normalizeRow(row: any): LayananSuratSimasItem {
  const jenisSurat: JenisSuratSimas =
    row.jenis_surat === 'REKOMENDASI' ? 'REKOMENDASI' : 'SURAT_KETERANGAN';
  const jenisLembaga: 'MASJID' | 'MUSHALLA' =
    row.jenis_lembaga === 'MUSHALLA' ? 'MUSHALLA' : 'MASJID';
  const status: StatusSuratSimas =
    row.status === 'Menunggu TTD' || row.status === 'Selesai' || row.status === 'Dibatalkan'
      ? row.status
      : 'Draft';

  const statusPejabat: StatusPejabatTtd =
    row.status_pejabat === 'Plt.' || row.status_pejabat === 'Plh.'
      ? row.status_pejabat
      : 'Definitif';

  const kategoriPemohon: KategoriPemohonSimas =
    row.kategori_pemohon === 'LEMBAGA_ORMAS' ? 'LEMBAGA_ORMAS' : 'MASJID_MUSHALLA';

  return {
    id: String(row.id),
    jenis_surat: jenisSurat,
    masjid_id: row.masjid_id || null,
    id_masjid_simas: row.id_masjid_simas || null,
    nama_masjid: String(row.nama_masjid || ''),
    jenis_lembaga: jenisLembaga,
    tipologi: row.tipologi || null,
    kecamatan: row.kecamatan || null,
    alamat: row.alamat || null,
    nama_pemohon: row.nama_pemohon || null,
    kategori_pemohon: kategoriPemohon,
    nomor_surat_permohonan: row.nomor_surat_permohonan || null,
    tanggal_surat_permohonan: row.tanggal_surat_permohonan
      ? String(row.tanggal_surat_permohonan).slice(0, 10)
      : null,
    tanggal_berkas_lengkap: row.tanggal_berkas_lengkap
      ? String(row.tanggal_berkas_lengkap).slice(0, 10)
      : null,
    nomor_tiket_ptsp: row.nomor_tiket_ptsp || null,
    file_surat_permohonan_url: row.file_surat_permohonan_url || null,
    file_surat_permohonan_name: row.file_surat_permohonan_name || null,
    persyaratan_checklist: normalizeChecklist(row.persyaratan_checklist),
    file_simas_url: row.file_simas_url || null,
    file_simas_name: row.file_simas_name || null,
    nomor_surat_keluar: row.nomor_surat_keluar || null,
    nomor_urut_surat: row.nomor_urut_surat || null,
    tanggal_surat_keluar: row.tanggal_surat_keluar
      ? String(row.tanggal_surat_keluar).slice(0, 10)
      : null,
    pejabat_nama: row.pejabat_nama || null,
    pejabat_nip: row.pejabat_nip || null,
    pejabat_jabatan: row.pejabat_jabatan || null,
    status_pejabat: statusPejabat,
    unit_key_penerbit: row.unit_key_penerbit || null,
    qr_simas_url: row.qr_simas_url || null,
    peruntukan_rekomendasi: row.peruntukan_rekomendasi || null,
    file_final_url: row.file_final_url || null,
    file_final_name: row.file_final_name || null,
    status,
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

function buildProfilKantorItem(
  row: any,
  logoUrl: string,
  kopStyleMap: Record<string, KopStyleConfig>
): ProfilKantorSimas {
  const unitKey = String(row.unit_key || 'kantor_kemenag_pohuwato');
  const jenisUnit: 'kantor_kemenag' | 'kua' | 'unit_lain' =
    row.jenis_unit === 'kua'
      ? 'kua'
      : row.jenis_unit === 'kantor_kemenag'
        ? 'kantor_kemenag'
        : 'unit_lain';
  return {
    unit_key: unitKey,
    jenis_unit: jenisUnit,
    nama_kantor: String(row.nama_kantor || 'Kantor Kementerian Agama Kabupaten Pohuwato'),
    alamat: String(row.alamat || ''),
    kop_baris_1: String(row.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA'),
    kop_baris_2: String(
      row.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO'
    ),
    kop_baris_3: String(row.kop_baris_3 || ''),
    kop_baris_4: String(row.kop_baris_4 || row.alamat || ''),
    logo_url: logoUrl,
    pimpinan: String(row.pimpinan || '').trim(),
    nama_pimpinan: String(row.nama_pimpinan || '').trim(),
    nip_pimpinan: String(row.nip_pimpinan || '').trim(),
    kop_style: kopStyleMap[unitKey] || kopStyleMap['kantor_kemenag_pohuwato'] || DEFAULT_KOP_STYLE,
  };
}

function extractKecamatanName(kuaWilayah: string | null | undefined): string {
  return String(kuaWilayah || '')
    .toLowerCase()
    .replace(/^kua\s+/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/^kec\.\s*/i, '')
    .trim();
}

export async function getLayananSimasPageData(): Promise<{
  data: LayananSimasPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { data: null, error: auth.error };
  }

  const isKuaOnly = !auth.user.isAdminBimas && Boolean(auth.user.kuaWilayah);
  const kuaKecNorm = extractKecamatanName(auth.user.kuaWilayah);

  try {
    const [
      itemsRes,
      masjidRes,
      pejabatUtamaRes,
      refPejabatRes,
      profilRes,
      logoRes,
      kopStyleRes,
      userProfRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('layanan_surat_simas')
        .select('*')
        .order('tanggal_surat_keluar', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('masjid_mushalla')
        .select('id, id_masjid_simas, id_baru_simas, nama_masjid, jenis_lembaga, tipologi, kecamatan, alamat')
        .order('nama_masjid', { ascending: true }),
      supabaseAdmin.from('pejabat_utama').select('*').order('urutan', { ascending: true }),
      supabaseAdmin
        .from('rohaniwan_pejabat')
        .select('id, kategori, nama_lengkap, nip, jabatan, is_default, is_active')
        .eq('is_active', true)
        .order('is_default', { ascending: false }),
      supabaseAdmin.from('profil_kantor').select('*').order('jenis_unit', { ascending: true }).limit(100),
      supabaseAdmin
        .from('app_settings')
        .select('value_text')
        .eq('key_name', 'logo_bimas_url')
        .maybeSingle(),
      supabaseAdmin
        .from('app_settings')
        .select('key_name, value_text')
        .like('key_name', 'kop_style_%'),
      supabaseAdmin
        .from('profiles')
        .select('nama_lengkap, nip')
        .eq('id', auth.user.id)
        .maybeSingle(),
    ]);

    const needsMigration = Boolean(
      itemsRes.error && isMissingTableError(itemsRes.error, 'layanan_surat_simas')
    );
    if (itemsRes.error && !needsMigration) {
      throw itemsRes.error;
    }

    const masjidOptions: MasjidPickerItem[] = (masjidRes.data || []).map((m: any) => {
      const idSimas = String(m.id_masjid_simas || m.id_baru_simas || '').trim();
      const jenis: 'MASJID' | 'MUSHALLA' =
        m.jenis_lembaga === 'MUSHALLA' || idSimas.startsWith('02.') ? 'MUSHALLA' : 'MASJID';
      return {
        id: String(m.id),
        id_masjid_simas: idSimas,
        nama_masjid: String(m.nama_masjid || '').trim(),
        jenis_lembaga: jenis,
        tipologi: String(m.tipologi || '').trim(),
        kecamatan: String(m.kecamatan || '').trim(),
        alamat: String(m.alamat || '').trim(),
      };
    });

    const pejabatOptions: PejabatTtdOption[] = [];
    const utamaRows = pejabatUtamaRes.data || [];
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
        const nama = String(r.nama_lengkap || '').trim();
        const jabatan = String(r.jabatan || '').trim();
        if (!nama) continue;
        pejabatOptions.push({
          id: `ref_${r.id}`,
          label: `${nama} — ${jabatan}`,
          nama,
          nip: String(r.nip || '').trim(),
          jabatan,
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

    const kopStyleMap: Record<string, KopStyleConfig> = {};
    if (Array.isArray(kopStyleRes.data)) {
      for (const s of kopStyleRes.data as Array<{ key_name: string; value_text: string }>) {
        if (!s?.key_name || !s?.value_text) continue;
        const unitKey = s.key_name.replace(/^kop_style_/, '');
        try {
          kopStyleMap[unitKey] = normalizeKopStyle(JSON.parse(s.value_text));
        } catch {
          // ignore malformed JSON
        }
      }
    }

    const logoUrl = logoRes.data?.value_text || '';
    const pkRows = profilRes.data || [];
    const profilKantorList: ProfilKantorSimas[] = pkRows.map((r: any) =>
      buildProfilKantorItem(r, logoUrl, kopStyleMap)
    );

    // Pastikan Kantor Kemenag selalu ada di urutan paling atas
    const kemenagIdx = profilKantorList.findIndex(
      (p) =>
        p.jenis_unit === 'kantor_kemenag' ||
        p.unit_key === 'kantor_kemenag_pohuwato'
    );
    let profilKantor: ProfilKantorSimas;
    if (kemenagIdx >= 0) {
      profilKantor = profilKantorList[kemenagIdx];
      profilKantorList.splice(kemenagIdx, 1);
      profilKantorList.unshift(profilKantor);
    } else {
      profilKantor = {
        unit_key: 'kantor_kemenag_pohuwato',
        jenis_unit: 'kantor_kemenag',
        nama_kantor: 'Kantor Kementerian Agama Kabupaten Pohuwato',
        alamat: 'Jl. Trans Sulawesi, Kec. Marisa, Kab. Pohuwato',
        kop_baris_1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
        kop_baris_2: 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
        kop_baris_3: 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
        kop_baris_4: 'Jl. Trans Sulawesi, Kec. Marisa, Kabupaten Pohuwato, Gorontalo',
        logo_url: logoUrl,
        kop_style: kopStyleMap['kantor_kemenag_pohuwato'] || DEFAULT_KOP_STYLE,
      };
      profilKantorList.unshift(profilKantor);
    }

    // Tambahkan juga pimpinan dari setiap unit KUA ke pejabatOptions dengan unit_key masing-masing
    for (const unit of profilKantorList) {
      if (unit.jenis_unit === 'kua' && unit.nama_pimpinan) {
        pejabatOptions.push({
          id: `kua_pimp_${unit.unit_key}`,
          label: `${unit.nama_pimpinan} — ${unit.pimpinan || 'Kepala KUA'} (${unit.nama_kantor})`,
          nama: unit.nama_pimpinan,
          nip: unit.nip_pimpinan || '',
          jabatan: unit.pimpinan || `Kepala ${unit.nama_kantor}`,
          unit_key: unit.unit_key,
        });
      }
    }

    // Scoping level akun:
    // - Super Admin: melihat SEMUA data dari seluruh akun
    // - Admin Bimas & Admin KUA: hanya melihat data milik akun sendiri (created_by === user.id)
    //   Sehingga surat yang diinput Admin Bimas tidak muncul di Admin KUA Buntulia, dan sebaliknya.
    const allItems = needsMigration ? [] : (itemsRes.data || []).map(normalizeRow);
    const scopedMasjidOptions = isKuaOnly && kuaKecNorm
      ? masjidOptions.filter((m) => (m.kecamatan || '').toLowerCase().includes(kuaKecNorm))
      : masjidOptions;
    const scopedProfilList = isKuaOnly && kuaKecNorm
      ? profilKantorList.filter(
          (p) =>
            p.jenis_unit === 'kua' &&
            (p.nama_kantor.toLowerCase().includes(kuaKecNorm) ||
              p.unit_key.toLowerCase().includes(kuaKecNorm))
        )
      : profilKantorList;
    const effectiveProfilList =
      scopedProfilList.length > 0 ? scopedProfilList : [profilKantor];
    const effectiveDefaultProfil = effectiveProfilList[0] || profilKantor;
    const scopedItems = auth.user.isSuperAdmin
      ? allItems
      : allItems.filter((it) => it.created_by === auth.user.id);

    return {
      data: {
        items: scopedItems,
        masjidOptions: scopedMasjidOptions,
        pejabatOptions,
        profilKantorList: effectiveProfilList,
        kasiBimas,
        kepalaKantor:
          isKuaOnly && effectiveDefaultProfil.jenis_unit === 'kua'
            ? {
                nama: effectiveDefaultProfil.nama_pimpinan || '',
                nip: effectiveDefaultProfil.nip_pimpinan || '',
                jabatan:
                  effectiveDefaultProfil.pimpinan ||
                  `Kepala ${effectiveDefaultProfil.nama_kantor}`,
              }
            : kepalaKantor,
        profilKantor: effectiveDefaultProfil,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        needsMigration,
      },
      error: needsMigration
        ? 'Tabel database layanan_surat_simas belum tersedia. Jalankan docs/sql/layanan_surat_simas.sql pada Supabase SQL Editor.'
        : null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Gagal memuat data layanan surat SIMAS.',
    };
  }
}

export interface SaveLayananSimasInput {
  id?: string;
  jenis_surat: JenisSuratSimas;
  masjid_id?: string | null;
  id_masjid_simas?: string | null;
  nama_masjid: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  tipologi?: string | null;
  kecamatan?: string | null;
  alamat?: string | null;
  nama_pemohon?: string | null;
  kategori_pemohon?: KategoriPemohonSimas;
  nomor_surat_permohonan?: string | null;
  tanggal_surat_permohonan?: string | null;
  tanggal_berkas_lengkap?: string | null;
  nomor_tiket_ptsp?: string | null;
  file_surat_permohonan_url?: string | null;
  file_surat_permohonan_name?: string | null;
  persyaratan_checklist?: SyaratChecklistItem[];
  file_simas_url?: string | null;
  file_simas_name?: string | null;
  nomor_surat_keluar?: string | null;
  nomor_urut_surat?: string | null;
  tanggal_surat_keluar?: string | null;
  pejabat_nama?: string | null;
  pejabat_nip?: string | null;
  pejabat_jabatan?: string | null;
  status_pejabat?: StatusPejabatTtd;
  unit_key_penerbit?: string | null;
  qr_simas_url?: string | null;
  peruntukan_rekomendasi?: string | null;
  file_final_url?: string | null;
  file_final_name?: string | null;
  status: StatusSuratSimas;
  catatan?: string | null;
  pj_nama?: string | null;
  pj_nip?: string | null;
  kasi_nama?: string | null;
  kasi_nip?: string | null;
}

export async function saveLayananSimasItem(input: SaveLayananSimasInput): Promise<{
  success: boolean;
  data: LayananSuratSimasItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_masjid?.trim()) {
    return { success: false, data: null, error: 'Nama Masjid / Mushalla wajib diisi.' };
  }

  const payload = {
    jenis_surat: input.jenis_surat === 'REKOMENDASI' ? 'REKOMENDASI' : 'SURAT_KETERANGAN',
    masjid_id: input.masjid_id?.trim() || null,
    id_masjid_simas: input.id_masjid_simas?.trim() || null,
    nama_masjid: input.nama_masjid.trim(),
    jenis_lembaga: input.jenis_lembaga === 'MUSHALLA' ? 'MUSHALLA' : 'MASJID',
    tipologi: input.tipologi?.trim() || null,
    kecamatan: input.kecamatan?.trim() || null,
    alamat: input.alamat?.trim() || null,
    nama_pemohon: input.nama_pemohon?.trim() || null,
    kategori_pemohon:
      input.kategori_pemohon === 'LEMBAGA_ORMAS' ? 'LEMBAGA_ORMAS' : 'MASJID_MUSHALLA',
    nomor_surat_permohonan: input.nomor_surat_permohonan?.trim() || null,
    tanggal_surat_permohonan: input.tanggal_surat_permohonan?.trim()
      ? input.tanggal_surat_permohonan.slice(0, 10)
      : null,
    tanggal_berkas_lengkap: input.tanggal_berkas_lengkap?.trim()
      ? input.tanggal_berkas_lengkap.slice(0, 10)
      : null,
    nomor_tiket_ptsp: input.nomor_tiket_ptsp?.trim() || null,
    file_surat_permohonan_url: input.file_surat_permohonan_url || null,
    file_surat_permohonan_name: input.file_surat_permohonan_name || null,
    persyaratan_checklist: Array.isArray(input.persyaratan_checklist)
      ? input.persyaratan_checklist
      : [],
    file_simas_url: input.file_simas_url || null,
    file_simas_name: input.file_simas_name || null,
    nomor_surat_keluar: input.nomor_surat_keluar?.trim() || null,
    nomor_urut_surat: input.nomor_urut_surat?.trim() || null,
    tanggal_surat_keluar: input.tanggal_surat_keluar?.trim()
      ? input.tanggal_surat_keluar.slice(0, 10)
      : null,
    pejabat_nama: input.pejabat_nama?.trim() || null,
    pejabat_nip: input.pejabat_nip?.trim() || null,
    pejabat_jabatan: input.pejabat_jabatan?.trim() || null,
    status_pejabat:
      input.status_pejabat === 'Plt.' || input.status_pejabat === 'Plh.'
        ? input.status_pejabat
        : 'Definitif',
    unit_key_penerbit: input.unit_key_penerbit?.trim() || null,
    qr_simas_url: input.qr_simas_url || null,
    peruntukan_rekomendasi: input.peruntukan_rekomendasi?.trim() || null,
    file_final_url: input.file_final_url || null,
    file_final_name: input.file_final_name || null,
    status: input.status || 'Draft',
    catatan: input.catatan?.trim() || null,
    pj_nama: input.pj_nama?.trim() || null,
    pj_nip: input.pj_nip?.trim() || null,
    kasi_nama: input.kasi_nama?.trim() || null,
    kasi_nip: input.kasi_nip?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const runSave = async (dataPayload: Record<string, any>) =>
      input.id && input.id.trim()
        ? await supabaseAdmin
            .from('layanan_surat_simas')
            .update(dataPayload)
            .eq('id', input.id)
            .select('*')
            .single()
        : await supabaseAdmin
            .from('layanan_surat_simas')
            .insert({
              ...dataPayload,
              created_by: auth.user.id,
              created_at: new Date().toISOString(),
            })
            .select('*')
            .single();

    let res = await runSave(payload);

    // Fallback aman jika kolom v2/v3 belum ditambahkan via SQL Editor
    const v3Columns = [
      'nama_pemohon',
      'kategori_pemohon',
      'nomor_surat_permohonan',
      'tanggal_surat_permohonan',
      'tanggal_berkas_lengkap',
      'nomor_tiket_ptsp',
      'file_surat_permohonan_url',
      'file_surat_permohonan_name',
      'persyaratan_checklist',
    ];
    let currentPayload: Record<string, any> = { ...payload };
    let retries = 0;
    while (res.error && retries < 3) {
      const errMsg = String(res.error.message || '').toLowerCase();
      let stripped = false;
      if (errMsg.includes('unit_key_penerbit') && 'unit_key_penerbit' in currentPayload) {
        delete currentPayload.unit_key_penerbit;
        stripped = true;
      }
      for (const col of v3Columns) {
        if (errMsg.includes(col) && col in currentPayload) {
          delete currentPayload[col];
          stripped = true;
        }
      }
      if (!stripped) break;
      retries += 1;
      res = await runSave(currentPayload);
    }

    if (res.error) {
      if (isMissingTableError(res.error, 'layanan_surat_simas')) {
        return {
          success: false,
          data: null,
          error:
            'Tabel layanan_surat_simas belum dibuat di database. Jalankan docs/sql/layanan_surat_simas.sql terlebih dahulu.',
        };
      }
      return { success: false, data: null, error: res.error.message };
    }

    revalidatePath('/admin/kebimasislaman/layanan-simas');
    revalidatePath('/admin/kebimasislaman/laporan');
    return { success: true, data: normalizeRow(res.data), error: null };
  } catch (err: any) {
    return {
      success: false,
      data: null,
      error: err?.message || 'Gagal menyimpan data surat.',
    };
  }
}

export async function deleteLayananSimasItem(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const { error } = await supabaseAdmin.from('layanan_surat_simas').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/kebimasislaman/layanan-simas');
    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghapus data.' };
  }
}
