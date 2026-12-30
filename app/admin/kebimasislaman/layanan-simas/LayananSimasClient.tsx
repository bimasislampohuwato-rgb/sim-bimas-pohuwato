'use client';

import React, { useMemo, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus,
  Search,
  Download,
  FileText,
  Printer,
  Edit3,
  Trash2,
  ClipboardList,
  ShieldAlert,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  FileCheck2,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import LayananSimasFormModal from './LayananSimasFormModal';
import PrintSuratSimasModal from './PrintSuratSimasModal';
import { deleteLayananSimasItem } from '@/app/admin/kebimasislaman/_actions/layanan-simas';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import {
  STATUS_SURAT_OPTIONS,
  getJenisSuratBadgeClass,
  getJenisSuratLabel,
  getStatusSuratBadgeClass,
  type JenisSuratSimas,
  type LayananSimasPageData,
  type LayananSuratSimasItem,
} from '@/lib/layanan-simas/types';

interface LayananSimasClientProps {
  initialData: LayananSimasPageData | null;
  initialError: string | null;
}

export default function LayananSimasClient({
  initialData,
  initialError,
}: LayananSimasClientProps) {
  const [activeTab, setActiveTab] = useState<JenisSuratSimas>('SURAT_KETERANGAN');
  const [items, setItems] = useState<LayananSuratSimasItem[]>(initialData?.items || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LayananSuratSimasItem | null>(null);

  const [printItem, setPrintItem] = useState<LayananSuratSimasItem | null>(null);
  const [printMode, setPrintMode] = useState<'surat' | 'laporan'>('surat');

  const [deleteTarget, setDeleteTarget] = useState<LayananSuratSimasItem | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const tabItems = useMemo(
    () => items.filter((item) => item.jenis_surat === activeTab),
    [items, activeTab]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabItems.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${item.nama_masjid} ${item.id_masjid_simas || ''} ${item.nomor_surat_keluar || ''} ${item.nomor_surat_permohonan || ''} ${item.nama_pemohon || ''} ${item.kecamatan || ''} ${item.pejabat_nama || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [tabItems, searchQuery, statusFilter]);

  const countsByTab = useMemo(() => {
    return {
      skt: items.filter((i) => i.jenis_surat === 'SURAT_KETERANGAN').length,
      rek: items.filter((i) => i.jenis_surat === 'REKOMENDASI').length,
    };
  }, [items]);

  const stats = useMemo(() => {
    const total = tabItems.length;
    const draft = tabItems.filter((i) => i.status === 'Draft').length;
    const menungguTtd = tabItems.filter((i) => i.status === 'Menunggu TTD').length;
    const selesai = tabItems.filter((i) => i.status === 'Selesai').length;
    return { total, draft, menungguTtd, selesai };
  }, [tabItems]);

  const handleSaved = (saved: LayananSuratSimasItem, isEdit: boolean) => {
    setItems((prev) =>
      isEdit ? prev.map((it) => (it.id === saved.id ? saved : it)) : [saved, ...prev]
    );
    setFormOpen(false);
    triggerToast(
      'success',
      isEdit ? 'Data Surat Diperbarui' : 'Data Surat Ditambahkan',
      `${getJenisSuratLabel(saved.jenis_surat)} untuk ${saved.nama_masjid} berhasil disimpan.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteLayananSimasItem(deleteTarget.id);
    setDeleting(false);
    if (!res.success) {
      triggerToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
    triggerToast('success', 'Data Dihapus', `${deleteTarget.nama_masjid} berhasil dihapus.`);
    setDeleteTarget(null);
  };

  const handleExportExcel = () => {
    if (filteredItems.length === 0) {
      triggerToast('error', 'Tidak Ada Data', 'Tidak ada data untuk diekspor ke Excel.');
      return;
    }
    const rows = filteredItems.map((it, idx) => ({
      No: idx + 1,
      'Jenis Surat': getJenisSuratLabel(it.jenis_surat),
      'Jenis Lembaga': it.jenis_lembaga,
      'Nama Pemohon': it.nama_pemohon || '',
      'Kategori Pemohon': it.kategori_pemohon === 'LEMBAGA_ORMAS' ? 'Lembaga/Ormas Islam' : 'Masjid/Mushalla',
      'No. Surat Permohonan': it.nomor_surat_permohonan || '',
      'Tgl. Surat Permohonan': it.tanggal_surat_permohonan || '',
      'Tgl. Berkas Lengkap': it.tanggal_berkas_lengkap || '',
      'No. Tiket PTSP': it.nomor_tiket_ptsp || '',
      'Nama Masjid / Mushalla': it.nama_masjid,
      'Nomor ID SIMAS': it.id_masjid_simas || '',
      Tipologi: it.tipologi || '',
      Kecamatan: it.kecamatan || '',
      Alamat: it.alamat || '',
      'Nomor Surat Keluar': it.nomor_surat_keluar || '',
      'Tanggal Surat Keluar': it.tanggal_surat_keluar || '',
      'Pejabat TTD': it.pejabat_nama || '',
      'NIP Pejabat': it.pejabat_nip || '',
      'Jabatan Pejabat': it.pejabat_jabatan || '',
      'File Draft SIMAS': it.file_simas_url ? 'Ada' : 'Belum',
      'File Final (TTD & Cap)': it.file_final_url ? 'Ada' : 'Belum',
      Status: it.status,
      Catatan: it.catatan || '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    const tabLabel = activeTab === 'REKOMENDASI' ? 'Rekomendasi' : 'Surat_Keterangan';
    XLSX.utils.book_append_sheet(wb, ws, tabLabel);
    XLSX.writeFile(
      wb,
      `Rekap_${tabLabel}_SIMAS_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    triggerToast('success', 'Export Berhasil', `${rows.length} data diekspor ke Excel.`);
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
                Masjid & Mushalla • Admin Bimas & Admin KUA
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Surat Keterangan Terdaftar & Rekomendasi (SIMAS)
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Arsipkan file SIMAS, lengkapi nomor surat & pejabat TTD, cetak draft surat resmi yang rapi, unggah scan final (TTD & cap), dan cetak laporan layanan.
              </p>
            </div>

            {!isUnauthorized && initialData && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold transition"
                >
                  <Download className="w-4 h-4" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md transition"
                >
                  <Plus className="w-4 h-4" />
                  {activeTab === 'REKOMENDASI' ? 'Tambah Rekomendasi' : 'Tambah Surat Keterangan'}
                </button>
              </div>
            )}
          </div>

          {isUnauthorized ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Akses Terbatas</h2>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                {initialError || 'Menu ini khusus untuk akun Admin Bimas Islam dan Super Admin.'}
              </p>
            </div>
          ) : (
            <>
              {initialData?.needsMigration && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
                  <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                  <div className="text-xs leading-relaxed">
                    <p className="font-bold">Tabel database belum dibuat</p>
                    <p className="mt-0.5">
                      Jalankan skrip SQL di{' '}
                      <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">
                        docs/sql/layanan_surat_simas.sql
                      </code>{' '}
                      melalui Supabase SQL Editor, lalu muat ulang halaman ini.
                    </p>
                  </div>
                </div>
              )}

              {/* Tabs: Surat Keterangan | Rekomendasi */}
              <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('SURAT_KETERANGAN');
                    setStatusFilter('ALL');
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'SURAT_KETERANGAN'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  Surat Keterangan
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeTab === 'SURAT_KETERANGAN'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {countsByTab.skt}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('REKOMENDASI');
                    setStatusFilter('ALL');
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'REKOMENDASI'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4" />
                  Rekomendasi
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeTab === 'REKOMENDASI'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {countsByTab.rek}
                  </span>
                </button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    Total {activeTab === 'REKOMENDASI' ? 'Rekomendasi' : 'Surat Keterangan'}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{stats.total}</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">
                    Draft
                  </p>
                  <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.draft}</p>
                </div>
                <div className="bg-white rounded-2xl border border-blue-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wide">
                    Menunggu TTD
                  </p>
                  <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats.menungguTtd}</p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                    Selesai (TTD & Cap)
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.selesai}</p>
                </div>
              </div>

              {/* Filter */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama masjid/mushalla, ID SIMAS, nomor surat, kecamatan, atau pejabat..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ALL">Semua Status</option>
                  {STATUS_SURAT_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {filteredItems.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">
                      {items.length === 0
                        ? 'Belum ada Surat Keterangan atau Rekomendasi'
                        : 'Tidak ada data yang sesuai filter'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {items.length === 0
                        ? 'Klik "Tambah Surat" untuk memulai dari upload file SIMAS.'
                        : 'Coba ubah kata kunci pencarian atau filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3 px-4 w-10 text-center">No</th>
                          <th className="py-3 px-4 min-w-[230px]">Masjid / Mushalla</th>
                          <th className="py-3 px-4 min-w-[200px]">Nomor & Pejabat TTD</th>
                          <th className="py-3 px-4 min-w-[160px]">Berkas</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right min-w-[230px]">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredItems.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-emerald-50/30 transition align-top">
                            <td className="py-3.5 px-4 text-center font-bold text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-3.5 px-4 space-y-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${getJenisSuratBadgeClass(item.jenis_surat)}`}
                              >
                                {getJenisSuratLabel(item.jenis_surat)}
                              </span>
                              <p className="font-bold text-slate-800">{item.nama_masjid}</p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                {item.id_masjid_simas || 'No ID SIMAS'}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {item.tipologi || item.jenis_lembaga}
                                {item.kecamatan ? ` • Kec. ${item.kecamatan}` : ''}
                              </p>
                              {(item.nomor_surat_permohonan || item.nama_pemohon) && (
                                <p className="text-[10px] text-slate-500 pt-0.5">
                                  Permohonan: {item.nomor_surat_permohonan || '-'}
                                  {item.tanggal_surat_permohonan
                                    ? ` (${formatTanggalIndo(item.tanggal_surat_permohonan)})`
                                    : ''}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 space-y-1">
                              <p className="font-bold text-slate-800">
                                {item.nomor_surat_keluar || (
                                  <span className="text-slate-400 font-normal italic">
                                    Belum bernomor
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Tgl: {formatTanggalIndo(item.tanggal_surat_keluar)}
                              </p>
                              <p className="text-[11px] text-slate-700 font-medium">
                                {item.pejabat_nama || '-'}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {item.pejabat_jabatan || ''}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 space-y-1.5">
                              {item.file_simas_url ? (
                                <a
                                  href={item.file_simas_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100"
                                >
                                  <FileText className="w-3 h-3" /> File SIMAS
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (
                                <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[10px] font-semibold">
                                  SIMAS Belum Ada
                                </span>
                              )}

                              <div>
                                {item.file_final_url ? (
                                  <a
                                    href={item.file_final_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold hover:bg-blue-100"
                                  >
                                    <FileCheck2 className="w-3 h-3" /> File Final (TTD & Cap)
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                ) : (
                                  <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[10px] font-semibold">
                                    Final Belum Ada
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${getStatusSuratBadgeClass(item.status)}`}
                              >
                                {item.status}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setFormOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Kelola
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPrintItem(item);
                                    setPrintMode('surat');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold"
                                  title="Cetak Draft Surat Resmi"
                                >
                                  <Printer className="w-3.5 h-3.5" /> Surat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPrintItem(item);
                                    setPrintMode('laporan');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                  title="Cetak Laporan Layanan"
                                >
                                  <ClipboardList className="w-3.5 h-3.5" /> Laporan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                                  title="Hapus"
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
            </>
          )}
        </main>
      </div>

      {/* Form Modal */}
      {initialData && (
        <LayananSimasFormModal
          open={formOpen}
          defaultJenisSurat={activeTab}
          editItem={editingItem}
          masjidOptions={initialData.masjidOptions}
          pejabatOptions={initialData.pejabatOptions}
          profilKantorList={initialData.profilKantorList}
          kepalaKantor={initialData.kepalaKantor}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
        />
      )}

      {/* Print Surat & Laporan Modal */}
      {initialData && (
        <PrintSuratSimasModal
          item={printItem}
          initialMode={printMode}
          profilKantor={initialData.profilKantor}
          profilKantorList={initialData.profilKantorList}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setPrintItem(null)}
        />
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">Hapus Data Surat?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Data <strong>{getJenisSuratLabel(deleteTarget.jenis_surat)}</strong> untuk{' '}
                  <strong>{deleteTarget.nama_masjid}</strong> akan dihapus permanen.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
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
