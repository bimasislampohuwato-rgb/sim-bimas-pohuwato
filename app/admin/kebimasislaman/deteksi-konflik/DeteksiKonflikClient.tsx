'use client';

import React, { useMemo, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  ShieldAlert,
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
  deleteDeteksiKonflikItem,
  saveDeteksiKonflikItem,
} from '@/app/admin/kebimasislaman/_actions/deteksi-konflik';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import { DEFAULT_KOP_STYLE, type KopLineStyle } from '@/lib/layanan-simas/types';
import {
  KATEGORI_ISU_OPTIONS,
  STATUS_KONFLIK_OPTIONS,
  SUMBER_INFO_OPTIONS,
  TINGKAT_RISIKO_OPTIONS,
  getRisikoBadge,
  getStatusKonflikBadge,
  type DeteksiKonflikItem,
  type DeteksiKonflikPageData,
  type StatusKonflik,
  type TingkatRisikoKonflik,
} from '@/lib/deteksi-konflik/types';

interface Props {
  initialData: DeteksiKonflikPageData | null;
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

export default function DeteksiKonflikClient({ initialData, initialError }: Props) {
  const [items, setItems] = useState<DeteksiKonflikItem[]>(initialData?.items || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [risikoFilter, setRisikoFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DeteksiKonflikItem | null>(null);
  const [form, setForm] = useState<Partial<DeteksiKonflikItem>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);
  const notify = useCallback((type: 'success' | 'error', title: string, message: string) => {
    setToast({ type, title, message });
    window.setTimeout(() => setToast((p) => (p?.title === title ? null : p)), 4500);
  }, []);

  const kuaLock = initialData?.kuaKecamatanLock || null;

  const openModal = (item: DeteksiKonflikItem | null) => {
    setEditing(item);
    setFormErr(null);
    setForm(
      item
        ? { ...item }
        : {
            tanggal_temuan: new Date().toISOString().slice(0, 10),
            kecamatan: kuaLock || '',
            desa_kelurahan: '',
            lokasi_spesifik: '',
            sumber_informasi: 'KUA Kecamatan',
            kategori_isu: 'Rumah Ibadah',
            tingkat_risiko: 'Rendah',
            judul_isu: '',
            kronologi: '',
            pihak_terkait: '',
            tindak_lanjut: '',
            pihak_koordinasi: '',
            status: 'Pantauan',
          }
    );
    setModalOpen(true);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (risikoFilter !== 'ALL' && it.tingkat_risiko !== risikoFilter) return false;
      if (statusFilter !== 'ALL' && it.status !== statusFilter) return false;
      if (!q) return true;
      return `${it.kode_laporan || ''} ${it.judul_isu} ${it.kecamatan || ''} ${it.desa_kelurahan || ''} ${it.kategori_isu || ''} ${it.pihak_terkait || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, searchQuery, risikoFilter, statusFilter]);

  const stats = useMemo(() => ({
    total: items.length,
    kritisTinggi: items.filter((i) => i.tingkat_risiko === 'Kritis' || i.tingkat_risiko === 'Tinggi').length,
    proses: items.filter((i) => i.status === 'Pantauan' || i.status === 'Mediasi/Ditangani' || i.status === 'Eskalasi').length,
    selesai: items.filter((i) => i.status === 'Kondusif/Selesai').length,
  }), [items]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    const res = await saveDeteksiKonflikItem({
      ...form,
      id: editing?.id,
      judul_isu: String(form.judul_isu || ''),
      tanggal_temuan: String(form.tanggal_temuan || new Date().toISOString().slice(0, 10)),
      pj_nama: form.pj_nama || initialData?.currentUser.nama || null,
      pj_nip: form.pj_nip || initialData?.currentUser.nip || null,
      kasi_nama: form.kasi_nama || initialData?.kasiBimas.nama || null,
      kasi_nip: form.kasi_nip || initialData?.kasiBimas.nip || null,
    });
    setSaving(false);
    if (!res.success || !res.data) {
      setFormErr(res.error || 'Gagal menyimpan laporan.');
      return;
    }
    setItems((prev) =>
      editing ? prev.map((x) => (x.id === res.data!.id ? res.data! : x)) : [res.data!, ...prev]
    );
    setModalOpen(false);
    notify('success', 'Laporan Disimpan', `Laporan ${res.data.kode_laporan || ''} berhasil disimpan.`);
  };

  const handleDelete = async (it: DeteksiKonflikItem) => {
    if (!window.confirm(`Hapus laporan "${it.judul_isu}"?`)) return;
    const res = await deleteDeteksiKonflikItem(it.id);
    if (!res.success) {
      notify('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    setItems((prev) => prev.filter((x) => x.id !== it.id));
    notify('success', 'Dihapus', 'Laporan deteksi dini berhasil dihapus.');
  };

  const handleExportExcel = () => {
    const rows = filteredItems.map((it, i) => ({
      No: i + 1,
      Kode: it.kode_laporan || '',
      Tanggal: it.tanggal_temuan,
      Kecamatan: it.kecamatan || '',
      'Desa/Kel': it.desa_kelurahan || '',
      Kategori: it.kategori_isu || '',
      'Tingkat Risiko': it.tingkat_risiko,
      'Judul Isu': it.judul_isu,
      'Pihak Terkait': it.pihak_terkait || '',
      'Tindak Lanjut': it.tindak_lanjut || '',
      Koordinasi: it.pihak_koordinasi || '',
      Status: it.status,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Deteksi Dini Konflik');
    XLSX.writeFile(wb, `Deteksi_Dini_Konflik_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('success', 'Export Berhasil', `${rows.length} laporan diekspor.`);
  };

  const handlePrint = (it: DeteksiKonflikItem) => {
    if (!initialData) return;
    const profil = initialData.profilKantor;
    const kopStyle = profil.kop_style || DEFAULT_KOP_STYLE;
    const lineCss = (st: KopLineStyle) =>
      `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) return;
    const logoHtml = profil.logo_url ? `<img src="${escapeHtml(profil.logo_url)}" style="width:62px;height:62px;object-fit:contain;" />` : '';
    win.document.open();
    win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8" /><title>Laporan Deteksi Dini Konflik</title>
<style>
  @page { size: A4 portrait; margin: 15mm 16mm; }
  body { font-family: '${escapeHtml(kopStyle.baris_1.fontFamily || 'Times New Roman')}', serif; font-size: 10.5pt; color: #111827; line-height: 1.45; }
  .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 14px; }
  .badge { display: inline-block; border: 1.5px solid #991b1b; color: #991b1b; font-weight: bold; font-size: 9pt; padding: 2px 10px; letter-spacing: 1px; margin-bottom: 8px; }
  h1 { font-size: 12.5pt; text-decoration: underline; margin: 4px 0; text-align: center; }
  table.info { width: 100%; border-collapse: collapse; margin-top: 10px; }
  table.info td { padding: 4px 6px; vertical-align: top; border-bottom: 1px solid #e2e8f0; }
  table.info td.lbl { width: 30%; font-weight: bold; }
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
  <div style="text-align:center"><span class="badge">TERBATAS / RAHASIA</span></div>
  <h1>LAPORAN DETEKSI DINI KONFLIK SOSIAL KEAGAMAAN</h1>
  <p style="text-align:center;margin:2px 0 14px">Kode: <strong>${escapeHtml(it.kode_laporan || '-')}</strong> • Tanggal: ${escapeHtml(formatTanggalIndo(it.tanggal_temuan))}</p>
  <table class="info">
    <tr><td class="lbl">Judul / Ringkasan Isu</td><td><strong>${escapeHtml(it.judul_isu)}</strong></td></tr>
    <tr><td class="lbl">Lokasi</td><td>${escapeHtml([it.lokasi_spesifik, it.desa_kelurahan, it.kecamatan ? `Kec. ${it.kecamatan}` : ''].filter(Boolean).join(', ') || '-')}</td></tr>
    <tr><td class="lbl">Kategori & Sumber</td><td>${escapeHtml(it.kategori_isu || '-')} • Sumber: ${escapeHtml(it.sumber_informasi || '-')}</td></tr>
    <tr><td class="lbl">Tingkat Risiko / Status</td><td><strong>${escapeHtml(it.tingkat_risiko)}</strong> / ${escapeHtml(it.status)}</td></tr>
    <tr><td class="lbl">Kronologi</td><td>${escapeHtml(it.kronologi || '-')}</td></tr>
    <tr><td class="lbl">Pihak Terkait</td><td>${escapeHtml(it.pihak_terkait || '-')}</td></tr>
    <tr><td class="lbl">Tindak Lanjut / Mediasi</td><td>${escapeHtml(it.tindak_lanjut || '-')}</td></tr>
    <tr><td class="lbl">Koordinasi Lintas Sektor</td><td>${escapeHtml(it.pihak_koordinasi || '-')}</td></tr>
  </table>
  <div class="ttd">
    <div class="ttd-box"><div>Mengetahui,</div><div>${escapeHtml(initialData.kasiBimas.jabatan || 'Kepala Seksi Bimas Islam')}</div><div class="space"></div><div class="name">${escapeHtml(it.kasi_nama || initialData.kasiBimas.nama || '........................')}</div><div>NIP. ${escapeHtml(it.kasi_nip || initialData.kasiBimas.nip || '..................')}</div></div>
    <div class="ttd-box"><div>Pohuwato, ${escapeHtml(formatTanggalIndo(it.tanggal_temuan))}</div><div>Pelapor / Penanggung Jawab,</div><div class="space"></div><div class="name">${escapeHtml(it.pj_nama || initialData.currentUser.nama || '........................')}</div><div>NIP. ${escapeHtml(it.pj_nip || initialData.currentUser.nip || '..................')}</div></div>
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
          <div className="bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#b91c1c] rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-rose-100 mb-2">
                Early Warning • Terbatas / Rahasia
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <ShieldAlert className="w-6 h-6 text-amber-300" />
                Deteksi Dini Konflik Sosial Keagamaan
              </h1>
              <p className="text-xs sm:text-sm text-rose-100/90 mt-1 max-w-2xl">
                Pencatatan cepat potensi/kejadian konflik sosial keagamaan, pemantauan tingkat risiko, koordinasi FKUB/KUA/Polri, dan cetak laporan terbatas.
              </p>
            </div>
            {initialData && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold">
                  <Download className="w-4 h-4" /> Excel
                </button>
                <button type="button" onClick={() => openModal(null)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-md">
                  <Plus className="w-4 h-4" /> Lapor Temuan
                </button>
              </div>
            )}
          </div>

          {initialData?.needsMigration && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs">
              <Database className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <p>
                Tabel <strong>deteksi_dini_konflik</strong> belum dibuat. Jalankan{' '}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">docs/sql/kebimasislaman_3_modul_baru.sql</code> di Supabase SQL Editor.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4"><p className="text-[11px] font-bold text-slate-500 uppercase">Total Laporan</p><p className="text-2xl font-extrabold text-slate-800 mt-1">{stats.total}</p></div>
            <div className="bg-white rounded-2xl border border-rose-200 p-4"><p className="text-[11px] font-bold text-rose-700 uppercase">Risiko Tinggi / Kritis</p><p className="text-2xl font-extrabold text-rose-600 mt-1">{stats.kritisTinggi}</p></div>
            <div className="bg-white rounded-2xl border border-amber-200 p-4"><p className="text-[11px] font-bold text-amber-700 uppercase">Aktif / Mediasi</p><p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.proses}</p></div>
            <div className="bg-white rounded-2xl border border-emerald-200 p-4"><p className="text-[11px] font-bold text-emerald-700 uppercase">Kondusif / Selesai</p><p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.selesai}</p></div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Cari kode, judul isu, kecamatan, atau kategori..." className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm" />
            </div>
            <select value={risikoFilter} onChange={(e) => setRisikoFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm">
              <option value="ALL">Semua Risiko</option>
              {TINGKAT_RISIKO_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-xs sm:text-sm">
              <option value="ALL">Semua Status</option>
              {STATUS_KONFLIK_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <ShieldAlert className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">Belum ada laporan deteksi dini konflik</p>
                <p className="text-xs text-slate-500">Situasi terpantau kondusif. Klik "Lapor Temuan" bila ada isu yang perlu dicatat.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="py-3 px-4 min-w-[110px]">Kode / Tgl</th>
                      <th className="py-3 px-4 min-w-[230px]">Isu & Kategori</th>
                      <th className="py-3 px-4 min-w-[150px]">Lokasi</th>
                      <th className="py-3 px-4">Risiko</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right min-w-[160px]">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((it) => (
                      <tr key={it.id} className="hover:bg-rose-50/20 align-top">
                        <td className="py-3 px-4">
                          <p className="font-mono font-bold text-slate-700">{it.kode_laporan || '-'}</p>
                          <p className="text-[10px] text-slate-500">{formatTanggalIndo(it.tanggal_temuan)}</p>
                        </td>
                        <td className="py-3 px-4 space-y-0.5">
                          <p className="font-bold text-slate-800">{it.judul_isu}</p>
                          <p className="text-[10px] text-slate-500">{it.kategori_isu || '-'} • {it.sumber_informasi || '-'}</p>
                          {it.file_bukti_url && (
                            <a href={it.file_bukti_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:underline">
                              Bukti <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {it.kecamatan || '-'}
                          {it.desa_kelurahan ? `, ${it.desa_kelurahan}` : ''}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${getRisikoBadge(it.tingkat_risiko)}`}>{it.tingkat_risiko}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${getStatusKonflikBadge(it.status)}`}>{it.status}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => openModal(it)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => handlePrint(it)} className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white" title="Cetak Laporan Terbatas"><Printer className="w-3.5 h-3.5" /></button>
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
            <div className="px-5 py-4 bg-gradient-to-r from-[#7f1d1d] to-[#991b1b] text-white flex items-center justify-between">
              <h2 className="text-base font-bold">{editing ? 'Edit Laporan Deteksi Dini' : 'Lapor Temuan Deteksi Dini'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="flex-1 flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
                {formErr && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">{formErr}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><label className="block font-bold mb-1">Tanggal Temuan *</label><input type="date" required value={form.tanggal_temuan || ''} onChange={(e) => setForm({ ...form, tanggal_temuan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block font-bold mb-1">Tingkat Risiko</label><select value={form.tingkat_risiko || 'Rendah'} onChange={(e) => setForm({ ...form, tingkat_risiko: e.target.value as TingkatRisikoKonflik })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{TINGKAT_RISIKO_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}</select></div>
                  <div><label className="block font-bold mb-1">Status</label><select value={form.status || 'Pantauan'} onChange={(e) => setForm({ ...form, status: e.target.value as StatusKonflik })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{STATUS_KONFLIK_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
                </div>
                <div><label className="block font-bold mb-1">Judul / Ringkasan Isu *</label><input type="text" required value={form.judul_isu || ''} onChange={(e) => setForm({ ...form, judul_isu: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold" /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label className="block font-bold mb-1">Kategori Isu</label><select value={form.kategori_isu || ''} onChange={(e) => setForm({ ...form, kategori_isu: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{KATEGORI_ISU_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}</select></div>
                  <div><label className="block font-bold mb-1">Sumber Informasi</label><select value={form.sumber_informasi || ''} onChange={(e) => setForm({ ...form, sumber_informasi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{SUMBER_INFO_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
                  <div><label className="block font-bold mb-1">Kecamatan</label><input type="text" disabled={Boolean(kuaLock)} value={form.kecamatan || ''} onChange={(e) => setForm({ ...form, kecamatan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" /></div>
                  <div><label className="block font-bold mb-1">Desa / Kelurahan</label><input type="text" value={form.desa_kelurahan || ''} onChange={(e) => setForm({ ...form, desa_kelurahan: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                </div>
                <div><label className="block font-bold mb-1">Kronologi Singkat</label><textarea rows={3} value={form.kronologi || ''} onChange={(e) => setForm({ ...form, kronologi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label className="block font-bold mb-1">Pihak Terkait</label><input type="text" value={form.pihak_terkait || ''} onChange={(e) => setForm({ ...form, pihak_terkait: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block font-bold mb-1">Koordinasi (FKUB/Polri/KUA)</label><input type="text" value={form.pihak_koordinasi || ''} onChange={(e) => setForm({ ...form, pihak_koordinasi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                </div>
                <div><label className="block font-bold mb-1">Tindak Lanjut / Mediasi</label><textarea rows={2} value={form.tindak_lanjut || ''} onChange={(e) => setForm({ ...form, tindak_lanjut: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <span className="truncate">{form.file_bukti_name || 'Lampiran bukti / berita acara (opsional)'}</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer shrink-0">
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Upload
                    <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploading(true);
                      try {
                        const fd = new FormData(); fd.append('file', f); fd.append('folder', 'deteksi-konflik');
                        const res = await fetch('/api/kebimasislaman/modul/upload', { method: 'POST', body: fd });
                        const j = await res.json();
                        if (!res.ok || !j.success) throw new Error(j.error || 'Upload gagal');
                        setForm((p) => ({ ...p, file_bukti_url: j.url, file_bukti_name: j.name }));
                      } catch (err: any) { setFormErr(err?.message || 'Upload gagal'); } finally { setUploading(false); e.target.value = ''; }
                    }} />
                  </label>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold">Batal</button>
                <button type="submit" disabled={saving || uploading} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold">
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
