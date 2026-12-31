'use client';

import React, { useMemo, useState, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  BookOpen,
  Plus,
  Upload,
  Download,
  Search,
  Eye,
  Pencil,
  Trash2,
  Printer,
  ClipboardList,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Database,
  ShieldAlert,
  Loader2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import MajelisTaklimMasterModal from './MajelisTaklimMasterModal';
import LayananMtFormModal from './LayananMtFormModal';
import PrintSuratMtModal from './PrintSuratMtModal';
import {
  deleteLayananMajelisTaklim,
  deleteMajelisTaklimMaster,
} from '@/app/admin/kebimasislaman/_actions/majelis-taklim';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import { getStatusSuratBadgeClass } from '@/lib/layanan-simas/types';
import {
  STATUS_LAYANAN_MT_OPTIONS,
  getJenisMtLabel,
  getMasaBerlakuStatus,
  type JenisLayananMt,
  type LayananMajelisTaklimItem,
  type MajelisTaklimItem,
  type MajelisTaklimPageData,
} from '@/lib/majelis-taklim/types';

type ActiveTab = 'DATA_MT' | 'SKT_BARU' | 'PERPANJANGAN';

interface MajelisTaklimClientProps {
  initialData: MajelisTaklimPageData | null;
  initialError: string | null;
}

export default function MajelisTaklimClient({
  initialData,
  initialError,
}: MajelisTaklimClientProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('DATA_MT');
  const [masterList, setMasterList] = useState<MajelisTaklimItem[]>(
    initialData?.majelisList || []
  );
  const [layananList, setLayananList] = useState<LayananMajelisTaklimItem[]>(
    initialData?.layananList || []
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [kecFilter, setKecFilter] = useState(initialData?.kuaKecamatanLock || 'ALL');
  const [masaFilter, setMasaFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Master Modal
  const [masterModalOpen, setMasterModalOpen] = useState(false);
  const [masterModalMode, setMasterModalMode] = useState<'view' | 'create' | 'edit'>('view');
  const [masterTarget, setMasterTarget] = useState<MajelisTaklimItem | null>(null);

  // Layanan Modal
  const [layananModalOpen, setLayananModalOpen] = useState(false);
  const [layananEditTarget, setLayananEditTarget] = useState<LayananMajelisTaklimItem | null>(null);

  // Print Modal
  const [printTarget, setPrintTarget] = useState<LayananMajelisTaklimItem | null>(null);
  const [printMode, setPrintMode] = useState<'surat' | 'laporan'>('surat');

  // Toast
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);

  const triggerToast = useCallback((type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.title === title ? null : prev));
    }, 4500);
  }, []);

  const canEditMaster = Boolean(initialData?.isAdminBimas || initialData?.isSuperAdmin);
  const kuaLock = initialData?.kuaKecamatanLock || null;

  const filteredMaster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masterList.filter((m) => {
      if (kecFilter !== 'ALL' && (m.kecamatan || '').toLowerCase() !== kecFilter.toLowerCase()) {
        return false;
      }
      if (masaFilter !== 'ALL') {
        const st = getMasaBerlakuStatus(m.tanggal_berakhir_skt).status;
        if (st !== masaFilter) return false;
      }
      if (!q) return true;
      return `${m.nama_majelis_taklim} ${m.nomor_skt} ${m.ketua_pimpinan || ''} ${m.kecamatan || ''} ${m.kelurahan || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [masterList, searchQuery, kecFilter, masaFilter]);

  const currentLayananJenis: JenisLayananMt =
    activeTab === 'PERPANJANGAN' ? 'PERPANJANGAN' : 'SKT_BARU';

  const filteredLayanan = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return layananList.filter((it) => {
      if (it.jenis_layanan !== currentLayananJenis) return false;
      if (statusFilter !== 'ALL' && it.status !== statusFilter) return false;
      if (!q) return true;
      return `${it.nama_majelis_taklim} ${it.nomor_skt_baru || ''} ${it.nomor_skt_lama || ''} ${it.nomor_surat_permohonan || ''} ${it.nama_pemohon || ''} ${it.ketua_pimpinan || ''} ${it.kecamatan || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [layananList, currentLayananJenis, statusFilter, searchQuery]);

  const counts = useMemo(() => ({
    master: masterList.length,
    sktBaru: layananList.filter((i) => i.jenis_layanan === 'SKT_BARU').length,
    perpanjangan: layananList.filter((i) => i.jenis_layanan === 'PERPANJANGAN').length,
  }), [masterList, layananList]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const rawMatrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });
      if (rawMatrix.length < 2) {
        throw new Error('File Excel kosong atau tidak memiliki baris data.');
      }

      const headers = (rawMatrix[0] || []).map((h) => String(h || '').trim().toLowerCase());
      const findCol = (aliases: string[]): number => {
        for (const a of aliases) {
          const idx = headers.findIndex((h) => h === a.toLowerCase());
          if (idx >= 0) return idx;
        }
        return -1;
      };

      const idxNo = findCol(['no']);
      const idxSkt = findCol(['nomor skt', 'no skt', 'no. skt']);
      const idxNama = findCol(['nama majelis taklim', 'nama mt']);
      const idxKetua = findCol(['nama ketua/pimpinan', 'ketua/pimpinan', 'ketua']);
      const idxTahun = findCol(['tahun berdiri']);
      const idxProv = findCol(['provinsi']);
      const idxKab = findCol(['kabupaten/kota', 'kabupaten']);
      const idxKec = findCol(['kecamatan']);
      const idxKel = findCol(['kelurahan', 'desa/kelurahan']);
      const idxAlamat = findCol(['alamat']);
      const idxLat = findCol(['latitude']);
      const idxLng = findCol(['longitude']);
      const idxTelpPeng = findCol(['telepon pengurus']);
      const idxTelpLemb = findCol(['telepon lembaga']);
      const idxEmail = findCol(['email']);
      const idxJmlJ = findCol(['jumlah jamaah']);
      const idxJmlJFix = findCol(['jumlah jamaah fix']);
      const idxUsia = findCol(['jamaah berdasarkan usia']);
      const idxKelamin = findCol(['jamaah berdasarkan kelamin']);
      const idxKhusus = findCol(['jamaah khusus']);
      const idxWaktu = findCol(['waktu belajar']);
      const idxFrek = findCol(['frekuensi belajar']);
      const idxKeg = findCol(['kegiatan']);
      const idxKegUng = findCol(['kegiatan unggulan']);
      const idxMateri = findCol(['materi kajian']);
      const idxRujukan = findCol(['rujukan materi']);
      const idxPeny = findCol(['penyelenggara']);
      const idxSarana = findCol(['sarana belajar']);
      const idxFas = findCol(['fasilitas']);
      const idxAfiliasi = findCol(['afiliasi']);
      const idxNotaris = findCol(['no. akte notaris', 'no akte notaris']);
      const idxJmlPeng = findCol(['jumlah pengurus']);
      const idxJmlPengajar = findCol(['jumlah pengajar']);
      const idxWeb = findCol(['website']);
      const idxIg = findCol(['instagram']);
      const idxFb = findCol(['facebook']);
      const idxTw = findCol(['twitter']);
      const idxYt = findCol(['youtube']);
      const idxTt = findCol(['tiktok']);
      const idxSkRaw = findCol(['sk pengurus']);
      const idxFotoRaw = findCol(['foto kegiatan']);

      const mappedRows = rawMatrix.slice(1).map((row) => {
        // 2 kolom terakhir (biasanya tanpa header di export SIMPENAIS) berisi full URL SK & Foto
        const rowLen = row.length;
        const skFull =
          idxSkRaw >= 0 && row[idxSkRaw + 2] && String(row[idxSkRaw + 2]).startsWith('http')
            ? row[idxSkRaw + 2]
            : rowLen > 41 && String(row[41]).startsWith('http')
              ? row[41]
              : '';
        const fotoFull =
          idxFotoRaw >= 0 && row[idxFotoRaw + 2] && String(row[idxFotoRaw + 2]).startsWith('http')
            ? row[idxFotoRaw + 2]
            : rowLen > 42 && String(row[42]).startsWith('http')
              ? row[42]
              : '';

        return {
          no_urut: idxNo >= 0 ? row[idxNo] : null,
          nomor_skt: idxSkt >= 0 ? row[idxSkt] : '',
          nama_majelis_taklim: idxNama >= 0 ? row[idxNama] : '',
          ketua_pimpinan: idxKetua >= 0 ? row[idxKetua] : '',
          tahun_berdiri: idxTahun >= 0 ? row[idxTahun] : null,
          provinsi: idxProv >= 0 ? row[idxProv] : 'GORONTALO',
          kabupaten_kota: idxKab >= 0 ? row[idxKab] : 'KAB. POHUWATO',
          kecamatan: idxKec >= 0 ? row[idxKec] : '',
          kelurahan: idxKel >= 0 ? row[idxKel] : '',
          alamat: idxAlamat >= 0 ? row[idxAlamat] : '',
          latitude: idxLat >= 0 ? row[idxLat] : null,
          longitude: idxLng >= 0 ? row[idxLng] : null,
          telepon_pengurus: idxTelpPeng >= 0 ? row[idxTelpPeng] : '',
          telepon_lembaga: idxTelpLemb >= 0 ? row[idxTelpLemb] : '',
          email: idxEmail >= 0 ? row[idxEmail] : '',
          jumlah_jamaah: idxJmlJ >= 0 ? row[idxJmlJ] : '',
          jumlah_jamaah_fix: idxJmlJFix >= 0 ? row[idxJmlJFix] : null,
          jamaah_usia: idxUsia >= 0 ? row[idxUsia] : '',
          jamaah_kelamin: idxKelamin >= 0 ? row[idxKelamin] : '',
          jamaah_khusus: idxKhusus >= 0 ? row[idxKhusus] : '',
          waktu_belajar: idxWaktu >= 0 ? row[idxWaktu] : '',
          frekuensi_belajar: idxFrek >= 0 ? row[idxFrek] : '',
          kegiatan: idxKeg >= 0 ? row[idxKeg] : '',
          kegiatan_unggulan: idxKegUng >= 0 ? row[idxKegUng] : '',
          materi_kajian: idxMateri >= 0 ? row[idxMateri] : '',
          rujukan_materi: idxRujukan >= 0 ? row[idxRujukan] : '',
          penyelenggara: idxPeny >= 0 ? row[idxPeny] : '',
          sarana_belajar: idxSarana >= 0 ? row[idxSarana] : '',
          fasilitas: idxFas >= 0 ? row[idxFas] : '',
          afiliasi: idxAfiliasi >= 0 ? row[idxAfiliasi] : '',
          no_akte_notaris: idxNotaris >= 0 ? row[idxNotaris] : '',
          jumlah_pengurus: idxJmlPeng >= 0 ? row[idxJmlPeng] : 0,
          jumlah_pengajar_angka: idxJmlPengajar >= 0 ? row[idxJmlPengajar] : null,
          website: idxWeb >= 0 ? row[idxWeb] : '',
          instagram: idxIg >= 0 ? row[idxIg] : '',
          facebook: idxFb >= 0 ? row[idxFb] : '',
          twitter: idxTw >= 0 ? row[idxTw] : '',
          youtube: idxYt >= 0 ? row[idxYt] : '',
          tiktok: idxTt >= 0 ? row[idxTt] : '',
          sk_pengurus_raw: idxSkRaw >= 0 ? row[idxSkRaw] : '',
          foto_kegiatan_raw: idxFotoRaw >= 0 ? row[idxFotoRaw] : '',
          sk_pengurus_full_url: skFull,
          foto_kegiatan_full_url: fotoFull,
        };
      });

      const res = await fetch('/api/kebimasislaman/majelis-taklim/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: mappedRows }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Import Excel gagal.');
      }

      triggerToast(
        'success',
        'Import Berhasil',
        `${json.count} data Majelis Taklim disinkronkan dari SIMPENAIS. Memuat ulang...`
      );
      window.setTimeout(() => window.location.reload(), 900);
    } catch (err: any) {
      triggerToast('error', 'Import Gagal', err?.message || 'Terjadi kesalahan saat membaca file.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    if (activeTab === 'DATA_MT') {
      const rows = filteredMaster.map((m, i) => ({
        No: i + 1,
        'Nomor SKT': m.nomor_skt,
        'Nama Majelis Taklim': m.nama_majelis_taklim,
        'Ketua / Pimpinan': m.ketua_pimpinan || '',
        'Tahun Berdiri': m.tahun_berdiri || '',
        Kecamatan: m.kecamatan || '',
        'Desa / Kelurahan': m.kelurahan || '',
        Alamat: m.alamat || '',
        'Jumlah Jamaah': m.jumlah_jamaah_fix ?? '',
        'Jumlah Pengurus': m.jumlah_pengurus ?? '',
        Afiliasi: m.afiliasi || '',
        'Tgl Terbit SKT': m.tanggal_terbit_skt || '',
        'Berlaku Sampai': m.tanggal_berakhir_skt || '',
        Status: getMasaBerlakuStatus(m.tanggal_berakhir_skt).label,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Data Majelis Taklim');
      XLSX.writeFile(wb, `Data_Majelis_Taklim_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } else {
      const rows = filteredLayanan.map((it, i) => ({
        No: i + 1,
        Layanan: getJenisMtLabel(it.jenis_layanan),
        'Nama Pemohon': it.nama_pemohon || '',
        'No. Surat Permohonan': it.nomor_surat_permohonan || '',
        'Tgl. Permohonan': it.tanggal_surat_permohonan || '',
        'Tgl. Berkas Lengkap': it.tanggal_berkas_lengkap || '',
        'Nama Majelis Taklim': it.nama_majelis_taklim,
        Ketua: it.ketua_pimpinan || '',
        Kecamatan: it.kecamatan || '',
        'No. SKT Lama': it.nomor_skt_lama || '',
        'No. SKT Baru': it.nomor_skt_baru || '',
        'Tgl. Terbit SKT': it.tanggal_terbit_skt || '',
        'Berlaku Sampai': it.tanggal_berakhir_skt || '',
        Status: it.status,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), currentLayananJenis);
      XLSX.writeFile(wb, `Rekap_${currentLayananJenis}_MT_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }
    triggerToast('success', 'Export Berhasil', 'File Excel berhasil diunduh.');
  };

  const handleDeleteMaster = async (item: MajelisTaklimItem) => {
    if (!window.confirm(`Hapus Majelis Taklim "${item.nama_majelis_taklim}"?`)) return;
    const res = await deleteMajelisTaklimMaster(item.id);
    if (!res.success) {
      triggerToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setMasterList((prev) => prev.filter((m) => m.id !== item.id));
    triggerToast('success', 'Dihapus', `${item.nama_majelis_taklim} berhasil dihapus.`);
  };

  const handleDeleteLayanan = async (item: LayananMajelisTaklimItem) => {
    if (!window.confirm(`Hapus data layanan "${item.nama_majelis_taklim}"?`)) return;
    const res = await deleteLayananMajelisTaklim(item.id);
    if (!res.success) {
      triggerToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setLayananList((prev) => prev.filter((m) => m.id !== item.id));
    triggerToast('success', 'Dihapus', 'Data layanan berhasil dihapus.');
  };

  const isUnauthorized =
    !initialData &&
    (initialError?.toLowerCase().includes('forbidden') ||
      initialError?.toLowerCase().includes('unauthorized'));

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-5">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#047857] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-100 mb-2">
                SIMPENAIS • Penerbitan & Perpanjangan SKT (Berlaku 5 Tahun)
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-amber-300" />
                Majelis Taklim & Layanan SKT
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Sinkronisasi data induk dari Excel SIMPENAIS, kelola permohonan penerbitan SKT Baru & Perpanjangan sesuai Standar Pelayanan (SLA 1 HK), arsip PDF SIMPENAIS, dan cetak surat/laporan.
              </p>
            </div>

            {!isUnauthorized && initialData && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold"
                >
                  <Download className="w-4 h-4" /> Export Excel
                </button>

                {activeTab === 'DATA_MT' && canEditMaster && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleImportExcel}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-bold shadow-sm"
                    >
                      {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {importing ? 'Mengimpor...' : 'Import Excel SIMPENAIS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMasterTarget(null);
                        setMasterModalMode('create');
                        setMasterModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md"
                    >
                      <Plus className="w-4 h-4" /> Tambah MT
                    </button>
                  </>
                )}

                {activeTab !== 'DATA_MT' && (
                  <button
                    type="button"
                    onClick={() => {
                      setLayananEditTarget(null);
                      setLayananModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    {activeTab === 'PERPANJANGAN' ? 'Tambah Perpanjangan' : 'Tambah SKT Baru'}
                  </button>
                )}
              </div>
            )}
          </div>

          {isUnauthorized ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
              <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto mb-2" />
              <h2 className="text-lg font-bold text-slate-800">Akses Terbatas</h2>
              <p className="text-sm text-slate-600 mt-1">{initialError}</p>
            </div>
          ) : (
            <>
              {initialData?.needsLayananMigration && activeTab !== 'DATA_MT' && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs">
                  <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <p className="font-bold">Tabel layanan_majelis_taklim belum dibuat</p>
                    <p className="mt-0.5">
                      Jalankan <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">docs/sql/layanan_majelis_taklim.sql</code> pada Supabase SQL Editor, lalu muat ulang halaman.
                    </p>
                  </div>
                </div>
              )}

              {/* Tabs */}
              <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
                {[
                  { id: 'DATA_MT' as const, label: 'Data Majelis Taklim', count: counts.master, icon: BookOpen },
                  { id: 'SKT_BARU' as const, label: 'Penerbitan SKT Baru', count: counts.sktBaru, icon: FileText },
                  { id: 'PERPANJANGAN' as const, label: 'Perpanjangan SKT', count: counts.perpanjangan, icon: RefreshCw },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                        activeTab === t.id
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] ${
                          activeTab === t.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {t.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Filter Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama Majelis Taklim, nomor SKT, ketua, atau kecamatan..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {activeTab === 'DATA_MT' ? (
                  <>
                    <select
                      value={kuaLock || kecFilter}
                      disabled={Boolean(kuaLock)}
                      onChange={(e) => setKecFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm disabled:bg-slate-100"
                    >
                      {!kuaLock && <option value="ALL">Semua Kecamatan</option>}
                      {(initialData?.kecamatanOptions || []).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                    <select
                      value={masaFilter}
                      onChange={(e) => setMasaFilter(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm"
                    >
                      <option value="ALL">Semua Masa Berlaku</option>
                      <option value="AKTIF">Aktif</option>
                      <option value="AKAN_BERAKHIR">Akan Berakhir (&lt; 6 bln)</option>
                      <option value="KEDALUWARSA">Kedaluwarsa</option>
                      <option value="BELUM_DIATUR">Belum Diatur</option>
                    </select>
                  </>
                ) : (
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm"
                  >
                    <option value="ALL">Semua Status</option>
                    {STATUS_LAYANAN_MT_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* TAB 1: Data Master */}
              {activeTab === 'DATA_MT' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  {filteredMaster.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-700">Belum ada data Majelis Taklim</p>
                      <p className="text-xs text-slate-500">
                        {canEditMaster
                          ? 'Klik "Import Excel SIMPENAIS" untuk memuat data langsung dari hasil export SIMPENAIS.'
                          : 'Belum ada data Majelis Taklim pada wilayah kecamatan Anda.'}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            <th className="py-3 px-4 w-10 text-center">No</th>
                            <th className="py-3 px-4 min-w-[230px]">Majelis Taklim & No. SKT</th>
                            <th className="py-3 px-4 min-w-[160px]">Ketua & Wilayah</th>
                            <th className="py-3 px-4 text-center">Jamaah</th>
                            <th className="py-3 px-4 min-w-[150px]">Masa Berlaku (5 Thn)</th>
                            <th className="py-3 px-4">Dokumen</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredMaster.map((m, idx) => {
                            const masa = getMasaBerlakuStatus(m.tanggal_berakhir_skt);
                            return (
                              <tr key={m.id} className="hover:bg-emerald-50/30 align-top">
                                <td className="py-3 px-4 text-center font-bold text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-3 px-4 space-y-0.5">
                                  <p className="font-bold text-slate-800">{m.nama_majelis_taklim}</p>
                                  <p className="font-mono text-[11px] text-emerald-800">{m.nomor_skt}</p>
                                  {m.afiliasi && (
                                    <p className="text-[10px] text-slate-500">{m.afiliasi}</p>
                                  )}
                                </td>
                                <td className="py-3 px-4 space-y-0.5">
                                  <p className="font-medium text-slate-800">{m.ketua_pimpinan || '-'}</p>
                                  <p className="text-[11px] text-slate-500">
                                    {[m.kelurahan, m.kecamatan].filter(Boolean).join(', ') || '-'}
                                  </p>
                                </td>
                                <td className="py-3 px-4 text-center font-bold text-slate-700">
                                  {m.jumlah_jamaah_fix ?? '-'}
                                </td>
                                <td className="py-3 px-4 space-y-1">
                                  <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${masa.badgeClass}`}>
                                    {masa.label}
                                  </span>
                                  {m.tanggal_berakhir_skt && (
                                    <p className="text-[10px] text-slate-500">
                                      s.d. {formatTanggalIndo(m.tanggal_berakhir_skt)}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3 px-4 space-y-1">
                                  {m.sk_pengurus_url && (
                                    <a href={m.sk_pengurus_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100">
                                      SK <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}{' '}
                                  {m.foto_kegiatan_url && (
                                    <a href={m.foto_kegiatan_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold hover:bg-blue-100">
                                      Foto <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMasterTarget(m);
                                        setMasterModalMode('view');
                                        setMasterModalOpen(true);
                                      }}
                                      title="Lihat Detail"
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                    {canEditMaster && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setMasterTarget(m);
                                            setMasterModalMode('edit');
                                            setMasterModalOpen(true);
                                          }}
                                          title="Edit"
                                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMaster(m)}
                                          title="Hapus"
                                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2 & 3: Layanan SKT Baru / Perpanjangan */}
              {activeTab !== 'DATA_MT' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  {filteredLayanan.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-700">
                        Belum ada data {getJenisMtLabel(currentLayananJenis)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Klik tombol tambah di kanan atas untuk mencatat permohonan baru.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            <th className="py-3 px-4 w-10 text-center">No</th>
                            <th className="py-3 px-4 min-w-[210px]">Majelis Taklim & Pemohon</th>
                            <th className="py-3 px-4 min-w-[180px]">SKT & Masa Berlaku</th>
                            <th className="py-3 px-4 min-w-[150px]">Berkas</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right min-w-[220px]">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredLayanan.map((it, idx) => (
                            <tr key={it.id} className="hover:bg-emerald-50/30 align-top">
                              <td className="py-3.5 px-4 text-center font-bold text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3.5 px-4 space-y-0.5">
                                <p className="font-bold text-slate-800">{it.nama_majelis_taklim}</p>
                                <p className="text-[11px] text-slate-500">
                                  Ketua: {it.ketua_pimpinan || '-'}
                                  {it.kecamatan ? ` • ${it.kecamatan}` : ''}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Permohonan: {it.nomor_surat_permohonan || '-'}
                                  {it.tanggal_surat_permohonan ? ` (${formatTanggalIndo(it.tanggal_surat_permohonan)})` : ''}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 space-y-0.5">
                                {it.nomor_skt_lama && (
                                  <p className="text-[10px] text-slate-500 font-mono">
                                    Lama: {it.nomor_skt_lama}
                                  </p>
                                )}
                                <p className="font-mono font-bold text-emerald-900">
                                  {it.nomor_skt_baru || 'Belum terbit'}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {it.tanggal_terbit_skt ? formatTanggalIndo(it.tanggal_terbit_skt) : '-'} s.d.{' '}
                                  {it.tanggal_berakhir_skt ? formatTanggalIndo(it.tanggal_berakhir_skt) : '-'}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 space-y-1">
                                {it.file_simpenais_url && (
                                  <a href={it.file_simpenais_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                    SIMPENAIS <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}{' '}
                                {it.file_final_url && (
                                  <a href={it.file_final_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                                    Final <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-block px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${getStatusSuratBadgeClass(it.status)}`}>
                                  {it.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLayananEditTarget(it);
                                      setLayananModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Kelola
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPrintTarget(it);
                                      setPrintMode('surat');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold"
                                  >
                                    <Printer className="w-3.5 h-3.5" /> Surat
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPrintTarget(it);
                                      setPrintMode('laporan');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                  >
                                    <ClipboardList className="w-3.5 h-3.5" /> Laporan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLayanan(it)}
                                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Master Modal */}
      {initialData && (
        <MajelisTaklimMasterModal
          open={masterModalOpen}
          mode={masterModalMode}
          item={masterTarget}
          kecamatanOptions={initialData.kecamatanOptions}
          onClose={() => setMasterModalOpen(false)}
          onSaved={(saved, isEdit) => {
            setMasterList((prev) =>
              isEdit ? prev.map((m) => (m.id === saved.id ? saved : m)) : [saved, ...prev]
            );
            setMasterModalOpen(false);
            triggerToast('success', 'Berhasil Disimpan', `${saved.nama_majelis_taklim} diperbarui.`);
          }}
        />
      )}

      {/* Layanan Modal */}
      {initialData && (
        <LayananMtFormModal
          open={layananModalOpen}
          defaultJenis={currentLayananJenis}
          editItem={layananEditTarget}
          masterList={masterList}
          pejabatOptions={initialData.pejabatOptions}
          profilKantorList={initialData.profilKantorList}
          kepalaKantor={initialData.kepalaKantor}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setLayananModalOpen(false)}
          onSaved={(saved, isEdit) => {
            setLayananList((prev) =>
              isEdit ? prev.map((m) => (m.id === saved.id ? saved : m)) : [saved, ...prev]
            );
            setLayananModalOpen(false);
            triggerToast('success', 'Layanan Disimpan', `${getJenisMtLabel(saved.jenis_layanan)} untuk ${saved.nama_majelis_taklim} berhasil disimpan.`);
          }}
        />
      )}

      {/* Print Modal */}
      {initialData && (
        <PrintSuratMtModal
          item={printTarget}
          initialMode={printMode}
          profilKantor={initialData.profilKantor}
          profilKantorList={initialData.profilKantorList}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setPrintTarget(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-2xl shadow-xl border p-4 flex items-start gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-950 text-white border-emerald-700'
              : 'bg-rose-950 text-white border-rose-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          )}
          <div className="text-xs">
            <p className="font-bold">{toast.title}</p>
            <p className="opacity-90 mt-0.5">{toast.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
