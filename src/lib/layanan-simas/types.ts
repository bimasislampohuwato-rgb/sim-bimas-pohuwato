export type JenisSuratSimas = 'SURAT_KETERANGAN' | 'REKOMENDASI';

export type StatusSuratSimas = 'Draft' | 'Menunggu TTD' | 'Selesai' | 'Dibatalkan';

export type StatusPejabatTtd = 'Definitif' | 'Plt.' | 'Plh.';

export interface KopLineStyle {
  fontFamily: string;
  fontSize: number; // pt / px preview
  color: string;
  bold: boolean;
}

export interface KopStyleConfig {
  baris_1: KopLineStyle;
  baris_2: KopLineStyle;
  baris_3: KopLineStyle;
  baris_4: KopLineStyle;
}

export const KOP_FONT_OPTIONS = [
  'Times New Roman',
  'Arial',
  'Georgia',
  'Calibri',
  'Verdana',
  'Tahoma',
] as const;

export const DEFAULT_KOP_STYLE: KopStyleConfig = {
  baris_1: { fontFamily: 'Times New Roman', fontSize: 12, color: '#111827', bold: true },
  baris_2: { fontFamily: 'Times New Roman', fontSize: 13, color: '#111827', bold: true },
  baris_3: { fontFamily: 'Times New Roman', fontSize: 12, color: '#065f46', bold: true },
  baris_4: { fontFamily: 'Times New Roman', fontSize: 9.5, color: '#374151', bold: false },
};

export const NOMOR_SURAT_KODE_BAKU = 'Kk.30.03/5-d/BA.00';

export function buildSimasProfileUrl(
  idMasjidSimas: string | null | undefined,
  jenisLembaga?: 'MASJID' | 'MUSHALLA' | string | null
): string {
  const cleanId = String(idMasjidSimas || '').trim();
  if (!cleanId) return '';
  const isMushalla =
    String(jenisLembaga || '').toUpperCase() === 'MUSHALLA' || cleanId.startsWith('02.');
  const slug = isMushalla ? 'mushalla' : 'masjid';
  return `https://simas.kemenag.go.id/profil/${slug}/${cleanId}`;
}

export function formatNomorSuratSimas(
  nomorUrut: string | null | undefined,
  tanggalSurat: string | null | undefined
): string {
  const num = String(nomorUrut || '').trim();
  if (!num) return '';
  const datePart = tanggalSurat ? String(tanggalSurat).slice(0, 10) : '';
  const parts = datePart.split('-');
  const year = parts.length === 3 && parts[0] ? parts[0] : String(new Date().getFullYear());
  const month =
    parts.length === 3 && parts[1]
      ? parts[1].padStart(2, '0')
      : String(new Date().getMonth() + 1).padStart(2, '0');
  return `B-${num}/${NOMOR_SURAT_KODE_BAKU}/${month}/${year}`;
}

export function extractNomorUrutFromSurat(nomorSurat: string | null | undefined): string {
  const raw = String(nomorSurat || '').trim();
  const match = raw.match(/^B-([^/]+)\//i);
  return match ? match[1].trim() : '';
}

export function formatJabatanWithStatus(
  jabatan: string | null | undefined,
  statusPejabat: string | null | undefined
): string {
  const cleanJab = String(jabatan || '').trim();
  const baseJab = cleanJab.replace(/^(Plt\.?|Plh\.?)\s+/i, '').trim();
  if (!baseJab) return '';
  if (statusPejabat === 'Plt.' || statusPejabat === 'Plh.') {
    return `${statusPejabat} ${baseJab}`;
  }
  return baseJab;
}

export function normalizeKopStyle(raw: any): KopStyleConfig {
  const fixLine = (val: any, fallback: KopLineStyle): KopLineStyle => ({
    fontFamily:
      typeof val?.fontFamily === 'string' && val.fontFamily.trim()
        ? val.fontFamily.trim()
        : fallback.fontFamily,
    fontSize:
      Number.isFinite(Number(val?.fontSize)) && Number(val?.fontSize) >= 7 && Number(val?.fontSize) <= 28
        ? Number(val.fontSize)
        : fallback.fontSize,
    color:
      typeof val?.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.color.trim())
        ? val.color.trim()
        : fallback.color,
    bold: typeof val?.bold === 'boolean' ? val.bold : fallback.bold,
  });

  return {
    baris_1: fixLine(raw?.baris_1, DEFAULT_KOP_STYLE.baris_1),
    baris_2: fixLine(raw?.baris_2, DEFAULT_KOP_STYLE.baris_2),
    baris_3: fixLine(raw?.baris_3, DEFAULT_KOP_STYLE.baris_3),
    baris_4: fixLine(raw?.baris_4, DEFAULT_KOP_STYLE.baris_4),
  };
}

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
  nomor_urut_surat?: string | null;
  tanggal_surat_keluar: string | null; // YYYY-MM-DD
  pejabat_nama: string | null;
  pejabat_nip: string | null;
  pejabat_jabatan: string | null;
  status_pejabat?: StatusPejabatTtd;
  unit_key_penerbit?: string | null;
  qr_simas_url?: string | null;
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
  unit_key?: string; // 'kantor_kemenag_pohuwato' atau unit_key KUA
}

export interface ProfilKantorSimas {
  unit_key: string;
  jenis_unit: 'kantor_kemenag' | 'kua' | 'unit_lain';
  nama_kantor: string;
  alamat: string;
  kop_baris_1: string;
  kop_baris_2: string;
  kop_baris_3: string;
  kop_baris_4: string;
  logo_url: string;
  pimpinan?: string;
  nama_pimpinan?: string;
  nip_pimpinan?: string;
  kop_style?: KopStyleConfig;
}

export interface LayananSimasPageData {
  items: LayananSuratSimasItem[];
  masjidOptions: MasjidPickerItem[];
  pejabatOptions: PejabatTtdOption[];
  profilKantorList: ProfilKantorSimas[];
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
