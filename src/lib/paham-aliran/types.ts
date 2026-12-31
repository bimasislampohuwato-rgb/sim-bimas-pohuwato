import type { ProfilKantorSimas } from '@/lib/layanan-simas/types';

export type KategoriAliran =
  | 'Keagamaan'
  | 'Kepercayaan terhadap Tuhan YME'
  | 'Sempalan/Dalam Kajian'
  | 'Lainnya';

export type StatusPemantauanAliran =
  | 'Resmi/Normal'
  | 'Dalam Pemantauan'
  | 'Pembinaan'
  | 'Dinyatakan Sesat MUI/Bakorpakem';

export const KATEGORI_ALIRAN_OPTIONS: KategoriAliran[] = [
  'Keagamaan',
  'Kepercayaan terhadap Tuhan YME',
  'Sempalan/Dalam Kajian',
  'Lainnya',
];

export const STATUS_PEMANTAUAN_OPTIONS: StatusPemantauanAliran[] = [
  'Resmi/Normal',
  'Dalam Pemantauan',
  'Pembinaan',
  'Dinyatakan Sesat MUI/Bakorpakem',
];

export interface PahamAliranItem {
  id: string;
  nama_aliran: string;
  kategori: KategoriAliran;
  pimpinan_tokoh: string | null;
  tahun_muncul: number | null;
  kecamatan: string | null;
  desa_kelurahan: string | null;
  alamat_titik_kumpul: string | null;
  jumlah_pengikut: number;
  ciri_ajaran: string | null;
  afiliasi_sumber: string | null;
  status_pemantauan: StatusPemantauanAliran;
  catatan_pembinaan: string | null;
  file_dokumen_url: string | null;
  file_dokumen_name: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  created_by: string | null;
}

export interface PahamAliranPageData {
  items: PahamAliranItem[];
  kecamatanOptions: string[];
  profilKantor: ProfilKantorSimas;
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  isAdminBimas: boolean;
  isSuperAdmin: boolean;
  kuaKecamatanLock: string | null;
  needsMigration: boolean;
}

export function getStatusPemantauanBadge(status: string): string {
  switch (status) {
    case 'Resmi/Normal':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Pembinaan':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Dinyatakan Sesat MUI/Bakorpakem':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}
