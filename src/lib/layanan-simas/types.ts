export type JenisSuratSimas = 'SURAT_KETERANGAN' | 'REKOMENDASI';

export type StatusSuratSimas = 'Draft' | 'Menunggu TTD' | 'Selesai' | 'Dibatalkan';

export interface LayananSuratSimasItem {
  id: string;
  jenis_surat: JenisSuratSimas;
  masjid_id: string | null;
  id_masjid_simas: string | null;
  nama_masjid: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  tipologi: string | null;
  kecamatan: string | null;
  alamat: string | null;
  file_simas_url: string | null;
  file_simas_name: string | null;
  nomor_surat_keluar: string | null;
  tanggal_surat_keluar: string | null; // YYYY-MM-DD
  pejabat_nama: string | null;
  pejabat_nip: string | null;
  pejabat_jabatan: string | null;
  peruntukan_rekomendasi: string | null;
  file_final_url: string | null;
  file_final_name: string | null;
  status: StatusSuratSimas;
  catatan: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface MasjidPickerItem {
  id: string;
  id_masjid_simas: string;
  nama_masjid: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  tipologi: string;
  kecamatan: string;
  alamat: string;
}

export interface PejabatTtdOption {
  id: string;
  label: string;
  nama: string;
  nip: string;
  jabatan: string;
}

export interface ProfilKantorSimas {
  nama_kantor: string;
  alamat: string;
  kop_baris_1: string;
  kop_baris_2: string;
  kop_baris_3: string;
  kop_baris_4: string;
  logo_url: string;
}

export interface LayananSimasPageData {
  items: LayananSuratSimasItem[];
  masjidOptions: MasjidPickerItem[];
  pejabatOptions: PejabatTtdOption[];
  kasiBimas: { nama: string; nip: string; jabatan: string };
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  profilKantor: ProfilKantorSimas;
  currentUser: { nama: string; nip: string };
  needsMigration?: boolean;
}

export const DEFAULT_PERUNTUKAN_REKOMENDASI =
  'Untuk dapat mengajukan permohonan dan menerima bantuan dana dari Pemerintah Pusat / Pemerintah Daerah, dalam rangka meningkatkan kualitas sarana dan prasarana rumah ibadah bagi masyarakat muslim disekitarnya.';

export const JENIS_SURAT_OPTIONS: Array<{
  value: JenisSuratSimas;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'SURAT_KETERANGAN',
    label: 'Surat Keterangan Terdaftar (Masjid / Mushalla)',
    shortLabel: 'Surat Keterangan',
  },
  {
    value: 'REKOMENDASI',
    label: 'Surat Rekomendasi (Bantuan / Kebutuhan Masjid & Mushalla)',
    shortLabel: 'Rekomendasi',
  },
];

export const STATUS_SURAT_OPTIONS: StatusSuratSimas[] = [
  'Draft',
  'Menunggu TTD',
  'Selesai',
  'Dibatalkan',
];

export function getJenisSuratLabel(jenis: string | null | undefined): string {
  return jenis === 'REKOMENDASI' ? 'Surat Rekomendasi' : 'Surat Keterangan Terdaftar';
}

export function getJenisSuratBadgeClass(jenis: string | null | undefined): string {
  return jenis === 'REKOMENDASI'
    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
    : 'bg-teal-50 text-teal-700 border-teal-200';
}

export function getStatusSuratBadgeClass(status: string): string {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Menunggu TTD':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Dibatalkan':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}
