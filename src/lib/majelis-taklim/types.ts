import type {
  PejabatTtdOption,
  ProfilKantorSimas,
  StatusPejabatTtd,
  SyaratChecklistItem,
} from '@/lib/layanan-simas/types';

export type JenisLayananMt = 'SKT_BARU' | 'PERPANJANGAN';
export type StatusLayananMt = 'Draft' | 'Menunggu TTD' | 'Selesai' | 'Dibatalkan';

export interface MajelisTaklimItem {
  id: string;
  no_urut: number | null;
  nomor_skt: string;
  nama_majelis_taklim: string;
  ketua_pimpinan: string | null;
  tahun_berdiri: number | null;
  provinsi: string | null;
  kabupaten_kota: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  alamat: string | null;
  latitude: number | null;
  longitude: number | null;
  telepon_pengurus: string | null;
  telepon_lembaga: string | null;
  email: string | null;
  jumlah_jamaah: string | null;
  jumlah_jamaah_fix: number | null;
  jamaah_usia: string | null;
  jamaah_kelamin: string | null;
  jamaah_khusus: string | null;
  waktu_belajar: string | null;
  frekuensi_belajar: string | null;
  kegiatan: string | null;
  kegiatan_unggulan: string | null;
  materi_kajian: string | null;
  rujukan_materi: string | null;
  penyelenggara: string | null;
  sarana_belajar: string | null;
  fasilitas: string | null;
  afiliasi: string | null;
  no_akte_notaris: string | null;
  jumlah_pengurus: number | null;
  jumlah_pengajar_angka: number | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  twitter: string | null;
  youtube: string | null;
  tiktok: string | null;
  sk_pengurus_url: string | null;
  foto_kegiatan_url: string | null;
  tanggal_terbit_skt: string | null; // YYYY-MM-DD
  tanggal_berakhir_skt: string | null; // YYYY-MM-DD
}

export interface LayananMajelisTaklimItem {
  id: string;
  jenis_layanan: JenisLayananMt;
  majelis_id: string | null;
  nama_majelis_taklim: string;
  ketua_pimpinan: string | null;
  tahun_berdiri: number | null;
  kecamatan: string | null;
  kelurahan: string | null;
  alamat: string | null;
  jumlah_jamaah_fix: number | null;
  nomor_skt_lama: string | null;
  tanggal_berakhir_lama: string | null;
  nama_pemohon: string | null;
  nomor_surat_permohonan: string | null;
  tanggal_surat_permohonan: string | null;
  tanggal_berkas_lengkap: string | null;
  nomor_tiket_ptsp: string | null;
  file_surat_permohonan_url: string | null;
  file_surat_permohonan_name: string | null;
  persyaratan_checklist: SyaratChecklistItem[];
  file_simpenais_url: string | null;
  file_simpenais_name: string | null;
  nomor_skt_baru: string | null;
  nomor_surat_keluar: string | null;
  tanggal_terbit_skt: string | null;
  tanggal_berakhir_skt: string | null;
  unit_key_penerbit: string | null;
  pejabat_nama: string | null;
  pejabat_nip: string | null;
  pejabat_jabatan: string | null;
  status_pejabat: StatusPejabatTtd;
  file_final_url: string | null;
  file_final_name: string | null;
  status: StatusLayananMt;
  catatan: string | null;
  pj_nama: string | null;
  pj_nip: string | null;
  kasi_nama: string | null;
  kasi_nip: string | null;
  created_by: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface MajelisTaklimPageData {
  majelisList: MajelisTaklimItem[];
  layananList: LayananMajelisTaklimItem[];
  kecamatanOptions: string[];
  pejabatOptions: PejabatTtdOption[];
  profilKantorList: ProfilKantorSimas[];
  profilKantor: ProfilKantorSimas;
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  isAdminBimas: boolean;
  isSuperAdmin: boolean;
  kuaKecamatanLock: string | null;
  needsLayananMigration: boolean;
}

export const STATUS_LAYANAN_MT_OPTIONS: StatusLayananMt[] = [
  'Draft',
  'Menunggu TTD',
  'Selesai',
  'Dibatalkan',
];

export function addFiveYears(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setFullYear(d.getFullYear() + 5);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type MasaBerlakuStatus = 'AKTIF' | 'AKAN_BERAKHIR' | 'KEDALUWARSA' | 'BELUM_DIATUR';

export function getMasaBerlakuStatus(tanggalBerakhir: string | null | undefined): {
  status: MasaBerlakuStatus;
  label: string;
  badgeClass: string;
} {
  if (!tanggalBerakhir) {
    return {
      status: 'BELUM_DIATUR',
      label: 'Belum Diatur',
      badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
    };
  }
  const end = new Date(`${String(tanggalBerakhir).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(end.getTime())) {
    return {
      status: 'BELUM_DIATUR',
      label: 'Belum Diatur',
      badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      status: 'KEDALUWARSA',
      label: 'Kedaluwarsa',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    };
  }
  if (diffDays <= 180) {
    return {
      status: 'AKAN_BERAKHIR',
      label: `Sisa ${diffDays} hari`,
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  return {
    status: 'AKTIF',
    label: 'Aktif',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  };
}

export function buildDefaultMtChecklist(jenis: JenisLayananMt): SyaratChecklistItem[] {
  if (jenis === 'PERPANJANGAN') {
    return [
      {
        key: 'surat_permohonan',
        label: 'Surat Permohonan Perpanjangan SKT Majelis Taklim',
        terpenuhi: false,
      },
      {
        key: 'skt_lama',
        label: 'Surat Keterangan Terdaftar (SKT) lama',
        terpenuhi: false,
      },
      {
        key: 'daftar_nama_lama',
        label: 'Daftar Nama-nama Majelis Taklim lama',
        terpenuhi: false,
      },
      {
        key: 'pernyataan_keaslian',
        label: 'Surat Pernyataan Keaslian Dokumen',
        terpenuhi: false,
      },
    ];
  }

  return [
    {
      key: 'surat_permohonan',
      label: 'Surat Permohonan kepada Kepala Kantor Kemenag Kab. Pohuwato diketahui Lurah/Kades',
      terpenuhi: false,
    },
    {
      key: 'susunan_pengurus_ktp',
      label: 'Susunan Pengurus dan KTP Pengurus',
      terpenuhi: false,
    },
    {
      key: 'daftar_jamaah_ktp',
      label: 'Daftar Nama-nama Jamaah dan minimal 15 KTP Jamaah',
      terpenuhi: false,
    },
    {
      key: 'surat_pernyataan_pengurus',
      label: 'Surat Pernyataan Pengurus diketahui Lurah/Kepala Desa setempat',
      terpenuhi: false,
    },
    {
      key: 'rekomendasi_kua',
      label: 'Surat Rekomendasi dari Kepala KUA Kecamatan',
      terpenuhi: false,
    },
    {
      key: 'sk_domisili',
      label: 'Surat Keterangan Domisili Sekretariat Majelis Taklim disahkan Pemdes/Lurah',
      terpenuhi: false,
    },
  ];
}

export function mergeMtChecklist(
  jenis: JenisLayananMt,
  existing?: SyaratChecklistItem[] | null
): SyaratChecklistItem[] {
  const defaults = buildDefaultMtChecklist(jenis);
  const map = new Map<string, SyaratChecklistItem>();
  if (Array.isArray(existing)) {
    for (const item of existing) {
      if (item && typeof item.key === 'string') map.set(item.key, item);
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

export function getJenisMtLabel(jenis: string | null | undefined): string {
  return jenis === 'PERPANJANGAN' ? 'Perpanjangan SKT Majelis Taklim' : 'SKT Majelis Taklim Baru';
}
