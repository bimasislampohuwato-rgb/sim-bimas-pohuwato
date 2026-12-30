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
  UserCheck,
  Image as ImageIcon,
  Calendar,
  Clock,
  MapPin,
  ShieldAlert,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Users,
  UserCog,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import RohaniwanFormModal from './RohaniwanFormModal';
import LaporanRohaniwanModal from './LaporanRohaniwanModal';
import DaftarRohaniwanTab from './DaftarRohaniwanTab';
import PejabatManagerTab from './PejabatManagerTab';
import { deleteRohaniwanItem } from '@/app/admin/kebimasislaman/_actions/rohaniwan';
import {
  JENIS_LAYANAN_OPTIONS,
  STATUS_LAYANAN_OPTIONS,
  formatTanggalIndo,
  getJenisBadgeClass,
  getJenisLayananLabel,
  getStatusBadgeClass,
  type LayananRohaniwanItem,
  type RohaniwanDaftarPetugasItem,
  type RohaniwanPageData,
  type RohaniwanPejabatItem,
} from '@/lib/rohaniwan/types';

interface RohaniwanClientProps {
  initialData: RohaniwanPageData | null;
  initialError: string | null;
}

export default function RohaniwanClient({ initialData, initialError }: RohaniwanClientProps) {
  const [activeTab, setActiveTab] = useState<'permohonan' | 'daftar_petugas' | 'pejabat'>('permohonan');
  const [items, setItems] = useState<LayananRohaniwanItem[]>(initialData?.items || []);
  const [daftarPetugasList, setDaftarPetugasList] = useState<RohaniwanDaftarPetugasItem[]>(
    initialData?.daftarPetugasList || []
  );
  const [pejabatList, setPejabatList] = useState<RohaniwanPejabatItem[]>(
    initialData?.pejabatList || []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [jenisFilter, setJenisFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [formInitialTab, setFormInitialTab] = useState<'permohonan' | 'pelaksanaan'>('permohonan');
  const [editingItem, setEditingItem] = useState<LayananRohaniwanItem | null>(null);

  const [reportItem, setReportItem] = useState<LayananRohaniwanItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LayananRohaniwanItem | null>(null);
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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (jenisFilter !== 'ALL' && item.jenis_layanan !== jenisFilter) return false;
      if (!q) return true;
      const petugasText = item.petugas_list
        .map((p) => `${p.nama_lengkap} ${p.nip} ${p.jabatan}`)
        .join(' ');
      const haystack = `${item.instansi_pemohon} ${item.nomor_surat_permohonan} ${item.nama_kegiatan} ${item.tempat_kegiatan} ${petugasText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, statusFilter, jenisFilter]);

  const stats = useMemo(() => {
    const total = items.length;
    const menunggu = items.filter((i) => i.status === 'Menunggu').length;
    const diproses = items.filter((i) => i.status === 'Diproses').length;
    const selesai = items.filter((i) => i.status === 'Selesai').length;
    return { total, menunggu, diproses, selesai };
  }, [items]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormInitialTab('permohonan');
    setFormOpen(true);
  };

  const handleOpenEdit = (item: LayananRohaniwanItem, tab: 'permohonan' | 'pelaksanaan') => {
    setEditingItem(item);
    setFormInitialTab(tab);
    setFormOpen(true);
  };

  const handleSaved = (saved: LayananRohaniwanItem, isEdit: boolean) => {
    setItems((prev) => {
      const next = isEdit ? prev.map((it) => (it.id === saved.id ? saved : it)) : [saved, ...prev];
      return next.sort((a, b) =>
        (b.tanggal_kegiatan || '').localeCompare(a.tanggal_kegiatan || '')
      );
    });
    setFormOpen(false);
    triggerToast(
      'success',
      isEdit ? 'Data Diperbarui' : 'Permohonan Ditambahkan',
      `"${saved.nama_kegiatan}" berhasil disimpan.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteRohaniwanItem(deleteTarget.id);
    setDeleting(false);
    if (!res.success) {
      triggerToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
    triggerToast('success', 'Data Dihapus', `"${deleteTarget.nama_kegiatan}" telah dihapus.`);
    setDeleteTarget(null);
  };

  const handleExportExcel = () => {
    if (filteredItems.length === 0) {
      triggerToast('error', 'Tidak Ada Data', 'Tidak ada data untuk diekspor ke Excel.');
      return;
    }

    const rows = filteredItems.map((it, idx) => ({
      No: idx + 1,
      'Jenis Layanan': getJenisLayananLabel(it.jenis_layanan),
      'Instansi/Lembaga Pemohon': it.instansi_pemohon,
      'Nomor Surat Permohonan': it.nomor_surat_permohonan,
      'Tanggal Surat Permohonan': it.tanggal_surat_permohonan,
      'Nama Kegiatan': it.nama_kegiatan,
      'Tanggal Kegiatan': it.tanggal_kegiatan,
      'Waktu Kegiatan': it.waktu_kegiatan,
      'Tempat Kegiatan': it.tempat_kegiatan,
      'Petugas Pelaksana': it.petugas_list
        .map((p) => `${p.nama_lengkap} (${p.nip || 'Non-ASN'} - ${p.pangkat_gol || '-'} - ${p.jabatan || '-'}) [${p.peran}]`)
        .join(' | '),
      'Surat Permohonan': it.file_surat_permohonan_url ? 'Ada' : 'Belum',
      'Surat Tugas': it.file_surat_tugas_url ? 'Ada' : 'Belum',
      'Jumlah Foto Kegiatan': it.foto_kegiatan_urls.length,
      Status: it.status,
      Catatan: it.catatan || '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rohaniwan & Doa');
    XLSX.writeFile(wb, `Rekap_Layanan_Rohaniwan_Doa_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
          {/* Page Header */}
          <div className="bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#047857] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-100 mb-2">
                Data Kebimasislaman • Admin Bimas & Admin KUA
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Layanan Rohaniwan & Pembaca Doa
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Pengelolaan permohonan, surat tugas, penugasan petugas, dokumentasi kegiatan, dan unduh laporan resmi dengan TTD Penanggung Jawab & Kepala Seksi Bimas Islam.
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
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md transition"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Permohonan
                </button>
              </div>
            )}
          </div>

          {/* Unauthorized */}
          {isUnauthorized ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Akses Terbatas</h2>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                {initialError || 'Halaman ini khusus untuk akun Admin Bimas Islam dan Super Admin.'}
              </p>
            </div>
          ) : (
            <>
              {/* Migration Banner */}
              {(initialData?.needsMigration || initialData?.needsMasterMigration) && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
                  <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                  <div className="text-xs leading-relaxed">
                    <p className="font-bold">Tabel database belum lengkap</p>
                    <p className="mt-0.5">
                      {initialData?.needsMigration && (
                        <>
                          Jalankan{' '}
                          <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">
                            docs/sql/layanan_rohaniwan.sql
                          </code>{' '}
                        </>
                      )}
                      {initialData?.needsMasterMigration && (
                        <>
                          Jalankan{' '}
                          <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-[11px]">
                            docs/sql/layanan_rohaniwan_master.sql
                          </code>{' '}
                        </>
                      )}
                      melalui Supabase SQL Editor, lalu muat ulang halaman ini.
                    </p>
                  </div>
                </div>
              )}

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('permohonan')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'permohonan'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  Permohonan & Pelaksanaan
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeTab === 'permohonan'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {items.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('daftar_petugas')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'daftar_petugas'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  Daftar Rohaniwan & Doa
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeTab === 'daftar_petugas'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {daftarPetugasList.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pejabat')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                    activeTab === 'pejabat'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <UserCog className="w-4 h-4" />
                  Pejabat & Penanggung Jawab
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      activeTab === 'pejabat'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {pejabatList.length}
                  </span>
                </button>
              </div>

              {activeTab === 'daftar_petugas' && initialData ? (
                <DaftarRohaniwanTab
                  daftarPetugasList={daftarPetugasList}
                  pegawaiOptions={initialData.pegawaiOptions}
                  onChange={setDaftarPetugasList}
                  onToast={triggerToast}
                />
              ) : activeTab === 'pejabat' && initialData ? (
                <PejabatManagerTab
                  pejabatList={pejabatList}
                  pegawaiOptions={initialData.pegawaiOptions}
                  onChange={setPejabatList}
                  onToast={triggerToast}
                />
              ) : (
                <>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    Total Permohonan
                  </p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{stats.total}</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">
                    Menunggu
                  </p>
                  <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.menunggu}</p>
                </div>
                <div className="bg-white rounded-2xl border border-blue-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wide">
                    Diproses
                  </p>
                  <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats.diproses}</p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                    Selesai
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.selesai}</p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari instansi, nomor surat, kegiatan, tempat, atau nama petugas..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={jenisFilter}
                  onChange={(e) => setJenisFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ALL">Semua Jenis Layanan</option>
                  {JENIS_LAYANAN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ALL">Semua Status</option>
                  {STATUS_LAYANAN_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Data Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {filteredItems.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">
                      {items.length === 0
                        ? 'Belum ada permohonan layanan'
                        : 'Tidak ada data yang sesuai filter'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {items.length === 0
                        ? 'Klik tombol "Tambah Permohonan" untuk mulai mencatat permintaan rohaniwan atau pembaca doa.'
                        : 'Coba ubah kata kunci pencarian atau filter status.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3 px-4 w-10 text-center">No</th>
                          <th className="py-3 px-4 min-w-[230px]">Permohonan</th>
                          <th className="py-3 px-4 min-w-[230px]">Kegiatan & Jadwal</th>
                          <th className="py-3 px-4 min-w-[200px]">Petugas Pelaksana</th>
                          <th className="py-3 px-4 min-w-[140px]">Dokumen</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right min-w-[220px]">Aksi</th>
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
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${getJenisBadgeClass(item.jenis_layanan)}`}
                              >
                                {getJenisLayananLabel(item.jenis_layanan)}
                              </span>
                              <p className="font-bold text-slate-800 leading-snug">
                                {item.instansi_pemohon}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                No: <span className="font-medium text-slate-700">{item.nomor_surat_permohonan}</span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Tgl Surat: {formatTanggalIndo(item.tanggal_surat_permohonan)}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 space-y-1">
                              <p className="font-bold text-slate-800 leading-snug">
                                {item.nama_kegiatan}
                              </p>
                              <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                {formatTanggalIndo(item.tanggal_kegiatan, true)}
                              </p>
                              <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                {item.waktu_kegiatan}
                              </p>
                              <p className="text-[11px] text-slate-600 flex items-start gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{item.tempat_kegiatan}</span>
                              </p>
                            </td>

                            <td className="py-3.5 px-4 space-y-1.5">
                              {item.petugas_list.length > 0 ? (
                                item.petugas_list.map((p) => (
                                  <div
                                    key={p.id}
                                    className="p-2 rounded-lg bg-slate-50 border border-slate-200"
                                  >
                                    <p className="font-bold text-slate-800 leading-tight">
                                      {p.nama_lengkap}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                      {p.nip ? `NIP. ${p.nip}` : 'Non-ASN'}
                                      {p.pangkat_gol ? ` • ${p.pangkat_gol}` : ''}
                                    </p>
                                    <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                                      {p.peran}
                                      {p.jabatan ? ` — ${p.jabatan}` : ''}
                                    </p>
                                  </div>
                                ))
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item, 'pelaksanaan')}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-lg transition"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> Tetapkan Petugas
                                </button>
                              )}
                            </td>

                            <td className="py-3.5 px-4 space-y-1.5">
                              {item.file_surat_permohonan_url ? (
                                <a
                                  href={item.file_surat_permohonan_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100 transition"
                                >
                                  <FileText className="w-3 h-3" /> Surat Permohonan
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (
                                <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[10px] font-semibold">
                                  SP Belum Ada
                                </span>
                              )}

                              <div>
                                {item.file_surat_tugas_url ? (
                                  <a
                                    href={item.file_surat_tugas_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold hover:bg-blue-100 transition"
                                  >
                                    <FileText className="w-3 h-3" /> Surat Tugas
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                ) : (
                                  <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[10px] font-semibold">
                                    ST Belum Ada
                                  </span>
                                )}
                              </div>

                              <div>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold ${
                                    item.foto_kegiatan_urls.length > 0
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-slate-100 text-slate-400'
                                  }`}
                                >
                                  <ImageIcon className="w-3 h-3" />
                                  {item.foto_kegiatan_urls.length} Foto
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${getStatusBadgeClass(item.status)}`}
                              >
                                {item.status}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item, 'permohonan')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
                                  title="Edit Permohonan"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(item, 'pelaksanaan')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold transition"
                                  title="Input Petugas & Dokumen Pelaksanaan"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> Pelaksanaan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReportItem(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                                  title="Unduh Laporan PDF"
                                >
                                  <Printer className="w-3.5 h-3.5" /> Laporan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                                  title="Hapus Data"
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
            </>
          )}
        </main>
      </div>

      {/* Form Modal */}
      {initialData && (
        <RohaniwanFormModal
          open={formOpen}
          initialTab={formInitialTab}
          editItem={editingItem}
          daftarPetugasList={daftarPetugasList}
          pejabatList={pejabatList}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
        />
      )}

      {/* Printable PDF Report Modal */}
      {initialData && (
        <LaporanRohaniwanModal
          item={reportItem}
          profilKantor={initialData.profilKantor}
          pejabatList={pejabatList}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setReportItem(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">Hapus Data Permohonan?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Data <strong>{deleteTarget.nama_kegiatan}</strong> dari{' '}
                  <strong>{deleteTarget.instansi_pemohon}</strong> akan dihapus permanen.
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
