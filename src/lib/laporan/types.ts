import type { KopStyleConfig, ProfilKantorSimas } from '@/lib/layanan-simas/types';

export type TipePeriodeLaporan = 'BULANAN' | 'TRIWULAN' | 'SEMESTER' | 'TAHUNAN';

export type JenisLayananLaporan =
  | 'ALL'
  | 'SURAT_KETERANGAN'
  | 'REKOMENDASI'
  | 'ROHANIWAN'
  | 'ARAH_KIBLAT'
  | 'PENGUKURAN_KIBLAT_BARU'
  | 'SKT_MT_BARU'
  | 'SKT_MT_PERPANJANGAN';

export interface LayananLaporanMeta {
  key: Exclude<JenisLayananLaporan, 'ALL'>;
  label: string;
  shortLabel: string;
  targetSlaHK: number; // Hari Kerja sesuai Standar Pelayanan
  badgeClass: string;
}

export const LAYANAN_LAPORAN_META: Record<
  Exclude<JenisLayananLaporan, 'ALL'>,
  LayananLaporanMeta
> = {
  SURAT_KETERANGAN: {
    key: 'SURAT_KETERANGAN',
    label: 'Surat Keterangan ID Masjid/Mushalla',
    shortLabel: 'SKT Masjid/Mushalla',
    targetSlaHK: 1,
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  REKOMENDASI: {
    key: 'REKOMENDASI',
    label: 'Rekomendasi Bantuan Masjid/Ormas',
    shortLabel: 'Rekomendasi Bantuan',
    targetSlaHK: 1,
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  ROHANIWAN: {
    key: 'ROHANIWAN',
    label: 'Rohaniwan & Pembaca Doa',
    shortLabel: 'Rohaniwan & Doa',
    targetSlaHK: 1,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ARAH_KIBLAT: {
    key: 'ARAH_KIBLAT',
    label: 'Program Kalibrasi Arah Kiblat',
    shortLabel: 'Kalibrasi Kiblat',
    targetSlaHK: 2,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  PENGUKURAN_KIBLAT_BARU: {
    key: 'PENGUKURAN_KIBLAT_BARU',
    label: 'Pengukuran Arah Kiblat (Masjid Baru)',
    shortLabel: 'Ukur Kiblat Baru',
    targetSlaHK: 2,
    badgeClass: 'bg-lime-50 text-lime-800 border-lime-200',
  },
  SKT_MT_BARU: {
    key: 'SKT_MT_BARU',
    label: 'SKT Majelis Taklim Baru',
    shortLabel: 'SKT MT Baru',
    targetSlaHK: 1,
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  SKT_MT_PERPANJANGAN: {
    key: 'SKT_MT_PERPANJANGAN',
    label: 'Perpanjangan SKT Majelis Taklim',
    shortLabel: 'Perpanjangan MT',
    targetSlaHK: 1,
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

export const BULAN_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
] as const;

export const TRIWULAN_OPTIONS = [
  { value: 1, label: 'Triwulan I (Januari – Maret)', startMonth: 1, endMonth: 3 },
  { value: 2, label: 'Triwulan II (April – Juni)', startMonth: 4, endMonth: 6 },
  { value: 3, label: 'Triwulan III (Juli – September)', startMonth: 7, endMonth: 9 },
  { value: 4, label: 'Triwulan IV (Oktober – Desember)', startMonth: 10, endMonth: 12 },
] as const;

export const SEMESTER_OPTIONS = [
  { value: 1, label: 'Semester I (Januari – Juni)', startMonth: 1, endMonth: 6 },
  { value: 2, label: 'Semester II (Juli – Desember)', startMonth: 7, endMonth: 12 },
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function lastDayOfMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function getPeriodeDateRange(
  tahun: number,
  tipe: TipePeriodeLaporan,
  subPeriode: number
): { startDate: string; endDate: string; label: string } {
  if (tipe === 'BULANAN') {
    const m = Math.min(12, Math.max(1, Number(subPeriode) || 1));
    const bulanNama = BULAN_OPTIONS.find((b) => b.value === m)?.label || `Bulan ${m}`;
    return {
      startDate: `${tahun}-${pad2(m)}-01`,
      endDate: `${tahun}-${pad2(m)}-${pad2(lastDayOfMonth(tahun, m))}`,
      label: `Bulan ${bulanNama} ${tahun}`,
    };
  }

  if (tipe === 'TRIWULAN') {
    const tw =
      TRIWULAN_OPTIONS.find((t) => t.value === Number(subPeriode)) || TRIWULAN_OPTIONS[0];
    return {
      startDate: `${tahun}-${pad2(tw.startMonth)}-01`,
      endDate: `${tahun}-${pad2(tw.endMonth)}-${pad2(lastDayOfMonth(tahun, tw.endMonth))}`,
      label: `${tw.label} ${tahun}`,
    };
  }

  if (tipe === 'SEMESTER') {
    const sm =
      SEMESTER_OPTIONS.find((s) => s.value === Number(subPeriode)) || SEMESTER_OPTIONS[0];
    return {
      startDate: `${tahun}-${pad2(sm.startMonth)}-01`,
      endDate: `${tahun}-${pad2(sm.endMonth)}-${pad2(lastDayOfMonth(tahun, sm.endMonth))}`,
      label: `${sm.label} ${tahun}`,
    };
  }

  return {
    startDate: `${tahun}-01-01`,
    endDate: `${tahun}-12-31`,
    label: `Tahun ${tahun} (Januari – Desember)`,
  };
}

/**
 * Menghitung jumlah hari kerja (Senin–Jumat) dari tanggal mulai ke tanggal selesai.
 * Mengembalikan null bila salah satu tanggal tidak tersedia.
 */
export function hitungHariKerja(
  tglMulai: string | null | undefined,
  tglSelesai: string | null | undefined
): number | null {
  if (!tglMulai || !tglSelesai) return null;
  const start = new Date(`${tglMulai.slice(0, 10)}T00:00:00`);
  const end = new Date(`${tglSelesai.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  if (end < start) return 0;

  let count = 0;
  const cursor = new Date(start);
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
  }
  return count;
}

export interface LaporanPeriodikRow {
  id: string;
  layananKey: Exclude<JenisLayananLaporan, 'ALL'>;
  layananLabel: string;
  tanggalAcuan: string; // YYYY-MM-DD (tanggal yang dipakai filter periode)
  tanggalPermohonan: string | null;
  tanggalSelesai: string | null;
  pemohonAtauObjek: string;
  detailSingkat: string;
  nomorDokumen: string | null;
  kecamatan: string | null;
  status: string;
  isSelesai: boolean;
  slaHariKerja: number | null;
  targetSlaHK: number;
  tepatWaktu: boolean | null;
  petugasAtauPejabat: string | null;
}

export interface LaporanRekapPerLayanan {
  layananKey: Exclude<JenisLayananLaporan, 'ALL'>;
  layananLabel: string;
  targetSlaHK: number;
  total: number;
  selesai: number;
  proses: number;
  tepatWaktu: number;
  terlambat: number;
}

export interface LaporanPeriodikPageData {
  rows: LaporanPeriodikRow[];
  profilKantor: ProfilKantorSimas;
  kopStyle?: KopStyleConfig;
  kasiBimas: { nama: string; nip: string; jabatan: string };
  pejabatOptions: Array<{ id: string; nama: string; nip: string; jabatan: string }>;
  currentUser: { nama: string; nip: string };
  scopeLabel: string;
  warnings: string[];
}
