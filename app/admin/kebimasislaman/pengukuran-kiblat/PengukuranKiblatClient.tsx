'use client';

import React, { useMemo, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import Link from 'next/link';
import {
  Compass,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  ClipboardList,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Database,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import PengukuranKiblatFormModal from './PengukuranKiblatFormModal';
import PrintLaporanKiblatModal from './PrintLaporanKiblatModal';
import { deletePengukuranKiblatItem } from '@/app/admin/kebimasislaman/_actions/pengukuran-kiblat';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import {
  STATUS_PENGUKURAN_KIBLAT_OPTIONS,
  getStatusPengukuranBadge,
  type PengukuranKiblatItem,
  type PengukuranKiblatPageData,
} from '@/lib/kiblat/permohonan-types';

interface PengukuranKiblatClientProps {
  initialData: PengukuranKiblatPageData | null;
  initialError: string | null;
}

export default function PengukuranKiblatClient({
  initialData,
  initialError,
}: PengukuranKiblatClientProps) {
  const [items, setItems] = useState<PengukuranKiblatItem[]>(initialData?.items || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PengukuranKiblatItem | null>(null);
  const [printTarget, setPrintTarget] = useState<PengukuranKiblatItem | null>(null);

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
    return items.filter((it) => {
      if (statusFilter !== 'ALL' && it.status !== statusFilter) return false;
      if (!q) return true;
      return `${it.nama_masjid} ${it.kecamatan || ''} ${it.nama_pemohon || ''} ${it.nomor_surat_permohonan || ''} ${it.nomor_register || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, searchQuery, statusFilter]);

  const stats = useMemo(() => ({
    total: items.length,
    menunggu: items.filter((i) => i.status === 'Menunggu Pengukuran').length,
    diukur: items.filter((i) => i.status === 'Sudah Diukur' || i.status === 'Menunggu TTE').length,
    selesai: items.filter((i) => i.status === 'Selesai').length,
  }), [items]);

  const handleExportExcel = () => {
    const rows = filteredItems.map((it, idx) => ({
      No: idx + 1,
      Jenis: it.jenis_lembaga,
      'Nama Masjid / Mushalla': it.nama_masjid,
      Kecamatan: it.kecamatan || '',
      Alamat: it.alamat || '',
      'Nama Pemohon': it.nama_pemohon || '',
      'No. Permohonan': it.nomor_surat_permohonan || '',
      'Tgl. Permohonan': it.tanggal_surat_permohonan || '',
      'Tgl. Pengukuran': it.tanggal_pengukuran || '',
      'Azimut Kiblat (°)': it.azimut_kiblat ?? '',
      'No. Register': it.nomor_register || '',
      Status: it.status,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Pengukuran Kiblat Baru');
    XLSX.writeFile(wb, `Permohonan_Pengukuran_Kiblat_${new Date().toISOString().slice(0, 10)}.xlsx`);
    triggerToast('success', 'Export Berhasil', `${rows.length} data diekspor ke Excel.`);
  };

  const handleDelete = async (it: PengukuranKiblatItem) => {
    if (!window.confirm(`Hapus permohonan pengukuran "${it.nama_masjid}"?`)) return;
    const res = await deletePengukuranKiblatItem(it.id);
    if (!res.success) {
      triggerToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== it.id));
    triggerToast('success', 'Dihapus', `${it.nama_masjid} berhasil dihapus.`);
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
                Layanan 1 — Berdasarkan Permohonan • SLA 2 Hari Kerja • Gratis
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <Compass className="w-6 h-6 text-amber-300" />
                Permohonan Pengukuran Arah Kiblat (Masjid Baru)
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Catat permohonan pengukuran arah kiblat untuk masjid/mushalla baru yang belum terdaftar, lengkap dengan 3 syarat SP, hasil ukur lapangan, sertifikat final, dan laporan layanan.
              </p>
            </div>

            {!isUnauthorized && initialData && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href="/admin/kebimasislaman?menu=kiblat"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold"
                >
                  Program Kalibrasi <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold"
                >
                  <Download className="w-4 h-4" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md"
                >
                  <Plus className="w-4 h-4" /> Tambah Permohonan
                </button>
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
              {initialData?.needsMigration && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs">
                  <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <p className="font-bold">Tabel layanan_pengukuran_kiblat belum dibuat</p>
                    <p className="mt-0.5">
                      Jalankan <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">docs/sql/layanan_pengukuran_kiblat.sql</code> pada Supabase SQL Editor.
                    </p>
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Total Permohonan</p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{stats.total}</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-amber-700 uppercase">Menunggu Ukur</p>
                  <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.menunggu}</p>
                </div>
                <div className="bg-white rounded-2xl border border-blue-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-blue-700 uppercase">Proses / TTE</p>
                  <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats.diukur}</p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase">Selesai</p>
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
                    placeholder="Cari nama masjid baru, kecamatan, pemohon, atau nomor surat..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm"
                >
                  <option value="ALL">Semua Status</option>
                  {STATUS_PENGUKURAN_KIBLAT_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              {/* Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {filteredItems.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <Compass className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">Belum ada permohonan pengukuran arah kiblat</p>
                    <p className="text-xs text-slate-500">Klik "Tambah Permohonan" untuk mencatat permintaan baru.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3 px-4 w-10 text-center">No</th>
                          <th className="py-3 px-4 min-w-[220px]">Masjid / Mushalla Baru</th>
                          <th className="py-3 px-4 min-w-[180px]">Hasil Ukur & Register</th>
                          <th className="py-3 px-4 min-w-[140px]">Berkas</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right min-w-[190px]">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((it, idx) => (
                          <tr key={it.id} className="hover:bg-emerald-50/30 align-top">
                            <td className="py-3.5 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                            <td className="py-3.5 px-4 space-y-0.5">
                              <p className="font-bold text-slate-800">{it.nama_masjid}</p>
                              <p className="text-[11px] text-slate-500">
                                {it.jenis_lembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid'} • {it.kecamatan || '-'}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Pemohon: {it.nama_pemohon || '-'} ({it.tanggal_surat_permohonan ? formatTanggalIndo(it.tanggal_surat_permohonan) : '-'})
                              </p>
                            </td>
                            <td className="py-3.5 px-4 space-y-0.5">
                              <p className="font-bold text-emerald-900">
                                {it.azimut_kiblat !== null ? `Kiblat: ${it.azimut_kiblat}°` : 'Belum diukur'}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Tgl Ukur: {it.tanggal_pengukuran ? formatTanggalIndo(it.tanggal_pengukuran) : '-'}
                              </p>
                              {it.nomor_register && (
                                <p className="font-mono text-[10px] text-slate-600">{it.nomor_register}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 space-y-1">
                              {it.file_surat_permohonan_url && (
                                <a href={it.file_surat_permohonan_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                  Permohonan <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}{' '}
                              {it.file_final_url && (
                                <a href={it.file_final_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                                  Final <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={`inline-block px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${getStatusPengukuranBadge(it.status)}`}>
                                {it.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditTarget(it);
                                    setFormOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                                >
                                  <Pencil className="w-3.5 h-3.5" /> Kelola
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPrintTarget(it)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                >
                                  <ClipboardList className="w-3.5 h-3.5" /> Laporan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(it)}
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
            </>
          )}
        </main>
      </div>

      {initialData && (
        <PengukuranKiblatFormModal
          open={formOpen}
          editItem={editTarget}
          kecamatanOptions={initialData.kecamatanOptions}
          pejabatOptions={initialData.pejabatOptions}
          kepalaKantor={initialData.kepalaKantor}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setFormOpen(false)}
          onSaved={(saved, isEdit) => {
            setItems((prev) =>
              isEdit ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev]
            );
            setFormOpen(false);
            triggerToast('success', 'Data Disimpan', `Permohonan pengukuran ${saved.nama_masjid} berhasil disimpan.`);
          }}
        />
      )}

      {initialData && (
        <PrintLaporanKiblatModal
          item={printTarget}
          profilKantor={initialData.profilKantor}
          kasiBimas={initialData.kasiBimas}
          currentUser={initialData.currentUser}
          onClose={() => setPrintTarget(null)}
        />
      )}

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
