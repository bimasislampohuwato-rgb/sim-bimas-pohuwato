import type { ProfilKantorSimas } from '@/lib/layanan-simas/types';

export type TingkatRisikoKonflik = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';
export type StatusKonflik = 'Pantauan' | 'Mediasi/Ditangani' | 'Eskalasi' | 'Kondusif/Selesai';

export const TINGKAT_RISIKO_OPTIONS: TingkatRisikoKonflik[] = [
  'Rendah',
  'Sedang',
  'Tinggi',
  'Kritis',
];

export const STATUS_KONFLIK_OPTIONS: StatusKonflik[] = [
  'Pantauan',
  'Mediasi/Ditangani',
  'Eskalasi',
  'Kondusif/Selesai',
];

export const KATEGORI_ISU_OPTIONS = [
  'Rumah Ibadah',
  'Aliran / Faham Keagamaan',
  'Ceramah / Ujaran Kebencian',
  'Lahan / Wakaf',
  'Internal Pengurus / Ormas',
  'Sosial Kemasyarakatan',
  'Lainnya',
] as const;

export const SUMBER_INFO_OPTIONS = [
  'KUA Kecamatan',
  'Penyuluh Agama Islam',
  'Laporan Masyarakat',
  'Media Sosial / Online',
  'FKUB / TNI / Polri',
  'Lainnya',
] as const;

export interface DeteksiKonflikItem {
  id: string;
  kode_laporan: string | null;
  tanggal_temuan: string;
  kecamatan: string | null;
  desa_kelurahan: string | null;
  lokasi_spesifik: string | null;
  sumber_informasi: string | null;
  kategori_isu: string | null;
  tingkat_risiko: TingkatRisikoKonflik;
  judul_isu: string;
  kronologi: string | null;
  pihak_terkait: string | null;
  tindak_lanjut: string | null;
  pihak_koordinasi: string | null;
  status: StatusKonflik;
  file_bukti_url: string | null;
  file_bukti_name: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  created_by: string | null;
}

export interface DeteksiKonflikPageData {
  items: DeteksiKonflikItem[];
  kecamatanOptions: string[];
  profilKantor: ProfilKantorSimas;
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  isAdminBimas: boolean;
  isSuperAdmin: boolean;
  kuaKecamatanLock: string | null;
  needsMigration: boolean;
}

export function getRisikoBadge(risiko: string): string {
  switch (risiko) {
    case 'Kritis':
      return 'bg-rose-600 text-white border-rose-700';
    case 'Tinggi':
      return 'bg-orange-100 text-orange-800 border-orange-300';
    case 'Sedang':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    default:
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  }
}

export function getStatusKonflikBadge(status: string): string {
  switch (status) {
    case 'Kondusif/Selesai':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Eskalasi':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    case 'Mediasi/Ditangani':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}
