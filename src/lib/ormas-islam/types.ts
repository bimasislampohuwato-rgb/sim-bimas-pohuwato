export type StatusKeaktifanOrmas = 'Aktif' | 'Pasif' | 'Dalam Pembinaan' | 'Tidak Aktif';

export const STATUS_ORMAS_OPTIONS: StatusKeaktifanOrmas[] = [
  'Aktif',
  'Pasif',
  'Dalam Pembinaan',
  'Tidak Aktif',
];

export interface OrmasIslamItem {
  id: string;
  no_urut: number | null;
  nomor: string | null;
  nama_lembaga: string;
  bidang: string | null;
  nama_ketua: string | null;
  pendidikan_ketua: string | null;
  afiliasi: string | null;
  tahun_berdiri: number | null;
  kualifikasi_pendidikan_pengurus: string | null;
  latar_pendidikan_pengurus: string | null;
  jumlah_pengurus_l: number;
  jumlah_pengurus_p: number;
  sumber_dana: string | null;
  struktur_organisasi: string | null;
  izin_organisasi: string | null;
  no_akte_notaris: string | null;
  instansi_mengeluarkan: string | null;
  rekening_bank: string | null;
  nama_bank: string | null;
  no_rekening: string | null;
  provinsi: string | null;
  kabupaten_kota: string | null;
  kecamatan: string | null;
  alamat: string | null;
  situasi: string | null;
  topografi: string | null;
  geografi: string | null;
  transportasi: string | null;
  status_tanah: string | null;
  nomor_sertifikat: string | null;
  luas_tanah: string | null;
  luas_bangunan: string | null;
  papan_tulis: string | null;
  lemari_arsip: string | null;
  meja_kursi: string | null;
  unit_komputer: string | null;
  alas_tikar: string | null;
  papan_nama: string | null;
  latar_belakang: string | null;
  tujuan_berdiri: string | null;
  visi: string | null;
  misi: string | null;
  status_keaktifan: StatusKeaktifanOrmas;
  sk_url: string | null;
  sk_name: string | null;
  foto_url: string | null;
  foto_name: string | null;
  created_by: string | null;
}

export interface OrmasIslamPageData {
  items: OrmasIslamItem[];
  kecamatanOptions: string[];
  isAdminBimas: boolean;
  isSuperAdmin: boolean;
  kuaKecamatanLock: string | null;
  needsMigration: boolean;
}

export function getStatusOrmasBadge(status: string): string {
  switch (status) {
    case 'Aktif':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Dalam Pembinaan':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Tidak Aktif':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
