import type {
  PejabatTtdOption,
  ProfilKantorSimas,
  StatusPejabatTtd,
  SyaratChecklistItem,
} from '@/lib/layanan-simas/types';

export type StatusPengukuranKiblat =
  | 'Menunggu Pengukuran'
  | 'Sudah Diukur'
  | 'Menunggu TTE'
  | 'Selesai'
  | 'Dibatalkan';

export const STATUS_PENGUKURAN_KIBLAT_OPTIONS: StatusPengukuranKiblat[] = [
  'Menunggu Pengukuran',
  'Sudah Diukur',
  'Menunggu TTE',
  'Selesai',
  'Dibatalkan',
];

export interface PengukuranKiblatItem {
  id: string;
  nama_masjid: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  kecamatan: string | null;
  desa_kelurahan: string | null;
  alamat: string | null;
  nama_pemohon: string | null;
  no_hp_pemohon: string | null;
  nomor_surat_permohonan: string | null;
  tanggal_surat_permohonan: string | null;
  tanggal_berkas_lengkap: string | null;
  nomor_tiket_ptsp: string | null;
  file_surat_permohonan_url: string | null;
  file_surat_permohonan_name: string | null;
  persyaratan_checklist: SyaratChecklistItem[];
  latitude: number | null;
  longitude: number | null;
  lintang_utara: string | null;
  bujur_timur: string | null;
  elevasi_tempat: number | null;
  azimut_bangunan: number | null;
  azimut_kiblat: number | null;
  penyimpangan: number | null;
  tanggal_pengukuran: string | null;
  petugas_pengukur: string | null;
  foto_pengukuran_url: string | null;
  foto_pengukuran_name: string | null;
  nomor_register: string | null;
  tanggal_terbit_sertifikat: string | null;
  pejabat_nama: string | null;
  pejabat_nip: string | null;
  pejabat_jabatan: string | null;
  status_pejabat: StatusPejabatTtd;
  file_final_url: string | null;
  file_final_name: string | null;
  status: StatusPengukuranKiblat;
  catatan: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  created_by: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PengukuranKiblatPageData {
  items: PengukuranKiblatItem[];
  kecamatanOptions: string[];
  pejabatOptions: PejabatTtdOption[];
  profilKantor: ProfilKantorSimas;
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  needsMigration: boolean;
}

export function buildDefaultKiblatChecklist(): SyaratChecklistItem[] {
  return [
    {
      key: 'surat_permohonan',
      label: 'Surat Permohonan Pengukuran Arah Kiblat',
      terpenuhi: false,
    },
    {
      key: 'denah_lokasi',
      label: 'Denah Lokasi Pengukuran Arah Kiblat',
      terpenuhi: false,
    },
    {
      key: 'surat_pernyataan',
      label:
        'Surat Pernyataan Persetujuan & belum pernah mendapatkan pengukuran arah kiblat dari pihak lain',
      terpenuhi: false,
    },
  ];
}

export function mergeKiblatChecklist(
  existing?: SyaratChecklistItem[] | null
): SyaratChecklistItem[] {
  const defaults = buildDefaultKiblatChecklist();
  const map = new Map<string, SyaratChecklistItem>();
  if (Array.isArray(existing)) {
    for (const it of existing) {
      if (it && typeof it.key === 'string') map.set(it.key, it);
    }
  }
  return defaults.map((d) => {
    const found = map.get(d.key);
    if (!found) return d;
    return {
      ...d,
      terpenuhi: Boolean(found.terpenuhi),
      file_url: found.file_url || null,
      file_name: found.file_name || null,
    };
  });
}

export function getStatusPengukuranBadge(status: string): string {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Menunggu TTE':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Sudah Diukur':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'Dibatalkan':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}
