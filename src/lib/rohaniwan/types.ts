export type JenisLayananRohaniwan =
  | 'ROHANIWAN'
  | 'PEMBACA_DOA'
  | 'ROHANIWAN_DAN_PEMBACA_DOA';

export type StatusLayananRohaniwan =
  | 'Menunggu'
  | 'Diproses'
  | 'Selesai'
  | 'Dibatalkan';

export type PeranPetugas =
  | 'Rohaniwan'
  | 'Pembaca Doa'
  | 'Rohaniwan & Pembaca Doa';

export interface PetugasRohaniwan {
  id: string;
  pegawai_id?: string | null;
  peran: PeranPetugas;
  nama_lengkap: string;
  nip: string;
  pangkat_gol: string;
  jabatan: string;
}

export interface FotoKegiatanItem {
  url: string;
  name?: string;
  caption?: string;
}

export interface LayananRohaniwanItem {
  id: string;
  jenis_layanan: JenisLayananRohaniwan;
  instansi_pemohon: string;
  nomor_surat_permohonan: string;
  tanggal_surat_permohonan: string; // YYYY-MM-DD
  nama_kegiatan: string;
  tanggal_kegiatan: string; // YYYY-MM-DD
  waktu_kegiatan: string;
  tempat_kegiatan: string;
  file_surat_permohonan_url: string | null;
  file_surat_permohonan_name: string | null;
  petugas_list: PetugasRohaniwan[];
  file_surat_tugas_url: string | null;
  file_surat_tugas_name: string | null;
  foto_kegiatan_urls: FotoKegiatanItem[];
  status: StatusLayananRohaniwan;
  catatan: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  pj_jabatan?: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  kasi_jabatan?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type KategoriPejabatRohaniwan = 'KEPALA_SEKSI' | 'PENANGGUNG_JAWAB';

export interface RohaniwanPejabatItem {
  id: string;
  kategori: KategoriPejabatRohaniwan;
  pegawai_id: string | null;
  nama_lengkap: string;
  nip: string;
  jabatan: string;
  is_default: boolean;
  is_active: boolean;
}

export interface RohaniwanDaftarPetugasItem {
  id: string;
  pegawai_id: string;
  nama_lengkap: string;
  nip: string;
  pangkat_gol: string;
  jabatan: string;
  peran_default: PeranPetugas;
  is_active: boolean;
}

export interface PegawaiPickerItem {
  id: string;
  nama_lengkap: string;
  nip: string;
  pangkat_gol: string;
  jabatan: string;
}

export interface PejabatSigner {
  nama: string;
  nip: string;
  jabatan: string;
}

export interface ProfilKantorKop {
  nama_kantor: string;
  alamat: string;
  kop_baris_1: string;
  kop_baris_2: string;
  kop_baris_3: string;
  kop_baris_4: string;
  logo_url: string;
}

export interface RohaniwanPageData {
  items: LayananRohaniwanItem[];
  pegawaiOptions: PegawaiPickerItem[];
  daftarPetugasList: RohaniwanDaftarPetugasItem[];
  pejabatList: RohaniwanPejabatItem[];
  kasiBimas: PejabatSigner;
  profilKantor: ProfilKantorKop;
  currentUser: {
    nama: string;
    nip: string;
  };
  needsMigration?: boolean;
  needsMasterMigration?: boolean;
}

export const JENIS_LAYANAN_OPTIONS: Array<{
  value: JenisLayananRohaniwan;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'ROHANIWAN',
    label: 'Rohaniwan (Pengambilan Sumpah / Pelantikan)',
    shortLabel: 'Rohaniwan',
  },
  {
    value: 'PEMBACA_DOA',
    label: 'Pembaca Doa',
    shortLabel: 'Pembaca Doa',
  },
  {
    value: 'ROHANIWAN_DAN_PEMBACA_DOA',
    label: 'Rohaniwan & Pembaca Doa',
    shortLabel: 'Rohaniwan & Doa',
  },
];

export const STATUS_LAYANAN_OPTIONS: StatusLayananRohaniwan[] = [
  'Menunggu',
  'Diproses',
  'Selesai',
  'Dibatalkan',
];

export const PERAN_PETUGAS_OPTIONS: PeranPetugas[] = [
  'Rohaniwan',
  'Pembaca Doa',
  'Rohaniwan & Pembaca Doa',
];

export function getJenisLayananLabel(val: string | null | undefined): string {
  const found = JENIS_LAYANAN_OPTIONS.find((item) => item.value === val);
  return found ? found.shortLabel : 'Rohaniwan & Doa';
}

export function getJenisLayananLongLabel(val: string | null | undefined): string {
  const found = JENIS_LAYANAN_OPTIONS.find((item) => item.value === val);
  return found ? found.label : 'Rohaniwan & Pembaca Doa';
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Diproses':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Dibatalkan':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}

export function getJenisBadgeClass(jenis: string): string {
  switch (jenis) {
    case 'ROHANIWAN':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case 'PEMBACA_DOA':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_INDO = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatTanggalIndo(dateStr: string | null | undefined, withDay = false): string {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return dateStr;
  const d = new Date(year, month - 1, day);
  const base = `${day} ${BULAN_INDO[month - 1] || ''} ${year}`;
  if (withDay) {
    return `${HARI_INDO[d.getDay()]}, ${base}`;
  }
  return base;
}

export function createEmptyPetugas(defaultPeran: PeranPetugas = 'Rohaniwan'): PetugasRohaniwan {
  return {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ptg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    pegawai_id: null,
    peran: defaultPeran,
    nama_lengkap: '',
    nip: '',
    pangkat_gol: '',
    jabatan: '',
  };
}
