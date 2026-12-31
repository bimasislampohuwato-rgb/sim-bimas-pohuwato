'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_KOP_STYLE,
  normalizeKopStyle,
  type KopStyleConfig,
  type ProfilKantorSimas,
} from '@/lib/layanan-simas/types';
import {
  LAYANAN_LAPORAN_META,
  hitungHariKerja,
  type LaporanPeriodikPageData,
  type LaporanPeriodikRow,
} from '@/lib/laporan/types';

function extractKecamatanName(kuaWilayah: string | null | undefined): string {
  return String(kuaWilayah || '')
    .toLowerCase()
    .replace(/^kua\s+/i, '')
    .replace(/^kecamatan\s+/i, '')
    .replace(/^kec\.\s*/i, '')
    .trim();
}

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

export async function getLaporanPeriodikData(): Promise<{
  data: LaporanPeriodikPageData | null;
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { data: null, error: auth.error };
  }

  const isSuperAdmin = Boolean(auth.user.isSuperAdmin);
  const isAdminBimas = Boolean(auth.user.isAdminBimas);
  const isKuaOnly = !isAdminBimas && Boolean(auth.user.kuaWilayah);
  const kuaKecNorm = extractKecamatanName(auth.user.kuaWilayah);
  const warnings: string[] = [];

  try {
    const [
      simasRes,
      rohaniwanRes,
      kiblatRes,
      mtRes,
      pkRes,
      profilRes,
      logoRes,
      kopStyleRes,
      pejabatUtamaRes,
      refPejabatRes,
      userProfRes,
    ] = await Promise.all([
      supabaseAdmin
        .from('layanan_surat_simas')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('layanan_rohaniwan')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('masjid_arah_kiblat')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('layanan_majelis_taklim')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('layanan_pengukuran_kiblat')
        .select('*')
        .order('created_at', { ascending: false }),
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

    const rows: LaporanPeriodikRow[] = [];

    // 1. Surat Keterangan & Rekomendasi (SIMAS)
    if (simasRes.error) {
      if (isMissingTable(simasRes.error, 'layanan_surat_simas')) {
        warnings.push('Tabel layanan_surat_simas belum dibuat di database.');
      } else {
        throw simasRes.error;
      }
    } else {
      for (const r of simasRes.data || []) {
        if (!isSuperAdmin && r.created_by !== auth.user.id) continue;
        const layananKey =
          r.jenis_surat === 'REKOMENDASI' ? 'REKOMENDASI' : 'SURAT_KETERANGAN';
        const meta = LAYANAN_LAPORAN_META[layananKey];
        const tglPermohonan =
          toDateOnly(r.tanggal_berkas_lengkap) ||
          toDateOnly(r.tanggal_surat_permohonan) ||
          toDateOnly(r.created_at);
        const tglSuratKeluar = toDateOnly(r.tanggal_surat_keluar);
        const isSelesai = r.status === 'Selesai';
        const tglSelesai = isSelesai ? tglSuratKeluar || toDateOnly(r.updated_at) : null;
        const tglAcuan =
          toDateOnly(r.tanggal_surat_permohonan) ||
          tglSuratKeluar ||
          toDateOnly(r.created_at) ||
          new Date().toISOString().slice(0, 10);

        const slaHK =
          isSelesai && tglPermohonan && tglSelesai
            ? hitungHariKerja(tglPermohonan, tglSelesai)
            : null;

        rows.push({
          id: `simas_${r.id}`,
          layananKey,
          layananLabel: meta.label,
          tanggalAcuan: tglAcuan,
          tanggalPermohonan: toDateOnly(r.tanggal_surat_permohonan) || tglPermohonan,
          tanggalSelesai: tglSelesai,
          pemohonAtauObjek: String(r.nama_masjid || r.nama_pemohon || '-'),
          detailSingkat: [
            r.jenis_lembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid',
            r.id_masjid_simas ? `ID: ${r.id_masjid_simas}` : null,
            r.nama_pemohon ? `Pemohon: ${r.nama_pemohon}` : null,
          ]
            .filter(Boolean)
            .join(' • '),
          nomorDokumen: r.nomor_surat_keluar || r.nomor_surat_permohonan || null,
          kecamatan: r.kecamatan || null,
          status: String(r.status || 'Draft'),
          isSelesai,
          slaHariKerja: slaHK,
          targetSlaHK: meta.targetSlaHK,
          tepatWaktu: slaHK === null ? null : slaHK <= meta.targetSlaHK,
          petugasAtauPejabat: r.pejabat_nama || null,
        });
      }
    }

    // 2. Layanan Rohaniwan & Pembaca Doa
    if (rohaniwanRes.error) {
      if (isMissingTable(rohaniwanRes.error, 'layanan_rohaniwan')) {
        warnings.push('Tabel layanan_rohaniwan belum dibuat di database.');
      } else {
        throw rohaniwanRes.error;
      }
    } else {
      for (const r of rohaniwanRes.data || []) {
        if (!isSuperAdmin && r.created_by !== auth.user.id) continue;
        const meta = LAYANAN_LAPORAN_META.ROHANIWAN;
        const tglPermohonan = toDateOnly(r.tanggal_surat_permohonan) || toDateOnly(r.created_at);
        const tglKegiatan = toDateOnly(r.tanggal_kegiatan);
        const isSelesai = r.status === 'Selesai';
        const tglSelesai = isSelesai ? tglKegiatan || toDateOnly(r.updated_at) : null;
        const tglAcuan =
          tglPermohonan ||
          tglKegiatan ||
          toDateOnly(r.created_at) ||
          new Date().toISOString().slice(0, 10);

        const petugasNames = Array.isArray(r.petugas_list)
          ? r.petugas_list
              .map((p: any) => String(p?.nama_lengkap || '').trim())
              .filter(Boolean)
              .join(', ')
          : '';

        const slaHK =
          isSelesai && tglPermohonan && tglSelesai
            ? hitungHariKerja(tglPermohonan, tglSelesai)
            : null;

        rows.push({
          id: `roh_${r.id}`,
          layananKey: 'ROHANIWAN',
          layananLabel: meta.label,
          tanggalAcuan: tglAcuan,
          tanggalPermohonan: tglPermohonan,
          tanggalSelesai: tglSelesai,
          pemohonAtauObjek: String(r.instansi_pemohon || '-'),
          detailSingkat: [r.nama_kegiatan, r.tempat_kegiatan].filter(Boolean).join(' — '),
          nomorDokumen: r.nomor_surat_permohonan || null,
          kecamatan: null,
          status: String(r.status || 'Menunggu'),
          isSelesai,
          slaHariKerja: slaHK,
          targetSlaHK: meta.targetSlaHK,
          tepatWaktu: slaHK === null ? null : slaHK <= meta.targetSlaHK,
          petugasAtauPejabat: petugasNames || r.pj_nama || null,
        });
      }
    }

    // 3. Pengukuran Arah Kiblat
    if (kiblatRes.error) {
      if (isMissingTable(kiblatRes.error, 'masjid_arah_kiblat')) {
        warnings.push('Tabel masjid_arah_kiblat belum dibuat di database.');
      } else {
        throw kiblatRes.error;
      }
    } else {
      for (const r of kiblatRes.data || []) {
        if (isKuaOnly && kuaKecNorm) {
          const kec = String(r.kecamatan || '').toLowerCase();
          if (!kec.includes(kuaKecNorm)) continue;
        }
        const meta = LAYANAN_LAPORAN_META.ARAH_KIBLAT;
        const tglUkur = toDateOnly(r.tanggal_pengukuran) || toDateOnly(r.created_at);
        const tglTerbit = toDateOnly(r.tanggal_terbit_sertifikat);
        const hasFinal = Boolean(r.file_sertifikat_final_url);
        const isTteApproved = r.tte_status === 'DISETUJUI_INTERNAL';
        const isSelesai = hasFinal || isTteApproved || Boolean(tglTerbit);
        const statusLabel = hasFinal
          ? 'Sertifikat Final'
          : isTteApproved
            ? 'TTE Disetujui'
            : r.nomor_register
              ? 'Menunggu TTE'
              : 'Menunggu Register';

        const tglSelesai = isSelesai ? tglTerbit || toDateOnly(r.tte_approved_at) || tglUkur : null;
        const tglAcuan =
          tglUkur || tglTerbit || toDateOnly(r.created_at) || new Date().toISOString().slice(0, 10);

        const slaHK =
          isSelesai && tglUkur && tglSelesai ? hitungHariKerja(tglUkur, tglSelesai) : null;

        rows.push({
          id: `kib_${r.id}`,
          layananKey: 'ARAH_KIBLAT',
          layananLabel: meta.label,
          tanggalAcuan: tglAcuan,
          tanggalPermohonan: tglUkur,
          tanggalSelesai: tglSelesai,
          pemohonAtauObjek: String(r.nama_masjid || '-'),
          detailSingkat: [
            r.id_masjid_simas ? `ID: ${r.id_masjid_simas}` : null,
            r.penyimpangan !== null && r.penyimpangan !== undefined
              ? `Penyimpangan: ${Number(r.penyimpangan).toFixed(2)}°`
              : null,
          ]
            .filter(Boolean)
            .join(' • '),
          nomorDokumen: r.nomor_register || r.kode_verifikasi || null,
          kecamatan: r.kecamatan || null,
          status: statusLabel,
          isSelesai,
          slaHariKerja: slaHK,
          targetSlaHK: meta.targetSlaHK,
          tepatWaktu: slaHK === null ? null : slaHK <= meta.targetSlaHK,
          petugasAtauPejabat: r.tte_pejabat_nama || null,
        });
      }
    }

    // 4. SKT Majelis Taklim Baru & Perpanjangan
    if (mtRes.error) {
      if (isMissingTable(mtRes.error, 'layanan_majelis_taklim')) {
        warnings.push('Tabel layanan_majelis_taklim belum dibuat di database.');
      } else {
        throw mtRes.error;
      }
    } else {
      for (const r of mtRes.data || []) {
        if (!isSuperAdmin && r.created_by !== auth.user.id) continue;
        const layananKey =
          r.jenis_layanan === 'PERPANJANGAN' ? 'SKT_MT_PERPANJANGAN' : 'SKT_MT_BARU';
        const meta = LAYANAN_LAPORAN_META[layananKey];
        const tglPermohonan =
          toDateOnly(r.tanggal_berkas_lengkap) ||
          toDateOnly(r.tanggal_surat_permohonan) ||
          toDateOnly(r.created_at);
        const tglTerbit = toDateOnly(r.tanggal_terbit_skt);
        const isSelesai = r.status === 'Selesai';
        const tglSelesai = isSelesai ? tglTerbit || toDateOnly(r.updated_at) : null;
        const tglAcuan =
          toDateOnly(r.tanggal_surat_permohonan) ||
          tglTerbit ||
          toDateOnly(r.created_at) ||
          new Date().toISOString().slice(0, 10);

        const slaHK =
          isSelesai && tglPermohonan && tglSelesai
            ? hitungHariKerja(tglPermohonan, tglSelesai)
            : null;

        rows.push({
          id: `mt_${r.id}`,
          layananKey,
          layananLabel: meta.label,
          tanggalAcuan: tglAcuan,
          tanggalPermohonan: toDateOnly(r.tanggal_surat_permohonan) || tglPermohonan,
          tanggalSelesai: tglSelesai,
          pemohonAtauObjek: String(r.nama_majelis_taklim || r.nama_pemohon || '-'),
          detailSingkat: [
            r.ketua_pimpinan ? `Ketua: ${r.ketua_pimpinan}` : null,
            r.kecamatan ? `Kec. ${r.kecamatan}` : null,
          ]
            .filter(Boolean)
            .join(' • '),
          nomorDokumen: r.nomor_skt_baru || r.nomor_surat_keluar || r.nomor_surat_permohonan || null,
          kecamatan: r.kecamatan || null,
          status: String(r.status || 'Draft'),
          isSelesai,
          slaHariKerja: slaHK,
          targetSlaHK: meta.targetSlaHK,
          tepatWaktu: slaHK === null ? null : slaHK <= meta.targetSlaHK,
          petugasAtauPejabat: r.pejabat_nama || null,
        });
      }
    }

    // 5. Permohonan Pengukuran Arah Kiblat (Masjid Baru)
    if (pkRes.error) {
      if (isMissingTable(pkRes.error, 'layanan_pengukuran_kiblat')) {
        warnings.push('Tabel layanan_pengukuran_kiblat belum dibuat di database.');
      } else {
        throw pkRes.error;
      }
    } else {
      for (const r of pkRes.data || []) {
        if (!isSuperAdmin && r.created_by !== auth.user.id) continue;
        const meta = LAYANAN_LAPORAN_META.PENGUKURAN_KIBLAT_BARU;
        const tglPermohonan =
          toDateOnly(r.tanggal_berkas_lengkap) ||
          toDateOnly(r.tanggal_surat_permohonan) ||
          toDateOnly(r.created_at);
        const tglTerbit = toDateOnly(r.tanggal_terbit_sertifikat) || toDateOnly(r.tanggal_pengukuran);
        const isSelesai = r.status === 'Selesai';
        const tglSelesai = isSelesai ? tglTerbit || toDateOnly(r.updated_at) : null;
        const tglAcuan =
          toDateOnly(r.tanggal_surat_permohonan) ||
          toDateOnly(r.tanggal_pengukuran) ||
          toDateOnly(r.created_at) ||
          new Date().toISOString().slice(0, 10);

        const slaHK =
          isSelesai && tglPermohonan && tglSelesai
            ? hitungHariKerja(tglPermohonan, tglSelesai)
            : null;

        rows.push({
          id: `pk_${r.id}`,
          layananKey: 'PENGUKURAN_KIBLAT_BARU',
          layananLabel: meta.label,
          tanggalAcuan: tglAcuan,
          tanggalPermohonan: toDateOnly(r.tanggal_surat_permohonan) || tglPermohonan,
          tanggalSelesai: tglSelesai,
          pemohonAtauObjek: String(r.nama_masjid || '-'),
          detailSingkat: [
            r.jenis_lembaga === 'MUSHALLA' ? 'Mushalla Baru' : 'Masjid Baru',
            r.kecamatan ? `Kec. ${r.kecamatan}` : null,
            r.azimut_kiblat !== null && r.azimut_kiblat !== undefined
              ? `Kiblat: ${r.azimut_kiblat}°`
              : null,
          ]
            .filter(Boolean)
            .join(' • '),
          nomorDokumen: r.nomor_register || r.nomor_surat_permohonan || null,
          kecamatan: r.kecamatan || null,
          status: String(r.status || 'Menunggu Pengukuran'),
          isSelesai,
          slaHariKerja: slaHK,
          targetSlaHK: meta.targetSlaHK,
          tepatWaktu: slaHK === null ? null : slaHK <= meta.targetSlaHK,
          petugasAtauPejabat: r.petugas_pengukur || r.pejabat_nama || null,
        });
      }
    }

    // Urutkan terbaru dulu
    rows.sort((a, b) => b.tanggalAcuan.localeCompare(a.tanggalAcuan));

    // Profil Kantor + Kop Style + Logo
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

    const matchUnitRow = isKuaOnly && kuaKecNorm
      ? pkRows.find(
          (p: any) =>
            p.jenis_unit === 'kua' &&
            (String(p.nama_kantor || '').toLowerCase().includes(kuaKecNorm) ||
              String(p.unit_key || '').toLowerCase().includes(kuaKecNorm))
        )
      : pkRows.find(
          (p: any) =>
            p.jenis_unit === 'kantor_kemenag' || p.unit_key === 'kantor_kemenag_pohuwato'
        );

    const activeUnitKey = String(matchUnitRow?.unit_key || 'kantor_kemenag_pohuwato');
    const activeKopStyle =
      kopStyleMap[activeUnitKey] || kopStyleMap['kantor_kemenag_pohuwato'] || DEFAULT_KOP_STYLE;

    const profilKantor: ProfilKantorSimas = matchUnitRow
      ? {
          unit_key: activeUnitKey,
          jenis_unit: matchUnitRow.jenis_unit === 'kua' ? 'kua' : 'kantor_kemenag',
          nama_kantor: String(
            matchUnitRow.nama_kantor || 'Kantor Kementerian Agama Kabupaten Pohuwato'
          ),
          alamat: String(matchUnitRow.alamat || ''),
          kop_baris_1: String(matchUnitRow.kop_baris_1 || 'KEMENTERIAN AGAMA REPUBLIK INDONESIA'),
          kop_baris_2: String(
            matchUnitRow.kop_baris_2 || 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO'
          ),
          kop_baris_3: String(matchUnitRow.kop_baris_3 || 'SEKSI BIMBINGAN MASYARAKAT ISLAM'),
          kop_baris_4: String(matchUnitRow.kop_baris_4 || matchUnitRow.alamat || ''),
          logo_url: logoUrl,
          pimpinan: String(matchUnitRow.pimpinan || ''),
          nama_pimpinan: String(matchUnitRow.nama_pimpinan || ''),
          nip_pimpinan: String(matchUnitRow.nip_pimpinan || ''),
          kop_style: activeKopStyle,
        }
      : {
          unit_key: 'kantor_kemenag_pohuwato',
          jenis_unit: 'kantor_kemenag',
          nama_kantor: 'Kantor Kementerian Agama Kabupaten Pohuwato',
          alamat: 'Jl. Trans Sulawesi, Kec. Marisa, Kab. Pohuwato',
          kop_baris_1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
          kop_baris_2: 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
          kop_baris_3: 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
          kop_baris_4: 'Jl. Trans Sulawesi, Kec. Marisa, Kabupaten Pohuwato, Gorontalo',
          logo_url: logoUrl,
          kop_style: activeKopStyle,
        };

    // Daftar Pejabat & Kasi Bimas
    const utamaRows = pejabatUtamaRes.data || [];
    const kasiRow = utamaRows.find((r: any) => {
      const t = `${r.kode_jabatan || ''} ${r.nama_jabatan || ''}`.toLowerCase();
      return t.includes('kasi_bimas') || t.includes('kasi bimas') || t.includes('kepala seksi bimas');
    });
    const refRows = !refPejabatRes.error && Array.isArray(refPejabatRes.data) ? refPejabatRes.data : [];
    const kasiRef =
      refRows.find((r: any) => r.kategori === 'KEPALA_SEKSI' && r.is_default) ||
      refRows.find((r: any) => r.kategori === 'KEPALA_SEKSI') ||
      null;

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

    const pejabatOptions: Array<{ id: string; nama: string; nip: string; jabatan: string }> = [];
    for (const r of refRows) {
      if (!r.nama_lengkap) continue;
      pejabatOptions.push({
        id: `ref_${r.id}`,
        nama: String(r.nama_lengkap).trim(),
        nip: String(r.nip || '').trim(),
        jabatan: String(r.jabatan || '').trim(),
      });
    }
    for (const r of utamaRows) {
      if (!r.nama_pegawai) continue;
      pejabatOptions.push({
        id: `utama_${r.id}`,
        nama: String(r.nama_pegawai).trim(),
        nip: String(r.nip_pegawai || '').trim(),
        jabatan: String(r.nama_jabatan || '').trim(),
      });
    }

    const scopeLabel = isSuperAdmin
      ? 'Semua Akun & Unit Kerja (Super Admin)'
      : isAdminBimas
        ? 'Admin Bimas Islam'
        : auth.user.kuaWilayah || 'Admin KUA';

    return {
      data: {
        rows,
        profilKantor,
        kopStyle: activeKopStyle,
        kasiBimas,
        pejabatOptions,
        currentUser: {
          nama: String(userProfRes.data?.nama_lengkap || '').trim(),
          nip: String(userProfRes.data?.nip || '').trim(),
        },
        scopeLabel,
        warnings,
      },
      error: null,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Gagal memuat data laporan periodik.',
    };
  }
}
