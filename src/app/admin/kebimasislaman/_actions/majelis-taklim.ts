'use server';

import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin, requireServerAdminBimas } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
  type PejabatTtdOption,
  type ProfilKantorSimas,
  type StatusPejabatTtd,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';
import {
  addFiveYears,
  type JenisLayananMt,
  type LayananMajelisTaklimItem,
  type MajelisTaklimItem,
  type MajelisTaklimPageData,
  type StatusLayananMt,
} from '@/lib/majelis-taklim/types';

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

function extractKecamatanName(kuaWilayah: string | null | undefined): string {
  return String(kuaWilayah || '')
    .toLowerCase()
    .replace(/^kua\s+/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/^kec\.\s*/i, '')
    .trim();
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

function normalizeMasterRow(r: any): MajelisTaklimItem {
  return {
    id: String(r.id),
    no_urut: r.no_urut ?? null,
    nomor_skt: String(r.nomor_skt || ''),
    nama_majelis_taklim: String(r.nama_majelis_taklim || ''),
    ketua_pimpinan: r.ketua_pimpinan || null,
    tahun_berdiri: r.tahun_berdiri ?? null,
    provinsi: r.provinsi || null,
    kabupaten_kota: r.kabupaten_kota || null,
    kecamatan: r.kecamatan || null,
    kelurahan: r.kelurahan || null,
    alamat: r.alamat || null,
    latitude: r.latitude ?? null,
    longitude: r.longitude ?? null,
    telepon_pengurus: r.telepon_pengurus || null,
    telepon_lembaga: r.telepon_lembaga || null,
    email: r.email || null,
    jumlah_jamaah: r.jumlah_jamaah || null,
    jumlah_jamaah_fix: r.jumlah_jamaah_fix ?? null,
    jamaah_usia: r.jamaah_usia || null,
    jamaah_kelamin: r.jamaah_kelamin || null,
    jamaah_khusus: r.jamaah_khusus || null,
    waktu_belajar: r.waktu_belajar || null,
    frekuensi_belajar: r.frekuensi_belajar || null,
    kegiatan: r.kegiatan || null,
    kegiatan_unggulan: r.kegiatan_unggulan || null,
    materi_kajian: r.materi_kajian || null,
    rujukan_materi: r.rujukan_materi || null,
    penyelenggara: r.penyelenggara || null,
    sarana_belajar: r.sarana_belajar || null,
    fasilitas: r.fasilitas || null,
    afiliasi: r.afiliasi || null,
    no_akte_notaris: r.no_akte_notaris || null,
    jumlah_pengurus: r.jumlah_pengurus ?? null,
    jumlah_pengajar_angka: r.jumlah_pengajar_angka ?? null,
    website: r.website || null,
    instagram: r.instagram || null,
    facebook: r.facebook || null,
    twitter: r.twitter || null,
    youtube: r.youtube || null,
    tiktok: r.tiktok || null,
    sk_pengurus_url: r.sk_pengurus_url || null,
    foto_kegiatan_url: r.foto_kegiatan_url || null,
    tanggal_terbit_skt: toDateOnly(r.tanggal_terbit_skt),
    tanggal_berakhir_skt: toDateOnly(r.tanggal_berakhir_skt),
  };
}

function normalizeLayananRow(r: any): LayananMajelisTaklimItem {
  const jenis: JenisLayananMt =
    r.jenis_layanan === 'PERPANJANGAN' ? 'PERPANJANGAN' : 'SKT_BARU';
  const status: StatusLayananMt =
    r.status === 'Menunggu TTD' || r.status === 'Selesai' || r.status === 'Dibatalkan'
      ? r.status
      : 'Draft';
  const statusPejabat: StatusPejabatTtd =
    r.status_pejabat === 'Plt.' || r.status_pejabat === 'Plh.'
      ? r.status_pejabat
      : 'Definitif';

  return {
    id: String(r.id),
    jenis_layanan: jenis,
    majelis_id: r.majelis_id || null,
    nama_majelis_taklim: String(r.nama_majelis_taklim || ''),
    ketua_pimpinan: r.ketua_pimpinan || null,
    tahun_berdiri: r.tahun_berdiri ?? null,
    kecamatan: r.kecamatan || null,
    kelurahan: r.kelurahan || null,
    alamat: r.alamat || null,
    jumlah_jamaah_fix: r.jumlah_jamaah_fix ?? null,
    nomor_skt_lama: r.nomor_skt_lama || null,
    tanggal_berakhir_lama: toDateOnly(r.tanggal_berakhir_lama),
    nama_pemohon: r.nama_pemohon || null,
    nomor_surat_permohonan: r.nomor_surat_permohonan || null,
    tanggal_surat_permohonan: toDateOnly(r.tanggal_surat_permohonan),
    tanggal_berkas_lengkap: toDateOnly(r.tanggal_berkas_lengkap),
    nomor_tiket_ptsp: r.nomor_tiket_ptsp || null,
    file_surat_permohonan_url: r.file_surat_permohonan_url || null,
    file_surat_permohonan_name: r.file_surat_permohonan_name || null,
    persyaratan_checklist: normalizeChecklist(r.persyaratan_checklist),
    file_simpenais_url: r.file_simpenais_url || null,
    file_simpenais_name: r.file_simpenais_name || null,
    nomor_skt_baru: r.nomor_skt_baru || null,
    nomor_surat_keluar: r.nomor_surat_keluar || null,
    tanggal_terbit_skt: toDateOnly(r.tanggal_terbit_skt),
    tanggal_berakhir_skt: toDateOnly(r.tanggal_berakhir_skt),
    unit_key_penerbit: r.unit_key_penerbit || null,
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

export async function getMajelisTaklimPageData(): Promise<{
  data: MajelisTaklimPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: null, error: auth.error };

  const isSuperAdmin = Boolean(auth.user.isSuperAdmin);
  const isAdminBimas = Boolean(auth.user.isAdminBimas);
  const isKuaOnly = !isAdminBimas && Boolean(auth.user.kuaWilayah);
  const kuaKecNorm = extractKecamatanName(auth.user.kuaWilayah);

  try {
    const [
      masterRes,
      layananRes,
      pejabatUtamaRes,
      refPejabatRes,
      profilRes,
      logoRes,
      kopStyleRes,
      userProfRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('majelis_taklim')
        .select('*')
        .order('nama_majelis_taklim', { ascending: true }),
      supabaseAdmin
        .from('layanan_majelis_taklim')
        .select('*')
        .order('tanggal_surat_permohonan', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }),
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

    if (masterRes.error && !isMissingTable(masterRes.error, 'majelis_taklim')) {
      throw masterRes.error;
    }

    const needsLayananMigration = Boolean(
      layananRes.error && isMissingTable(layananRes.error, 'layanan_majelis_taklim')
    );
    if (layananRes.error && !needsLayananMigration) {
      throw layananRes.error;
    }

    const allMaster = (masterRes.data || []).map(normalizeMasterRow);
    const scopedMaster =
      isKuaOnly && kuaKecNorm
        ? allMaster.filter((m) => (m.kecamatan || '').toLowerCase().includes(kuaKecNorm))
        : allMaster;

    const allKecSet = new Set<string>();
    for (const m of scopedMaster) {
      if (m.kecamatan) allKecSet.add(m.kecamatan.trim());
    }
    const kecamatanOptions = Array.from(allKecSet).sort((a, b) => a.localeCompare(b));
    const kuaKecamatanLock =
      isKuaOnly && kuaKecNorm
        ? kecamatanOptions[0] || auth.user.kuaWilayah?.replace(/^kua\s+/i, '').trim() || null
        : null;

    const allLayanan = needsLayananMigration
      ? []
      : (layananRes.data || []).map(normalizeLayananRow);
    const scopedLayanan = isSuperAdmin
      ? allLayanan
      : allLayanan.filter((it) => it.created_by === auth.user.id);

    // Pejabat & Profil Kantor
    const kopStyleMap: Record<string, KopStyleConfig> = {};
    if (Array.isArray(kopStyleRes.data)) {
      for (const s of kopStyleRes.data as Array<{ key_name: string; value_text: string }>) {
        if (!s?.key_name || !s?.value_text) continue;
        const unitKey = s.key_name.replace(/^kop_style_/, '');
        try {
          kopStyleMap[unitKey] = normalizeKopStyle(JSON.parse(s.value_text));
        } catch {
          // ignore
        }
      }
    }
    const logoUrl = logoRes.data?.value_text || '';
    const profilKantorList: ProfilKantorSimas[] = (profilRes.data || []).map((row: any) => {
      const unitKey = String(row.unit_key || 'kantor_kemenag_pohuwato');
      return {
        unit_key: unitKey,
        jenis_unit:
          row.jenis_unit === 'kua'
            ? 'kua'
            : row.jenis_unit === 'kantor_kemenag'
              ? 'kantor_kemenag'
              : 'unit_lain',
        nama_kantor: String(row.nama_kantor || 'Kantor Kementerian Agama Kabupaten Pohuwato'),
        alamat: String(row.alamat || ''),
        kop_baris_1: String(row.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA'),
        kop_baris_2: String(row.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO'),
        kop_baris_3: String(row.kop_baris_3 || ''),
        kop_baris_4: String(row.kop_baris_4 || row.alamat || ''),
        logo_url: logoUrl,
        pimpinan: String(row.pimpinan || '').trim(),
        nama_pimpinan: String(row.nama_pimpinan || '').trim(),
        nip_pimpinan: String(row.nip_pimpinan || '').trim(),
        kop_style:
          kopStyleMap[unitKey] || kopStyleMap['kantor_kemenag_pohuwato'] || DEFAULT_KOP_STYLE,
      };
    });

    const kemenagIdx = profilKantorList.findIndex(
      (p) => p.jenis_unit === 'kantor_kemenag' || p.unit_key === 'kantor_kemenag_pohuwato'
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

    const scopedProfilList =
      isKuaOnly && kuaKecNorm
        ? profilKantorList.filter(
            (p) =>
              p.jenis_unit === 'kua' &&
              (p.nama_kantor.toLowerCase().includes(kuaKecNorm) ||
                p.unit_key.toLowerCase().includes(kuaKecNorm))
          )
        : profilKantorList;
    const effectiveProfilList = scopedProfilList.length > 0 ? scopedProfilList : [profilKantor];

    return {
      data: {
        majelisList: scopedMaster,
        layananList: scopedLayanan,
        kecamatanOptions,
        pejabatOptions,
        profilKantorList: effectiveProfilList,
        profilKantor: effectiveProfilList[0] || profilKantor,
        kepalaKantor,
        kasiBimas,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        isAdminBimas,
        isSuperAdmin,
        kuaKecamatanLock,
        needsLayananMigration,
      },
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Gagal memuat data Majelis Taklim.',
    };
  }
}

export interface SaveMajelisMasterInput {
  id?: string;
  nomor_skt: string;
  nama_majelis_taklim: string;
  ketua_pimpinan?: string | null;
  tahun_berdiri?: number | null;
  kecamatan?: string | null;
  kelurahan?: string | null;
  alamat?: string | null;
  telepon_pengurus?: string | null;
  email?: string | null;
  jumlah_jamaah_fix?: number | null;
  jumlah_pengurus?: number | null;
  afiliasi?: string | null;
  sk_pengurus_url?: string | null;
  foto_kegiatan_url?: string | null;
  tanggal_terbit_skt?: string | null;
  tanggal_berakhir_skt?: string | null;
}

export async function saveMajelisTaklimMaster(input: SaveMajelisMasterInput): Promise<{
  success: boolean;
  data: MajelisTaklimItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nomor_skt?.trim() || !input.nama_majelis_taklim?.trim()) {
    return {
      success: false,
      data: null,
      error: 'Nomor SKT dan Nama Majelis Taklim wajib diisi.',
    };
  }

  const tglTerbit = toDateOnly(input.tanggal_terbit_skt);
  const tglBerakhir =
    toDateOnly(input.tanggal_berakhir_skt) || (tglTerbit ? addFiveYears(tglTerbit) : null);

  const payload: Record<string, any> = {
    nomor_skt: input.nomor_skt.trim(),
    nama_majelis_taklim: input.nama_majelis_taklim.trim(),
    ketua_pimpinan: input.ketua_pimpinan?.trim() || null,
    tahun_berdiri: input.tahun_berdiri ? Number(input.tahun_berdiri) : null,
    kecamatan: input.kecamatan?.trim() || null,
    kelurahan: input.kelurahan?.trim() || null,
    alamat: input.alamat?.trim() || null,
    telepon_pengurus: input.telepon_pengurus?.trim() || null,
    email: input.email?.trim() || null,
    jumlah_jamaah_fix:
      input.jumlah_jamaah_fix !== undefined && input.jumlah_jamaah_fix !== null
        ? Number(input.jumlah_jamaah_fix)
        : null,
    jumlah_pengurus:
      input.jumlah_pengurus !== undefined && input.jumlah_pengurus !== null
        ? Number(input.jumlah_pengurus)
        : 0,
    afiliasi: input.afiliasi?.trim() || null,
    sk_pengurus_url: input.sk_pengurus_url?.trim() || null,
    foto_kegiatan_url: input.foto_kegiatan_url?.trim() || null,
    tanggal_terbit_skt: tglTerbit,
    tanggal_berakhir_skt: tglBerakhir,
    updated_at: new Date().toISOString(),
  };

  try {
    const run = async (data: Record<string, any>) =>
      input.id
        ? await supabaseAdmin
            .from('majelis_taklim')
            .update(data)
            .eq('id', input.id)
            .select('*')
            .single()
        : await supabaseAdmin.from('majelis_taklim').insert(data).select('*').single();

    let res = await run(payload);
    // Fallback aman jika kolom tanggal_terbit_skt / tanggal_berakhir_skt belum ditambahkan di DB
    if (
      res.error &&
      (String(res.error.message || '').includes('tanggal_terbit_skt') ||
        String(res.error.message || '').includes('tanggal_berakhir_skt'))
    ) {
      delete payload.tanggal_terbit_skt;
      delete payload.tanggal_berakhir_skt;
      res = await run(payload);
    }

    if (res.error) return { success: false, data: null, error: res.error.message };
    revalidatePath('/admin/kebimasislaman/majelis-taklim');
    return { success: true, data: normalizeMasterRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan data.' };
  }
}

export async function deleteMajelisTaklimMaster(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdminBimas();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('majelis_taklim').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/majelis-taklim');
  return { success: true, error: null };
}

export interface SaveLayananMtInput {
  id?: string;
  jenis_layanan: JenisLayananMt;
  majelis_id?: string | null;
  nama_majelis_taklim: string;
  ketua_pimpinan?: string | null;
  tahun_berdiri?: number | null;
  kecamatan?: string | null;
  kelurahan?: string | null;
  alamat?: string | null;
  jumlah_jamaah_fix?: number | null;
  nomor_skt_lama?: string | null;
  tanggal_berakhir_lama?: string | null;
  nama_pemohon?: string | null;
  nomor_surat_permohonan?: string | null;
  tanggal_surat_permohonan?: string | null;
  tanggal_berkas_lengkap?: string | null;
  nomor_tiket_ptsp?: string | null;
  file_surat_permohonan_url?: string | null;
  file_surat_permohonan_name?: string | null;
  persyaratan_checklist?: SyaratChecklistItem[];
  file_simpenais_url?: string | null;
  file_simpenais_name?: string | null;
  nomor_skt_baru?: string | null;
  nomor_surat_keluar?: string | null;
  tanggal_terbit_skt?: string | null;
  tanggal_berakhir_skt?: string | null;
  unit_key_penerbit?: string | null;
  pejabat_nama?: string | null;
  pejabat_nip?: string | null;
  pejabat_jabatan?: string | null;
  status_pejabat?: StatusPejabatTtd;
  file_final_url?: string | null;
  file_final_name?: string | null;
  status: StatusLayananMt;
  catatan?: string | null;
  pj_nama?: string | null;
  pj_nip?: string | null;
  kasi_nama?: string | null;
  kasi_nip?: string | null;
}

export async function saveLayananMajelisTaklim(input: SaveLayananMtInput): Promise<{
  success: boolean;
  data: LayananMajelisTaklimItem | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, data: null, error: auth.error };

  if (!input.nama_majelis_taklim?.trim()) {
    return { success: false, data: null, error: 'Nama Majelis Taklim wajib diisi.' };
  }

  const tglTerbit = toDateOnly(input.tanggal_terbit_skt);
  const tglBerakhir =
    toDateOnly(input.tanggal_berakhir_skt) || (tglTerbit ? addFiveYears(tglTerbit) : null);

  const payload = {
    jenis_layanan: input.jenis_layanan === 'PERPANJANGAN' ? 'PERPANJANGAN' : 'SKT_BARU',
    majelis_id: input.majelis_id?.trim() || null,
    nama_majelis_taklim: input.nama_majelis_taklim.trim(),
    ketua_pimpinan: input.ketua_pimpinan?.trim() || null,
    tahun_berdiri: input.tahun_berdiri ? Number(input.tahun_berdiri) : null,
    kecamatan: input.kecamatan?.trim() || null,
    kelurahan: input.kelurahan?.trim() || null,
    alamat: input.alamat?.trim() || null,
    jumlah_jamaah_fix:
      input.jumlah_jamaah_fix !== undefined && input.jumlah_jamaah_fix !== null
        ? Number(input.jumlah_jamaah_fix)
        : null,
    nomor_skt_lama: input.nomor_skt_lama?.trim() || null,
    tanggal_berakhir_lama: toDateOnly(input.tanggal_berakhir_lama),
    nama_pemohon: input.nama_pemohon?.trim() || null,
    nomor_surat_permohonan: input.nomor_surat_permohonan?.trim() || null,
    tanggal_surat_permohonan: toDateOnly(input.tanggal_surat_permohonan),
    tanggal_berkas_lengkap: toDateOnly(input.tanggal_berkas_lengkap),
    nomor_tiket_ptsp: input.nomor_tiket_ptsp?.trim() || null,
    file_surat_permohonan_url: input.file_surat_permohonan_url || null,
    file_surat_permohonan_name: input.file_surat_permohonan_name || null,
    persyaratan_checklist: Array.isArray(input.persyaratan_checklist)
      ? input.persyaratan_checklist
      : [],
    file_simpenais_url: input.file_simpenais_url || null,
    file_simpenais_name: input.file_simpenais_name || null,
    nomor_skt_baru: input.nomor_skt_baru?.trim() || null,
    nomor_surat_keluar: input.nomor_surat_keluar?.trim() || null,
    tanggal_terbit_skt: tglTerbit,
    tanggal_berakhir_skt: tglBerakhir,
    unit_key_penerbit: input.unit_key_penerbit?.trim() || null,
    pejabat_nama: input.pejabat_nama?.trim() || null,
    pejabat_nip: input.pejabat_nip?.trim() || null,
    pejabat_jabatan: input.pejabat_jabatan?.trim() || null,
    status_pejabat:
      input.status_pejabat === 'Plt.' || input.status_pejabat === 'Plh.'
        ? input.status_pejabat
        : 'Definitif',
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
    const res = input.id
      ? await supabaseAdmin
          .from('layanan_majelis_taklim')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single()
      : await supabaseAdmin
          .from('layanan_majelis_taklim')
          .insert({
            ...payload,
            created_by: auth.user.id,
            created_at: new Date().toISOString(),
          })
          .select('*')
          .single();

    if (res.error) {
      if (isMissingTable(res.error, 'layanan_majelis_taklim')) {
        return {
          success: false,
          data: null,
          error:
            'Tabel layanan_majelis_taklim belum dibuat. Jalankan docs/sql/layanan_majelis_taklim.sql pada Supabase SQL Editor.',
        };
      }
      return { success: false, data: null, error: res.error.message };
    }

    // Jika layanan selesai & terhubung ke master majelis_id, sinkronkan masa berlaku (+5 thn)
    if (res.data?.status === 'Selesai' && res.data?.majelis_id && tglTerbit) {
      await supabaseAdmin
        .from('majelis_taklim')
        .update({
          ...(input.nomor_skt_baru?.trim() ? { nomor_skt: input.nomor_skt_baru.trim() } : {}),
          tanggal_terbit_skt: tglTerbit,
          tanggal_berakhir_skt: tglBerakhir,
          updated_at: new Date().toISOString(),
        })
        .eq('id', res.data.majelis_id);
    }

    revalidatePath('/admin/kebimasislaman/majelis-taklim');
    revalidatePath('/admin/kebimasislaman/laporan');
    return { success: true, data: normalizeLayananRow(res.data), error: null };
  } catch (err: any) {
    return { success: false, data: null, error: err?.message || 'Gagal menyimpan layanan.' };
  }
}

export async function deleteLayananMajelisTaklim(id: string): Promise<{
  success: boolean;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  const { error } = await supabaseAdmin.from('layanan_majelis_taklim').delete().eq('id', id);
  if (error) return { success: false, error: error.message };
  revalidatePath('/admin/kebimasislaman/majelis-taklim');
  revalidatePath('/admin/kebimasislaman/laporan');
  return { success: true, error: null };
}
