'use client';

import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Download,
  Printer,
  Search,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  ShieldAlert,
  AlertTriangle,
  X,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import { DEFAULT_KOP_STYLE, type KopLineStyle } from '@/lib/layanan-simas/types';
import {
  BULAN_OPTIONS,
  LAYANAN_LAPORAN_META,
  SEMESTER_OPTIONS,
  TRIWULAN_OPTIONS,
  getPeriodeDateRange,
  type JenisLayananLaporan,
  type LaporanPeriodikPageData,
  type LaporanRekapPerLayanan,
  type TipePeriodeLaporan,
} from '@/lib/laporan/types';

interface LaporanPeriodikClientProps {
  initialData: LaporanPeriodikPageData | null;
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

const SERVICE_KEYS: Array<Exclude<JenisLayananLaporan, 'ALL'>> = [
  'SURAT_KETERANGAN',
  'REKOMENDASI',
  'ROHANIWAN',
  'PENGUKURAN_KIBLAT_BARU',
  'ARAH_KIBLAT',
  'SKT_MT_BARU',
  'SKT_MT_PERPANJANGAN',
];

export default function LaporanPeriodikClient({
  initialData,
  initialError,
}: LaporanPeriodikClientProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [tahun, setTahun] = useState<number>(currentYear);
  const [tipePeriode, setTipePeriode] = useState<TipePeriodeLaporan>('BULANAN');
  const [subPeriode, setSubPeriode] = useState<number>(currentMonth);
  const [jenisFilter, setJenisFilter] = useState<JenisLayananLaporan>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SELESAI' | 'PROSES'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal cetak PDF
  const [printOpen, setPrintOpen] = useState(false);
  const [kotaTanggal, setKotaTanggal] = useState(
    `Pohuwato, ${formatTanggalIndo(now.toISOString().slice(0, 10))}`
  );
  const [pjNama, setPjNama] = useState(initialData?.currentUser.nama || '');
  const [pjNip, setPjNip] = useState(initialData?.currentUser.nip || '');
  const [kasiNama, setKasiNama] = useState(initialData?.kasiBimas.nama || '');
  const [kasiNip, setKasiNip] = useState(initialData?.kasiBimas.nip || '');
  const [kasiJabatan, setKasiJabatan] = useState(
    initialData?.kasiBimas.jabatan || 'Kepala Seksi Bimas Islam'
  );

  const allRows = initialData?.rows || [];

  const yearOptions = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1, currentYear + 1]);
    for (const r of allRows) {
      const y = Number(r.tanggalAcuan.slice(0, 4));
      if (Number.isFinite(y) && y >= 2020 && y <= 2100) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [allRows, currentYear]);

  const periodeRange = useMemo(
    () => getPeriodeDateRange(tahun, tipePeriode, subPeriode),
    [tahun, tipePeriode, subPeriode]
  );

  const handleChangeTipePeriode = (next: TipePeriodeLaporan) => {
    setTipePeriode(next);
    if (next === 'BULANAN') setSubPeriode(currentMonth);
    else if (next === 'TRIWULAN') setSubPeriode(Math.ceil(currentMonth / 3));
    else if (next === 'SEMESTER') setSubPeriode(currentMonth <= 6 ? 1 : 2);
    else setSubPeriode(1);
  };

  // Data dalam rentang periode (sebelum filter search & jenis)
  const periodeRows = useMemo(() => {
    return allRows.filter(
      (r) => r.tanggalAcuan >= periodeRange.startDate && r.tanggalAcuan <= periodeRange.endDate
    );
  }, [allRows, periodeRange]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodeRows.filter((r) => {
      if (jenisFilter !== 'ALL' && r.layananKey !== jenisFilter) return false;
      if (statusFilter === 'SELESAI' && !r.isSelesai) return false;
      if (statusFilter === 'PROSES' && r.isSelesai) return false;
      if (!q) return true;
      const hay = `${r.layananLabel} ${r.pemohonAtauObjek} ${r.detailSingkat} ${r.nomorDokumen || ''} ${r.kecamatan || ''} ${r.status} ${r.petugasAtauPejabat || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [periodeRows, jenisFilter, statusFilter, searchQuery]);

  const rekapPerLayanan: LaporanRekapPerLayanan[] = useMemo(() => {
    const keysToShow = jenisFilter === 'ALL' ? SERVICE_KEYS : [jenisFilter];
    return keysToShow.map((key) => {
      const meta = LAYANAN_LAPORAN_META[key];
      const subset = periodeRows.filter((r) => r.layananKey === key);
      const selesai = subset.filter((r) => r.isSelesai).length;
      const tepatWaktu = subset.filter((r) => r.tepatWaktu === true).length;
      const terlambat = subset.filter((r) => r.tepatWaktu === false).length;
      return {
        layananKey: key,
        layananLabel: meta.label,
        targetSlaHK: meta.targetSlaHK,
        total: subset.length,
        selesai,
        proses: subset.length - selesai,
        tepatWaktu,
        terlambat,
      };
    });
  }, [periodeRows, jenisFilter]);

  const summary = useMemo(() => {
    const total = filteredRows.length;
    const selesai = filteredRows.filter((r) => r.isSelesai).length;
    const proses = total - selesai;
    const evaluated = filteredRows.filter((r) => r.tepatWaktu !== null);
    const tepatWaktu = evaluated.filter((r) => r.tepatWaktu === true).length;
    const slaPct = evaluated.length > 0 ? Math.round((tepatWaktu / evaluated.length) * 100) : 100;
    return { total, selesai, proses, evaluatedCount: evaluated.length, tepatWaktu, slaPct };
  }, [filteredRows]);

  const handleExportExcel = () => {
    const rekapSheetRows = rekapPerLayanan.map((rk, i) => ({
      No: i + 1,
      'Jenis Layanan': rk.layananLabel,
      'Target SLA (HK)': rk.targetSlaHK,
      Total: rk.total,
      Selesai: rk.selesai,
      'Proses / Menunggu': rk.proses,
      'Tepat Waktu (SLA)': rk.tepatWaktu,
      'Melewati SLA': rk.terlambat,
    }));

    const detailSheetRows = filteredRows.map((r, i) => ({
      No: i + 1,
      Layanan: r.layananLabel,
      'Tgl. Permohonan': r.tanggalPermohonan || '',
      'Tgl. Selesai': r.tanggalSelesai || '',
      'Pemohon / Masjid / Instansi': r.pemohonAtauObjek,
      Keterangan: r.detailSingkat,
      'Nomor Dokumen': r.nomorDokumen || '',
      Kecamatan: r.kecamatan || '',
      Status: r.status,
      'SLA (HK)': r.slaHariKerja ?? '',
      'Target SLA (HK)': r.targetSlaHK,
      'Capaian SLA':
        r.tepatWaktu === null ? '-' : r.tepatWaktu ? 'Tepat Waktu' : 'Melewati Target',
      'Pejabat / Petugas': r.petugasAtauPejabat || '',
    }));

    const wb = XLSX.utils.book_new();
    const wsRekap = XLSX.utils.json_to_sheet(rekapSheetRows);
    const wsDetail = XLSX.utils.json_to_sheet(detailSheetRows);
    XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Layanan');
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Rincian Transaksi');

    const safeLabel = periodeRange.label.replace(/[^a-zA-Z0-9]+/g, '_');
    XLSX.writeFile(wb, `Laporan_Layanan_Bimas_${safeLabel}.xlsx`);
  };

  const handlePrintPdf = () => {
    if (!initialData) return;
    const profil = initialData.profilKantor;
    const kopStyle = initialData.kopStyle || profil.kop_style || DEFAULT_KOP_STYLE;
    const fontFamily = kopStyle.baris_1.fontFamily || 'Times New Roman';
    const lineCss = (st: KopLineStyle) =>
      `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;

    const win = window.open('', '_blank', 'width=1024,height=760');
    if (!win) {
      window.print();
      return;
    }

    const logoHtml = profil.logo_url
      ? `<img src="${escapeHtml(profil.logo_url)}" alt="Logo" class="kop-logo" />`
      : '';

    const rekapRowsHtml = rekapPerLayanan
      .map(
        (rk, i) => `
      <tr>
        <td style="text-align:center">${i + 1}</td>
        <td>${escapeHtml(rk.layananLabel)}</td>
        <td style="text-align:center">${rk.targetSlaHK} HK</td>
        <td style="text-align:center;font-weight:bold">${rk.total}</td>
        <td style="text-align:center">${rk.selesai}</td>
        <td style="text-align:center">${rk.proses}</td>
        <td style="text-align:center">${rk.tepatWaktu}</td>
        <td style="text-align:center">${rk.terlambat}</td>
      </tr>`
      )
      .join('');

    const detailRowsHtml =
      filteredRows.length === 0
        ? `<tr><td colspan="7" style="text-align:center;padding:12px;color:#64748b">Tidak ada transaksi pada periode ini.</td></tr>`
        : filteredRows
            .map(
              (r, i) => `
      <tr>
        <td style="text-align:center">${i + 1}</td>
        <td>${escapeHtml(r.layananLabel)}</td>
        <td>${escapeHtml(r.tanggalPermohonan ? formatTanggalIndo(r.tanggalPermohonan) : '-')}</td>
        <td><strong>${escapeHtml(r.pemohonAtauObjek)}</strong>${r.detailSingkat ? `<br/><span style="font-size:8.5pt;color:#475569">${escapeHtml(r.detailSingkat)}</span>` : ''}</td>
        <td>${escapeHtml(r.nomorDokumen || '-')}</td>
        <td style="text-align:center">${escapeHtml(r.status)}</td>
        <td style="text-align:center">${r.slaHariKerja !== null ? `${r.slaHariKerja} HK` : '-'}</td>
      </tr>`
            )
            .join('');

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Periodik Layanan - ${escapeHtml(periodeRange.label)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 15mm; }
    * { box-sizing: border-box; }
    body { font-family: '${escapeHtml(fontFamily)}', serif; font-size: 10pt; color: #111827; margin: 0; line-height: 1.35; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 14px; }
    .kop-logo { width: 64px; height: 64px; object-fit: contain; flex-shrink: 0; }
    .kop-text { flex: 1; text-align: center; }
    .judul { text-align: center; margin: 8px 0 14px 0; }
    .judul h1 { font-size: 12.5pt; font-weight: bold; text-decoration: underline; margin: 0; }
    .judul p { font-size: 10pt; margin: 3px 0 0 0; }
    h2.sec { font-size: 10pt; font-weight: bold; margin: 12px 0 6px 0; text-transform: uppercase; border-left: 3px solid #065f46; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 9pt; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; }
    th { background: #f1f5f9; font-weight: bold; text-align: center; }
    .kpi { display: flex; gap: 8px; margin-bottom: 12px; }
    .kpi-box { flex: 1; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; }
    .kpi-box .lbl { font-size: 8pt; color: #475569; text-transform: uppercase; }
    .kpi-box .val { font-size: 13pt; font-weight: bold; margin-top: 2px; }
    .ttd-wrap { display: flex; justify-content: space-between; margin-top: 28px; page-break-inside: avoid; }
    .ttd-box { width: 45%; text-align: center; font-size: 9.5pt; }
    .ttd-space { height: 62px; }
    .ttd-name { font-weight: bold; text-decoration: underline; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="kop">
    ${logoHtml}
    <div class="kop-text">
      <div style="${lineCss(kopStyle.baris_1)}">${escapeHtml(profil.kop_baris_1)}</div>
      <div style="${lineCss(kopStyle.baris_2)}">${escapeHtml(profil.kop_baris_2)}</div>
      ${profil.kop_baris_3 ? `<div style="${lineCss(kopStyle.baris_3)}">${escapeHtml(profil.kop_baris_3)}</div>` : ''}
      ${profil.kop_baris_4 ? `<div style="${lineCss(kopStyle.baris_4)}">${escapeHtml(profil.kop_baris_4)}</div>` : ''}
    </div>
  </div>

  <div class="judul">
    <h1>LAPORAN ${escapeHtml(tipePeriode)} LAYANAN BIMAS ISLAM</h1>
    <p>Periode: <strong>${escapeHtml(periodeRange.label)}</strong></p>
    <p style="font-size:8.5pt;color:#475569">Cakupan: ${escapeHtml(initialData.scopeLabel)}</p>
  </div>

  <div class="kpi">
    <div class="kpi-box"><div class="lbl">Total Layanan</div><div class="val">${summary.total}</div></div>
    <div class="kpi-box"><div class="lbl">Selesai</div><div class="val">${summary.selesai}</div></div>
    <div class="kpi-box"><div class="lbl">Proses / Menunggu</div><div class="val">${summary.proses}</div></div>
    <div class="kpi-box"><div class="lbl">Kepatuhan SLA</div><div class="val">${summary.evaluatedCount > 0 ? `${summary.slaPct}%` : '-'}</div></div>
  </div>

  <h2 class="sec">I. Rekapitulasi Per Jenis Layanan</h2>
  <table>
    <thead>
      <tr>
        <th style="width:32px">No</th>
        <th>Jenis Layanan</th>
        <th style="width:72px">Target SLA</th>
        <th style="width:55px">Total</th>
        <th style="width:58px">Selesai</th>
        <th style="width:58px">Proses</th>
        <th style="width:72px">Tepat SLA</th>
        <th style="width:72px">Lewat SLA</th>
      </tr>
    </thead>
    <tbody>${rekapRowsHtml}</tbody>
  </table>

  <h2 class="sec">II. Rincian Transaksi Layanan</h2>
  <table>
    <thead>
      <tr>
        <th style="width:28px">No</th>
        <th style="width:120px">Layanan</th>
        <th style="width:82px">Tanggal</th>
        <th>Pemohon / Masjid / Instansi</th>
        <th style="width:125px">No. Dokumen</th>
        <th style="width:76px">Status</th>
        <th style="width:48px">SLA</th>
      </tr>
    </thead>
    <tbody>${detailRowsHtml}</tbody>
  </table>

  <div class="ttd-wrap">
    <div class="ttd-box">
      <div>Mengetahui,</div>
      <div>${escapeHtml(kasiJabatan || 'Kepala Seksi Bimas Islam')}</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(kasiNama || '..................................................')}</div>
      <div>NIP. ${escapeHtml(kasiNip || '..............................')}</div>
    </div>
    <div class="ttd-box">
      <div>${escapeHtml(kotaTanggal)}</div>
      <div>Penanggung Jawab,</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(pjNama || '..................................................')}</div>
      <div>NIP. ${escapeHtml(pjNip || '..............................')}</div>
    </div>
  </div>

  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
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
                Bulanan • Triwulan • Semester • Tahunan
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-amber-300" />
                Rekap & Laporan Periodik Layanan
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Pantau rekap seluruh layanan (Surat Keterangan & Rekomendasi SIMAS, Rohaniwan & Doa, Arah Kiblat) beserta capaian SLA, export Excel, dan cetak laporan PDF resmi A4.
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
                  onClick={() => setPrintOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-extrabold shadow-md transition"
                >
                  <Printer className="w-4 h-4" />
                  Cetak / PDF Resmi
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
                {initialError || 'Menu ini hanya dapat diakses oleh akun Admin.'}
              </p>
            </div>
          ) : (
            <>
              {initialData && initialData.warnings.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <ul className="list-disc pl-4 space-y-0.5">
                    {initialData.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Filter Periode */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
                    {(
                      [
                        { id: 'BULANAN', label: 'Bulanan' },
                        { id: 'TRIWULAN', label: 'Triwulan' },
                        { id: 'SEMESTER', label: 'Semester' },
                        { id: 'TAHUNAN', label: 'Tahunan' },
                      ] as Array<{ id: TipePeriodeLaporan; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleChangeTipePeriode(t.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          tipePeriode === t.id
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                    <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                    {periodeRange.label}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Tahun
                    </label>
                    <select
                      value={tahun}
                      onChange={(e) => setTahun(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  {tipePeriode !== 'TAHUNAN' && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                        {tipePeriode === 'BULANAN'
                          ? 'Bulan'
                          : tipePeriode === 'TRIWULAN'
                            ? 'Triwulan'
                            : 'Semester'}
                      </label>
                      <select
                        value={subPeriode}
                        onChange={(e) => setSubPeriode(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                      >
                        {tipePeriode === 'BULANAN' &&
                          BULAN_OPTIONS.map((b) => (
                            <option key={b.value} value={b.value}>
                              {b.label}
                            </option>
                          ))}
                        {tipePeriode === 'TRIWULAN' &&
                          TRIWULAN_OPTIONS.map((tw) => (
                            <option key={tw.value} value={tw.value}>
                              {tw.label}
                            </option>
                          ))}
                        {tipePeriode === 'SEMESTER' &&
                          SEMESTER_OPTIONS.map((sm) => (
                            <option key={sm.value} value={sm.value}>
                              {sm.label}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Jenis Layanan
                    </label>
                    <select
                      value={jenisFilter}
                      onChange={(e) => setJenisFilter(e.target.value as JenisLayananLaporan)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="ALL">Semua Layanan</option>
                      {SERVICE_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {LAYANAN_LAPORAN_META[k].shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Status
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as 'ALL' | 'SELESAI' | 'PROSES')
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="ALL">Semua Status</option>
                      <option value="SELESAI">Selesai</option>
                      <option value="PROSES">Proses / Menunggu</option>
                    </select>
                  </div>

                  <div className={tipePeriode === 'TAHUNAN' ? 'lg:col-span-2' : ''}>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Cari
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Masjid, instansi, nomor surat..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                    Total Layanan
                  </p>
                  <p className="text-2xl font-extrabold text-slate-800 mt-1">{summary.total}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{initialData?.scopeLabel}</p>
                </div>
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Selesai
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-600 mt-1">{summary.selesai}</p>
                </div>
                <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Proses / Menunggu
                  </p>
                  <p className="text-2xl font-extrabold text-amber-600 mt-1">{summary.proses}</p>
                </div>
                <div className="bg-white rounded-2xl border border-blue-200 p-4 shadow-xs">
                  <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wide">
                    Kepatuhan SLA
                  </p>
                  <p className="text-2xl font-extrabold text-blue-700 mt-1">
                    {summary.evaluatedCount > 0 ? `${summary.slaPct}%` : '-'}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {summary.tepatWaktu} / {summary.evaluatedCount} tepat waktu
                  </p>
                </div>
              </div>

              {/* Tabel Rekap per Layanan */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    Ringkasan Per Jenis Layanan
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 px-4">Jenis Layanan</th>
                        <th className="py-2.5 px-3 text-center">Target SLA</th>
                        <th className="py-2.5 px-3 text-center">Total</th>
                        <th className="py-2.5 px-3 text-center">Selesai</th>
                        <th className="py-2.5 px-3 text-center">Proses</th>
                        <th className="py-2.5 px-3 text-center">Tepat SLA</th>
                        <th className="py-2.5 px-3 text-center">Lewat SLA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rekapPerLayanan.map((rk) => (
                        <tr key={rk.layananKey} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-bold text-slate-800">{rk.layananLabel}</td>
                          <td className="py-3 px-3 text-center text-slate-600">
                            {rk.targetSlaHK} HK
                          </td>
                          <td className="py-3 px-3 text-center font-extrabold text-slate-900">
                            {rk.total}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-emerald-700">
                            {rk.selesai}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-amber-600">
                            {rk.proses}
                          </td>
                          <td className="py-3 px-3 text-center text-blue-700 font-semibold">
                            {rk.tepatWaktu}
                          </td>
                          <td className="py-3 px-3 text-center text-rose-600 font-semibold">
                            {rk.terlambat}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tabel Rincian Transaksi */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800">
                    Rincian Transaksi ({filteredRows.length})
                  </h2>
                </div>
                {filteredRows.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">
                      Tidak ada transaksi pada periode {periodeRange.label}
                    </p>
                    <p className="text-xs text-slate-500">
                      Ubah filter periode, tahun, atau jenis layanan untuk melihat data lainnya.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/70 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3 px-4 w-10 text-center">No</th>
                          <th className="py-3 px-4 min-w-[160px]">Layanan</th>
                          <th className="py-3 px-4 min-w-[120px]">Tanggal</th>
                          <th className="py-3 px-4 min-w-[220px]">Pemohon / Masjid / Instansi</th>
                          <th className="py-3 px-4 min-w-[160px]">No. Dokumen</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-center">SLA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.map((row, idx) => {
                          const meta = LAYANAN_LAPORAN_META[row.layananKey];
                          return (
                            <tr key={row.id} className="hover:bg-emerald-50/25 align-top">
                              <td className="py-3 px-4 text-center font-bold text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeClass}`}
                                >
                                  {meta.shortLabel}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                                {row.tanggalPermohonan
                                  ? formatTanggalIndo(row.tanggalPermohonan)
                                  : '-'}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-bold text-slate-800">{row.pemohonAtauObjek}</p>
                                {row.detailSingkat && (
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {row.detailSingkat}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                                {row.nomorDokumen || '-'}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${
                                    row.isSelesai
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                      : 'bg-amber-100 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                {row.slaHariKerja === null ? (
                                  <span className="text-slate-400">-</span>
                                ) : (
                                  <span
                                    className={`font-bold ${
                                      row.tepatWaktu ? 'text-emerald-700' : 'text-rose-600'
                                    }`}
                                  >
                                    {row.slaHariKerja} HK
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Modal Pengaturan Cetak PDF Resmi */}
      {printOpen && initialData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Cetak Laporan {tipePeriode} (PDF A4)</h3>
                <p className="text-xs text-emerald-100">{periodeRange.label}</p>
              </div>
              <button
                type="button"
                onClick={() => setPrintOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tempat & Tanggal Cetak</label>
                <input
                  type="text"
                  value={kotaTanggal}
                  onChange={(e) => setKotaTanggal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="font-bold text-slate-800">Mengetahui (Kiri)</p>
                {initialData.pejabatOptions.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const found = initialData.pejabatOptions.find((p) => p.id === e.target.value);
                      if (found) {
                        setKasiNama(found.nama);
                        setKasiNip(found.nip);
                        setKasiJabatan(found.jabatan || 'Kepala Seksi Bimas Islam');
                      }
                    }}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">— Ambil dari Daftar Pejabat —</option>
                    {initialData.pejabatOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} — {p.jabatan}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={kasiJabatan}
                  onChange={(e) => setKasiJabatan(e.target.value)}
                  placeholder="Jabatan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={kasiNama}
                    onChange={(e) => setKasiNama(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={kasiNip}
                    onChange={(e) => setKasiNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="font-bold text-slate-800">Penanggung Jawab (Kanan)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={pjNama}
                    onChange={(e) => setPjNama(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={pjNip}
                    onChange={(e) => setPjNip(e.target.value)}
                    placeholder="NIP"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  handlePrintPdf();
                  setPrintOpen(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Printer className="w-4 h-4" />
                Buka Cetak / PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
