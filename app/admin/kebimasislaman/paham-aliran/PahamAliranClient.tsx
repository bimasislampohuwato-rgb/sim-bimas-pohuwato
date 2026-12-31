'use client';

import React, { useMemo, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  Eye,
  Plus,
  Download,
  Search,
  Pencil,
  Trash2,
  Printer,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Database,
  ExternalLink,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import {
  deletePahamAliranItem,
  savePahamAliranItem,
} from '@/app/admin/kebimasislaman/_actions/paham-aliran';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import { DEFAULT_KOP_STYLE, type KopLineStyle } from '@/lib/layanan-simas/types';
import {
  KATEGORI_ALIRAN_OPTIONS,
  STATUS_PEMANTAUAN_OPTIONS,
  getStatusPemantauanBadge,
  type KategoriAliran,
  type PahamAliranItem,
  type PahamAliranPageData,
  type StatusPemantauanAliran,
} from '@/lib/paham-aliran/types';

interface Props {
  initialData: PahamAliranPageData | null;
  initialError: string | null;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function PahamAliranClient({ initialData, initialError }: Props) {
  const [items, setItems] = useState<PahamAliranItem[]>(initialData?.items || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PahamAliranItem | null>(null);
  const [form, setForm] = useState<Partial<PahamAliranItem>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);
  const notify = useCallback((type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    window.setTimeout(() => setToast((p) => (p?.title === title ? null : p)), 4500);
  }, []);

  const kuaLock = initialData?.kuaKecamatanLock || null;

  const openModal = (item: PahamAliranItem | null) => {
    setEditing(item);
    setFormErr(null);
    setForm(
      item
        ? { ...item }
        : {
            nama_aliran: '',
            kategori: 'Keagamaan',
            pimpinan_tokoh: '',
            tahun_muncul: null,
            kecamatan: kuaLock || '',
            desa_kelurahan: '',
            alamat_titik_kumpul: '',
            jumlah_pengikut: 0,
            ciri_ajaran: '',
            afiliasi_sumber: '',
            status_pemantauan: 'Dalam Pemantauan',
            catatan_pembinaan: '',
          }
    );
    setModalOpen(true);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== 'ALL' && it.status_pemantauan !== statusFilter) return false;
      if (!q) return true;
      return `${it.nama_aliran} ${it.kategori} ${it.pimpinan_tokoh || ''} ${it.kecamatan || ''} ${it.status_pemantauan}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, searchQuery, statusFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    const res = await savePahamAliranItem({
      ...form,
      id: editing?.id,
      nama_aliran: String(form.nama_aliran || ''),
      pj_nama: form.pj_nama || initialData?.currentUser.nama || null,
      pj_nip: form.pj_nip || initialData?.currentUser.nip || null,
      kasi_nama: form.kasi_nama || initialData?.kasiBimas.nama || null,
      kasi_nip: form.kasi_nip || initialData?.kasiBimas.nip || null,
    });
    setSaving(false);
    if (!res.success || !res.data) {
      setFormErr(res.error || 'Gagal menyimpan data.');
      return;
    }
    setItems((prev) =>
      editing ? prev.map((x) => (x.id === res.data!.id ? res.data! : x)) : [res.data!, ...prev]
    );
    setModalOpen(false);
    notify('success', 'Data Disimpan', `${res.data.nama_aliran} berhasil disimpan.`);
  };

  const handleDelete = async (it: PahamAliranItem) => {
    if (!window.confirm(`Hapus data "${it.nama_aliran}"?`)) return;
    const res = await deletePahamAliranItem(it.id);
    if (!res.success) {
      notify('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== it.id));
    notify('success', 'Dihapus', 'Data paham/aliran berhasil dihapus.');
  };

  const handleExportExcel = () => {
    const rows = filteredItems.map((it, i) => ({
      No: i + 1,
      'Nama Paham / Aliran': it.nama_aliran,
      Kategori: it.kategori,
      'Pimpinan / Tokoh': it.pimpinan_tokoh || '',
      'Tahun Muncul': it.tahun_muncul || '',
      Kecamatan: it.kecamatan || '',
      'Desa/Kel': it.desa_kelurahan || '',
      'Jml Pengikut': it.jumlah_pengikut,
      'Status Pemantauan': it.status_pemantauan,
      'Catatan Pembinaan': it.catatan_pembinaan || '',
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Paham & Aliran');
    XLSX.writeFile(wb, `Data_Paham_Aliran_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('success', 'Export Berhasil', `${rows.length} data diekspor.`);
  };

  const handlePrint = (it: PahamAliranItem) => {
    if (!initialData) return;
    const profil = initialData.profilKantor;
    const kopStyle = profil.kop_style || DEFAULT_KOP_STYLE;
    const lineCss = (st: KopLineStyle) =>
      `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) return;
    const logoHtml = profil.logo_url ? `<img src="${escapeHtml(profil.logo_url)}" style="width:62px;height:62px;object-fit:contain;" />` : '';
    const tglStr = formatTanggalIndo(new Date().toISOString().slice(0, 10));
    win.document.open();
    win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8" /><title>Data Paham & Aliran Keagamaan</title>
<style>
  @page { size: A4 portrait; margin: 15mm 16mm; }
  body { font-family: '${escapeHtml(kopStyle.baris_1.fontFamily || 'Times New Roman')}', serif; font-size: 10.5pt; color: #111827; line-height: 1.45; }
  .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 14px; }
  .badge { display: inline-block; border: 1.5px solid #92400e; color: #92400e; font-weight: bold; font-size: 9pt; padding: 2px 10px; letter-spacing: 1px; margin-bottom: 8px; }
  h1 { font-size: 12.5pt; text-decoration: underline; margin: 4px 0 14px; text-align: center; }
  table.info { width: 100%; border-collapse: collapse; }
  table.info td { padding: 4px 6px; vertical-align: top; border-bottom: 1px solid #e2e8f0; }
  table.info td.lbl { width: 32%; font-weight: bold; }
  .ttd { display: flex; justify-content: space-between; margin-top: 34px; page-break-inside: avoid; }
  .ttd-box { width: 45%; text-align: center; }
  .space { height: 60px; }
  .name { font-weight: bold; text-decoration: underline; }
</style></head><body>
  <div class="kop">${logoHtml}<div style="flex:1;text-align:center">
    <div style="${lineCss(kopStyle.baris_1)}">${escapeHtml(profil.kop_baris_1)}</div>
    <div style="${lineCss(kopStyle.baris_2)}">${escapeHtml(profil.kop_baris_2)}</div>
    ${profil.kop_baris_3 ? `<div style="${lineCss(kopStyle.baris_3)}">${escapeHtml(profil.kop_baris_3)}</div>` : ''}
    ${profil.kop_baris_4 ? `<div style="${lineCss(kopStyle.baris_4)}">${escapeHtml(profil.kop_baris_4)}</div>` : ''}
  </div></div>
  <div style="text-align:center"><span class="badge">TERBATAS / PEMBINAAN</span></div>
  <h1>LAPORAN DATA PAHAM / ALIRAN KEPERCAYAAN & BERAGAMA</h1>
  <table class="info">
    <tr><td class="lbl">Nama Paham / Aliran</td><td><strong>${escapeHtml(it.nama_aliran)}</strong></td></tr>
    <tr><td class="lbl">Kategori</td><td>${escapeHtml(it.kategori)}</td></tr>
    <tr><td class="lbl">Pimpinan / Tokoh</td><td>${escapeHtml(it.pimpinan_tokoh || '-')}</td></tr>
    <tr><td class="lbl">Tahun Muncul / Masuk</td><td>${escapeHtml(it.tahun_muncul ? String(it.tahun_muncul) : '-')}</td></tr>
    <tr><td class="lbl">Wilayah / Titik Kumpul</td><td>${escapeHtml([it.alamat_titik_kumpul, it.desa_kelurahan, it.kecamatan ? `Kec. ${it.kecamatan}` : ''].filter(Boolean).join(', ') || '-')}</td></tr>
    <tr><td class="lbl">Perkiraan Pengikut</td><td>${it.jumlah_pengikut} orang</td></tr>
    <tr><td class="lbl">Status Pemantauan</td><td><strong>${escapeHtml(it.status_pemantauan)}</strong></td></tr>
    <tr><td class="lbl">Ciri / Ajaran Pokok</td><td>${escapeHtml(it.ciri_ajaran || '-')}</td></tr>
    <tr><td class="lbl">Afiliasi / Sumber Ajaran</td><td>${escapeHtml(it.afiliasi_sumber || '-')}</td></tr>
    <tr><td class="lbl">Catatan Pembinaan / Koordinasi</td><td>${escapeHtml(it.catatan_pembinaan || '-')}</td></tr>
  </table>
  <div class="ttd">
    <div class="ttd-box"><div>Mengetahui,</div><div>${escapeHtml(initialData.kasiBimas.jabatan || 'Kepala Seksi Bimas Islam')}</div><div class="space"></div><div class="name">${escapeHtml(it.kasi_nama || initialData.kasiBimas.nama || '........................')}</div><div>NIP. ${escapeHtml(it.kasi_nip || initialData.kasiBimas.nip || '..................')}</div></div>
    <div class="ttd-box"><div>Pohuwato, ${escapeHtml(tglStr)}</div><div>Penanggung Jawab,</div><div class="space"></div><div class="name">${escapeHtml(it.pj_nama || initialData.currentUser.nama || '........................')}</div><div>NIP. ${escapeHtml(it.pj_nip || initialData.currentUser.nip || '..................')}</div></div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body></html>`);
    win.document.close();
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-5">
          <div className="bg-gradient-to-r from-[#312e81] via-[#3730a3] to-[#4338ca] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-indigo-100 mb-2">
                Pemetaan & Pembinaan • MUI / FKUB / Bakorpakem
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <Eye className="w-6 h-6 text-amber-300" />
                Data Paham & Aliran Kepercayaan / Beragama
              </h1>
              <p className="text-xs sm:text-sm text-indigo-100/90 mt-1 max-w-2xl">
                Pendataan objektif paham dan aliran keagamaan/kepercayaan untuk pembinaan, kajian lintas sektor, serta pelaporan terbatas.
              </p>
            </div>
            {initialData && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold">
                  <Download className="w-4 h-4" /> Excel
                </button>
                <button type="button" onClick={() => openModal(null)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-md">
                  <Plus className="w-4 h-4" /> Tambah Data
                </button>
              </div>
            )}
          </div>

          {initialData?.needsMigration && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs">
              <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <p>
                Tabel <strong>paham_aliran_keagamaan</strong> belum dibuat. Jalankan{' '}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">docs/sql/kebimasislaman_3_modul_baru.sql</code> di Supabase SQL Editor.
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cari nama aliran, tokoh, kategori, atau kecamatan..." className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm">
              <option value="ALL">Semua Status</option>
              {STATUS_PEMANTAUAN_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Eye className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">Belum ada data paham/aliran tercatat</p>
                <p className="text-xs text-slate-500">Klik "Tambah Data" untuk mencatat pemetaan baru.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="py-3 px-4 min-w-[200px]">Nama Paham / Aliran</th>
                      <th className="py-3 px-4 min-w-[150px]">Pimpinan / Tokoh</th>
                      <th className="py-3 px-4 min-w-[140px]">Wilayah</th>
                      <th className="py-3 px-4 text-center">Pengikut</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right min-w-[150px]">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((it) => (
                      <tr key={it.id} className="hover:bg-indigo-50/25 align-top">
                        <td className="py-3 px-4 space-y-0.5">
                          <p className="font-bold text-slate-800">{it.nama_aliran}</p>
                          <p className="text-[10px] text-slate-500">{it.kategori}</p>
                          {it.file_dokumen_url && (
                            <a href={it.file_dokumen_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 hover:underline">
                              Dokumen <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{it.pimpinan_tokoh || '-'}</td>
                        <td className="py-3 px-4 text-slate-600">{it.kecamatan || '-'}{it.desa_kelurahan ? `, ${it.desa_kelurahan}` : ''}</td>
                        <td className="py-3 px-4 text-center font-bold text-slate-700">{it.jumlah_pengikut}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${getStatusPemantauanBadge(it.status_pemantauan)}`}>{it.status_pemantauan}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => openModal(it)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => handlePrint(it)} className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white" title="Cetak Laporan"><Printer className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => handleDelete(it)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200" title="Hapus"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#312e81] to-[#4338ca] text-white flex items-center justify-between">
              <h2 className="text-base font-bold">{editing ? 'Edit Data Paham / Aliran' : 'Tambah Data Paham / Aliran'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
                {formErr && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">{formErr}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label className="block font-bold mb-1">Nama Paham / Aliran *</label><input type="text" required value={form.nama_aliran || ''} onChange={(e) => setForm({ ...form, nama_aliran: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold" /></div>
                  <div><label className="block font-bold mb-1">Kategori</label><select value={form.kategori || 'Keagamaan'} onChange={(e) => setForm({ ...form, kategori: e.target.value as KategoriAliran })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{KATEGORI_ALIRAN_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}</select></div>
                  <div><label className="block font-bold mb-1">Pimpinan / Tokoh</label><input type="text" value={form.pimpinan_tokoh || ''} onChange={(e) => setForm({ ...form, pimpinan_tokoh: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block font-bold mb-1">Status Pemantauan</label><select value={form.status_pemantauan || 'Dalam Pemantauan'} onChange={(e) => setForm({ ...form, status_pemantauan: e.target.value as StatusPemantauanAliran })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{STATUS_PEMANTAUAN_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
                  <div><label className="block font-bold mb-1">Kecamatan</label><input type="text" disabled={Boolean(kuaLock)} value={form.kecamatan || ''} onChange={(e) => setForm({ ...form, kecamatan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" /></div>
                  <div><label className="block font-bold mb-1">Desa / Kelurahan</label><input type="text" value={form.desa_kelurahan || ''} onChange={(e) => setForm({ ...form, desa_kelurahan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block font-bold mb-1">Tahun Muncul</label><input type="number" value={form.tahun_muncul ?? ''} onChange={(e) => setForm({ ...form, tahun_muncul: e.target.value ? Number(e.target.value) : null })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block font-bold mb-1">Perkiraan Pengikut</label><input type="number" value={form.jumlah_pengikut ?? 0} onChange={(e) => setForm({ ...form, jumlah_pengikut: Number(e.target.value || 0) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                </div>
                <div><label className="block font-bold mb-1">Alamat / Titik Kumpul</label><input type="text" value={form.alamat_titik_kumpul || ''} onChange={(e) => setForm({ ...form, alamat_titik_kumpul: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                <div><label className="block font-bold mb-1">Ciri / Ajaran Pokok</label><textarea rows={2} value={form.ciri_ajaran || ''} onChange={(e) => setForm({ ...form, ciri_ajaran: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                <div><label className="block font-bold mb-1">Catatan Pembinaan / Koordinasi</label><textarea rows={2} value={form.catatan_pembinaan || ''} onChange={(e) => setForm({ ...form, catatan_pembinaan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <span className="truncate">{form.file_dokumen_name || 'Dokumen pendukung / kajian (opsional)'}</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-700 text-white font-bold cursor-pointer shrink-0">
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Upload
                    <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploading(true);
                      try {
                        const fd = new FormData(); fd.append('file', f); fd.append('folder', 'paham-aliran');
                        const res = await fetch('/api/kebimasislaman/modul/upload', { method: 'POST', body: fd });
                        const j = await res.json();
                        if (!res.ok || !j.success) throw new Error(j.error || 'Upload gagal');
                        setForm((p) => ({ ...p, file_dokumen_url: j.url, file_dokumen_name: j.name }));
                      } catch (err: any) { setFormErr(err?.message || 'Upload gagal'); } finally { setUploading(false); e.target.value = ''; }
                    }} />
                  </label>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold">Batal</button>
                <button type="submit" disabled={saving || uploading} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
                </button>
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
