'use client';

import React, { useMemo, useState, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Users,
  Plus,
  Upload,
  Download,
  Search,
  Eye,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Database,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import {
  deleteOrmasIslamItem,
  saveOrmasIslamItem,
} from '@/app/admin/kebimasislaman/_actions/ormas-islam';
import {
  STATUS_ORMAS_OPTIONS,
  getStatusOrmasBadge,
  type OrmasIslamItem,
  type OrmasIslamPageData,
  type StatusKeaktifanOrmas,
} from '@/lib/ormas-islam/types';

interface OrmasIslamClientProps {
  initialData: OrmasIslamPageData | null;
  initialError: string | null;
}

async function uploadOrmasFile(
  file: File,
  folder: 'ormas-sk' | 'ormas-foto'
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await fetch('/api/kebimasislaman/modul/upload', { method: 'POST', body: fd });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.error || 'Upload gagal.');
  return { url: json.url, name: json.name || file.name };
}

export default function OrmasIslamClient({
  initialData,
  initialError,
}: OrmasIslamClientProps) {
  const [items, setItems] = useState<OrmasIslamItem[]>(initialData?.items || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [kecFilter, setKecFilter] = useState(initialData?.kuaKecamatanLock || 'ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'view' | 'create' | 'edit'>('create');
  const [editing, setEditing] = useState<OrmasIslamItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [uploadingSk, setUploadingSk] = useState(false);

  // Form fields
  const [form, setForm] = useState<Partial<OrmasIslamItem>>({});

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);
  const notify = useCallback((type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    window.setTimeout(() => setToast((p) => (p?.title === title ? null : p)), 4500);
  }, []);

  const canEdit = Boolean(initialData?.isAdminBimas || initialData?.isSuperAdmin);
  const kuaLock = initialData?.kuaKecamatanLock || null;

  const openModal = (mode: 'view' | 'create' | 'edit', item: OrmasIslamItem | null) => {
    setModalMode(mode);
    setEditing(item);
    setFormErr(null);
    setForm(
      item
        ? { ...item }
        : {
            nama_lembaga: '',
            nomor: '',
            bidang: '',
            nama_ketua: '',
            pendidikan_ketua: '',
            afiliasi: '',
            tahun_berdiri: null,
            jumlah_pengurus_l: 0,
            jumlah_pengurus_p: 0,
            sumber_dana: '',
            izin_organisasi: '',
            no_akte_notaris: '',
            instansi_mengeluarkan: '',
            kecamatan: '',
            alamat: '',
            status_keaktifan: 'Aktif',
            visi: '',
            misi: '',
            latar_belakang: '',
            tujuan_berdiri: '',
          }
    );
    setModalOpen(true);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (kecFilter !== 'ALL' && (it.kecamatan || '').toLowerCase() !== kecFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter !== 'ALL' && it.status_keaktifan !== statusFilter) return false;
      if (!q) return true;
      return `${it.nama_lembaga} ${it.nomor || ''} ${it.nama_ketua || ''} ${it.bidang || ''} ${it.afiliasi || ''} ${it.kecamatan || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, searchQuery, kecFilter, statusFilter]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });
      if (matrix.length < 2) throw new Error('File Excel kosong atau tidak memiliki baris data.');

      const headers = (matrix[0] || []).map((h) => String(h || '').trim().toLowerCase());
      const col = (aliases: string[]) => {
        for (const a of aliases) {
          const i = headers.findIndex((h) => h === a.toLowerCase());
          if (i >= 0) return i;
        }
        return -1;
      };
      const get = (row: any[], aliases: string[]) => {
        const i = col(aliases);
        return i >= 0 ? row[i] : '';
      };

      const rows = matrix.slice(1).map((r) => ({
        no_urut: get(r, ['no']),
        nomor: get(r, ['nomor', 'no skt', 'nomor skt']),
        nama_lembaga: get(r, ['nama lembaga/instansi', 'nama ormas', 'nama lembaga']),
        bidang: get(r, ['bidang']),
        nama_ketua: get(r, ['nama ketua/pimpinan', 'ketua']),
        pendidikan_ketua: get(r, ['pendidikan ketua/pimpinan']),
        afiliasi: get(r, ['afiliasi/induk organisasi', 'afiliasi']),
        tahun_berdiri: get(r, ['tahun berdiri']),
        kualifikasi_pendidikan_pengurus: get(r, ['kualifikasi pendidikan pengurus']),
        latar_pendidikan_pengurus: get(r, ['latar pendidikan pengurus']),
        jumlah_pengurus_l: get(r, ['jumlah pengurus laki-laki']),
        jumlah_pengurus_p: get(r, ['jumlah pengurus perempuan']),
        sumber_dana: get(r, ['sumber dana organisasi']),
        struktur_organisasi: get(r, ['struktur organisasi']),
        izin_organisasi: get(r, ['izin organisasi']),
        no_akte_notaris: get(r, ['no. akte notaris', 'no akte notaris']),
        instansi_mengeluarkan: get(r, ['instansi yang mengeluarkan']),
        rekening_bank: get(r, ['rekening bank']),
        nama_bank: get(r, ['nama bank']),
        no_rekening: get(r, ['no. rekening/giro', 'no rekening']),
        provinsi: get(r, ['propinsi', 'provinsi']),
        kabupaten_kota: get(r, ['kabupaten/kota']),
        kecamatan: get(r, ['kecamatan']),
        alamat: get(r, ['alamat']),
        situasi: get(r, ['situasi']),
        topografi: get(r, ['topografi']),
        geografi: get(r, ['geografi']),
        transportasi: get(r, ['transportasi']),
        status_tanah: get(r, ['status tanah']),
        nomor_sertifikat: get(r, ['nomor sertifikat']),
        luas_tanah: get(r, ['luas tanah']),
        luas_bangunan: get(r, ['luas bangunan']),
        papan_tulis: get(r, ['papan tulis']),
        lemari_arsip: get(r, ['lemari arsip']),
        meja_kursi: get(r, ['meja kursi']),
        unit_komputer: get(r, ['unit komputer']),
        alas_tikar: get(r, ['alas/tikar/karpet']),
        papan_nama: get(r, ['papan nama/plang']),
        latar_belakang: get(r, ['latar belakang/sejarah']),
        tujuan_berdiri: get(r, ['tujuan berdiri/dibentuk']),
        visi: get(r, ['visi']),
        misi: get(r, ['misi']),
      }));

      const res = await fetch('/api/kebimasislaman/ormas-islam/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Import gagal.');
      notify('success', 'Import Berhasil', `${json.count} data Ormas Islam berhasil disinkronkan.`);
      window.setTimeout(() => window.location.reload(), 900);
    } catch (err: any) {
      notify('error', 'Import Gagal', err?.message || 'Gagal membaca file Excel.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleExportExcel = () => {
    const rows = filteredItems.map((it, i) => ({
      No: i + 1,
      Nomor: it.nomor || '',
      'Nama Lembaga/Instansi': it.nama_lembaga,
      Bidang: it.bidang || '',
      'Nama Ketua/Pimpinan': it.nama_ketua || '',
      Afiliasi: it.afiliasi || '',
      'Tahun Berdiri': it.tahun_berdiri || '',
      'Pengurus L': it.jumlah_pengurus_l,
      'Pengurus P': it.jumlah_pengurus_p,
      'Izin Organisasi': it.izin_organisasi || '',
      'No. Akte Notaris': it.no_akte_notaris || '',
      Kecamatan: it.kecamatan || '',
      Alamat: it.alamat || '',
      Status: it.status_keaktifan,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Ormas Islam');
    XLSX.writeFile(wb, `Data_Ormas_Islam_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('success', 'Export Berhasil', `${rows.length} data diekspor.`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    const res = await saveOrmasIslamItem({
      ...form,
      id: modalMode === 'edit' ? editing?.id : undefined,
      nama_lembaga: String(form.nama_lembaga || ''),
    });
    setSaving(false);
    if (!res.success || !res.data) {
      setFormErr(res.error || 'Gagal menyimpan data.');
      return;
    }
    setItems((prev) =>
      modalMode === 'edit'
        ? prev.map((x) => (x.id === res.data!.id ? res.data! : x))
        : [res.data!, ...prev]
    );
    setModalOpen(false);
    notify('success', 'Data Disimpan', `${res.data.nama_lembaga} berhasil disimpan.`);
  };

  const handleDelete = async (it: OrmasIslamItem) => {
    if (!window.confirm(`Hapus data Ormas "${it.nama_lembaga}"?`)) return;
    const res = await deleteOrmasIslamItem(it.id);
    if (!res.success) {
      notify('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== it.id));
    notify('success', 'Dihapus', `${it.nama_lembaga} berhasil dihapus.`);
  };

  const readOnly = modalMode === 'view';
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
          <div className="bg-gradient-to-r from-[#064e3b] via-[#065f46] to-[#047857] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-100 mb-2">
                SIMPENAIS • Kompatibel 42 Kolom Export Excel
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <Users className="w-6 h-6 text-amber-300" />
                Data Ormas Keagamaan Islam
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Pendataan organisasi kemasyarakatan Islam tingkat kabupaten/kecamatan dengan dukungan import langsung dari template Excel SIMPENAIS.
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
                {canEdit && (
                  <>
                    <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportExcel} className="hidden" />
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-bold shadow-sm"
                    >
                      {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {importing ? 'Mengimpor...' : 'Import Excel SIMPENAIS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openModal('create', null)}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md"
                    >
                      <Plus className="w-4 h-4" /> Tambah Ormas
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {isUnauthorized ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
              <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">{initialError}</p>
            </div>
          ) : (
            <>
              {initialData?.needsMigration && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs">
                  <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                  <p>
                    Tabel <strong>ormas_islam</strong> belum dibuat. Jalankan{' '}
                    <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">docs/sql/kebimasislaman_3_modul_baru.sql</code>{' '}
                    di Supabase SQL Editor.
                  </p>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama ormas, nomor, ketua, bidang, atau afiliasi..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <select
                  value={kuaLock || kecFilter}
                  disabled={Boolean(kuaLock)}
                  onChange={(e) => setKecFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm disabled:bg-slate-100"
                >
                  {!kuaLock && <option value="ALL">Semua Kecamatan</option>}
                  {(initialData?.kecamatanOptions || []).map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm"
                >
                  <option value="ALL">Semua Status</option>
                  {STATUS_ORMAS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {filteredItems.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <Users className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">Belum ada data Ormas Keagamaan Islam</p>
                    <p className="text-xs text-slate-500">
                      {canEdit ? 'Gunakan tombol Import Excel SIMPENAIS atau Tambah Ormas.' : 'Belum ada data di kecamatan Anda.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3 px-4 w-10 text-center">No</th>
                          <th className="py-3 px-4 min-w-[220px]">Nama Lembaga / Ormas</th>
                          <th className="py-3 px-4 min-w-[160px]">Ketua & Afiliasi</th>
                          <th className="py-3 px-4 min-w-[150px]">Wilayah</th>
                          <th className="py-3 px-4 text-center">Pengurus (L/P)</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((it, idx) => (
                          <tr key={it.id} className="hover:bg-emerald-50/30 align-top">
                            <td className="py-3 px-4 text-center font-bold text-slate-500">{idx + 1}</td>
                            <td className="py-3 px-4 space-y-0.5">
                              <p className="font-bold text-slate-800">{it.nama_lembaga}</p>
                              <p className="text-[11px] font-mono text-emerald-800">{it.nomor || '-'}</p>
                              {it.bidang && <p className="text-[10px] text-slate-500">Bidang: {it.bidang}</p>}
                            </td>
                            <td className="py-3 px-4 space-y-0.5">
                              <p className="font-medium text-slate-800">{it.nama_ketua || '-'}</p>
                              {it.afiliasi && <p className="text-[10px] text-slate-500">{it.afiliasi}</p>}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              <p>{it.kecamatan || '-'}</p>
                              <p className="text-[10px] text-slate-400">{it.alamat || ''}</p>
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-slate-700">
                              {it.jumlah_pengurus_l} / {it.jumlah_pengurus_p}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${getStatusOrmasBadge(it.status_keaktifan)}`}>
                                {it.status_keaktifan}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button type="button" onClick={() => openModal('view', it)} title="Detail" className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {canEdit && (
                                  <>
                                    <button type="button" onClick={() => openModal('edit', it)} title="Edit" className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200">
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button type="button" onClick={() => handleDelete(it)} title="Hapus" className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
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

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between">
              <h2 className="text-base font-bold">
                {modalMode === 'view' ? 'Detail Ormas Islam' : modalMode === 'edit' ? 'Edit Ormas Islam' : 'Tambah Ormas Islam'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
                {formErr && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">{formErr}</div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nomor / Kode Ormas</label>
                    <input type="text" disabled={readOnly} value={form.nomor || ''} onChange={(e) => setForm({ ...form, nomor: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nama Lembaga/Instansi *</label>
                    <input type="text" required disabled={readOnly} value={form.nama_lembaga || ''} onChange={(e) => setForm({ ...form, nama_lembaga: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bidang</label>
                    <input type="text" disabled={readOnly} value={form.bidang || ''} onChange={(e) => setForm({ ...form, bidang: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Afiliasi / Induk Organisasi</label>
                    <input type="text" disabled={readOnly} value={form.afiliasi || ''} onChange={(e) => setForm({ ...form, afiliasi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nama Ketua / Pimpinan</label>
                    <input type="text" disabled={readOnly} value={form.nama_ketua || ''} onChange={(e) => setForm({ ...form, nama_ketua: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tahun Berdiri</label>
                    <input type="number" disabled={readOnly} value={form.tahun_berdiri ?? ''} onChange={(e) => setForm({ ...form, tahun_berdiri: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kecamatan</label>
                    <input type="text" disabled={readOnly} value={form.kecamatan || ''} onChange={(e) => setForm({ ...form, kecamatan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status Keaktifan</label>
                    <select disabled={readOnly} value={form.status_keaktifan || 'Aktif'} onChange={(e) => setForm({ ...form, status_keaktifan: e.target.value as StatusKeaktifanOrmas })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50">
                      {STATUS_ORMAS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Alamat Sekretariat</label>
                    <input type="text" disabled={readOnly} value={form.alamat || ''} onChange={(e) => setForm({ ...form, alamat: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Izin Organisasi</label>
                    <input type="text" disabled={readOnly} value={form.izin_organisasi || ''} onChange={(e) => setForm({ ...form, izin_organisasi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">No. Akte Notaris</label>
                    <input type="text" disabled={readOnly} value={form.no_akte_notaris || ''} onChange={(e) => setForm({ ...form, no_akte_notaris: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jml. Pengurus Laki-laki</label>
                    <input type="number" disabled={readOnly} value={form.jumlah_pengurus_l ?? 0} onChange={(e) => setForm({ ...form, jumlah_pengurus_l: Number(e.target.value || 0) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jml. Pengurus Perempuan</label>
                    <input type="number" disabled={readOnly} value={form.jumlah_pengurus_p ?? 0} onChange={(e) => setForm({ ...form, jumlah_pengurus_p: Number(e.target.value || 0) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Visi / Misi / Latar Belakang</label>
                  <textarea rows={3} disabled={readOnly} value={form.visi || ''} onChange={(e) => setForm({ ...form, visi: e.target.value })} placeholder="Visi organisasi..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50" />
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-800">SK Kepengurusan / AD-ART</p>
                    <p className="text-[11px] text-slate-500">{form.sk_name || 'Belum ada file'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {form.sk_url && (
                      <a href={form.sk_url} target="_blank" rel="noreferrer" className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1">
                        Lihat <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {!readOnly && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                        {uploadingSk ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        Upload SK
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setUploadingSk(true);
                            try {
                              const up = await uploadOrmasFile(f, 'ormas-sk');
                              setForm((prev) => ({ ...prev, sk_url: up.url, sk_name: up.name }));
                            } catch (err: any) {
                              setFormErr(err?.message || 'Upload gagal.');
                            } finally {
                              setUploadingSk(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold">
                  {readOnly ? 'Tutup' : 'Batal'}
                </button>
                {!readOnly && (
                  <button type="submit" disabled={saving || uploadingSk} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Simpan
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-2xl shadow-xl border p-4 flex items-start gap-3 ${toast.type === 'success' ? 'bg-emerald-950 text-white border-emerald-700' : 'bg-rose-950 text-white border-rose-700'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />}
          <div className="text-xs"><p className="font-bold">{toast.title}</p><p className="opacity-90 mt-0.5">{toast.message}</p></div>
        </div>
      )}
    </div>
  );
}
