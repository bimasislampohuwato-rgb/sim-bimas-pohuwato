'use client';

import React, { useState, useEffect } from 'react';
import { X, Printer, ExternalLink } from 'lucide-react';
import {
  formatTanggalIndo,
  getJenisLayananLongLabel,
  type LayananRohaniwanItem,
  type PejabatSigner,
  type ProfilKantorKop,
  type RohaniwanPejabatItem,
} from '@/lib/rohaniwan/types';

interface LaporanRohaniwanModalProps {
  item: LayananRohaniwanItem | null;
  profilKantor: ProfilKantorKop;
  pejabatList: RohaniwanPejabatItem[];
  kasiBimas: PejabatSigner;
  currentUser: { nama: string; nip: string };
  onClose: () => void;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function LaporanRohaniwanModal({
  item,
  profilKantor,
  pejabatList,
  kasiBimas,
  currentUser,
  onClose,
}: LaporanRohaniwanModalProps) {
  const [pjNama, setPjNama] = useState('');
  const [pjNip, setPjNip] = useState('');
  const [pjJabatan, setPjJabatan] = useState('Penanggung Jawab');
  const [kasiNama, setKasiNama] = useState('');
  const [kasiNip, setKasiNip] = useState('');
  const [kasiJabatan, setKasiJabatan] = useState('Kepala Seksi Bimas Islam');
  const [kotaTanggal, setKotaTanggal] = useState('');

  const kasiOptions = pejabatList.filter((p) => p.kategori === 'KEPALA_SEKSI' && p.is_active);
  const pjOptions = pejabatList.filter((p) => p.kategori === 'PENANGGUNG_JAWAB' && p.is_active);

  useEffect(() => {
    if (!item) return;
    const defaultPj = pjOptions.find((p) => p.is_default) || pjOptions[0];
    const defaultKasi = kasiOptions.find((p) => p.is_default) || kasiOptions[0];

    setPjNama(item.pj_nama || defaultPj?.nama_lengkap || currentUser.nama || '');
    setPjNip(item.pj_nip || defaultPj?.nip || currentUser.nip || '');
    setPjJabatan(item.pj_jabatan || defaultPj?.jabatan || 'Penanggung Jawab');
    setKasiNama(item.kasi_nama || defaultKasi?.nama_lengkap || kasiBimas.nama || '');
    setKasiNip(item.kasi_nip || defaultKasi?.nip || kasiBimas.nip || '');
    setKasiJabatan(
      item.kasi_jabatan || defaultKasi?.jabatan || kasiBimas.jabatan || 'Kepala Seksi Bimas Islam'
    );
    setKotaTanggal(`Pohuwato, ${formatTanggalIndo(new Date().toISOString().slice(0, 10))}`);
  }, [item, kasiBimas, currentUser]);

  if (!item) return null;

  const handlePrintPdf = () => {
    const printWin = window.open('', '_blank', 'width=960,height=760');
    if (!printWin) {
      window.print();
      return;
    }

    const petugasRows =
      item.petugas_list.length > 0
        ? item.petugas_list
            .map(
              (p, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${escapeHtml(p.nama_lengkap)}</td>
            <td>${escapeHtml(p.nip || '-')}</td>
            <td>${escapeHtml(p.pangkat_gol || '-')}</td>
            <td>${escapeHtml(p.jabatan || '-')}</td>
            <td>${escapeHtml(p.peran)}</td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:12px;">Belum ada data petugas pelaksana.</td></tr>`;

    const fotosHtml =
      item.foto_kegiatan_urls.length > 0
        ? `<div class="foto-grid">${item.foto_kegiatan_urls
            .map(
              (f, i) => `
            <div class="foto-card">
              <img src="${escapeHtml(f.url)}" alt="Foto ${i + 1}" />
              <div class="foto-caption">${escapeHtml(f.caption || `Dokumentasi Kegiatan ${i + 1}`)}</div>
            </div>`
            )
            .join('')}</div>`
        : `<p style="font-size:11pt;color:#64748b;font-style:italic;margin:6px 0;">Belum ada foto dokumentasi kegiatan yang diunggah.</p>`;

    const logoHtml = profilKantor.logo_url
      ? `<img src="${escapeHtml(profilKantor.logo_url)}" alt="Logo" class="kop-logo" />`
      : '';

    const docHtml = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Layanan Rohaniwan & Pembaca Doa - ${escapeHtml(item.nama_kegiatan)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 16mm 14mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      line-height: 1.45;
      color: #111827;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    .kop {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 3px double #111827;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .kop-logo {
      width: 68px;
      height: 68px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .kop-text {
      flex: 1;
      text-align: center;
    }
    .kop-text .b1 { font-size: 12pt; font-weight: bold; }
    .kop-text .b2 { font-size: 13pt; font-weight: bold; }
    .kop-text .b3 { font-size: 11.5pt; font-weight: bold; }
    .kop-text .b4 { font-size: 9.5pt; color: #374151; margin-top: 2px; }
    .judul {
      text-align: center;
      margin: 10px 0 16px 0;
    }
    .judul h1 {
      font-size: 12.5pt;
      text-transform: uppercase;
      margin: 0;
      text-decoration: underline;
    }
    .judul p {
      font-size: 10.5pt;
      margin: 4px 0 0 0;
    }
    h2.section {
      font-size: 11pt;
      font-weight: bold;
      margin: 14px 0 6px 0;
      text-transform: uppercase;
      border-left: 3px solid #065f46;
      padding-left: 8px;
    }
    table.info {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    table.info td {
      padding: 4px 6px;
      vertical-align: top;
      font-size: 10.5pt;
    }
    table.info td.lbl { width: 34%; font-weight: bold; }
    table.info td.sep { width: 3%; }
    table.grid {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      margin-bottom: 10px;
    }
    table.grid th, table.grid td {
      border: 1px solid #374151;
      padding: 5px 7px;
      font-size: 9.8pt;
      vertical-align: top;
    }
    table.grid th {
      background: #ecfdf5;
      text-align: left;
      font-weight: bold;
    }
    .dok-list {
      margin: 6px 0 10px 18px;
      padding: 0;
      font-size: 10.5pt;
    }
    .dok-list li { margin-bottom: 4px; }
    .foto-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-top: 8px;
      page-break-inside: avoid;
    }
    .foto-card {
      border: 1px solid #cbd5e1;
      padding: 6px;
      text-align: center;
      page-break-inside: avoid;
    }
    .foto-card img {
      width: 100%;
      height: 170px;
      object-fit: cover;
      display: block;
    }
    .foto-caption {
      font-size: 9pt;
      margin-top: 4px;
      color: #374151;
    }
    .ttd-wrap {
      display: flex;
      justify-content: space-between;
      margin-top: 28px;
      page-break-inside: avoid;
    }
    .ttd-box {
      width: 45%;
      font-size: 10.5pt;
      line-height: 1.4;
    }
    .ttd-space { height: 64px; }
    .ttd-name { font-weight: bold; text-decoration: underline; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="kop">
    ${logoHtml}
    <div class="kop-text">
      <div class="b1">${escapeHtml(profilKantor.kop_baris_1)}</div>
      <div class="b2">${escapeHtml(profilKantor.kop_baris_2)}</div>
      <div class="b3">${escapeHtml(profilKantor.kop_baris_3)}</div>
      <div class="b4">${escapeHtml(profilKantor.kop_baris_4)}</div>
    </div>
  </div>

  <div class="judul">
    <h1>Laporan Pelaksanaan Layanan Rohaniwan dan Pembaca Doa</h1>
    <p>Jenis Layanan: ${escapeHtml(getJenisLayananLongLabel(item.jenis_layanan))}</p>
  </div>

  <h2 class="section">I. Data Permohonan</h2>
  <table class="info">
    <tr><td class="lbl">Instansi / Lembaga Pemohon</td><td class="sep">:</td><td>${escapeHtml(item.instansi_pemohon)}</td></tr>
    <tr><td class="lbl">Nomor Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.nomor_surat_permohonan)}</td></tr>
    <tr><td class="lbl">Tanggal Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(formatTanggalIndo(item.tanggal_surat_permohonan))}</td></tr>
    <tr><td class="lbl">Nama Kegiatan</td><td class="sep">:</td><td>${escapeHtml(item.nama_kegiatan)}</td></tr>
    <tr><td class="lbl">Hari / Tanggal Kegiatan</td><td class="sep">:</td><td>${escapeHtml(formatTanggalIndo(item.tanggal_kegiatan, true))}</td></tr>
    <tr><td class="lbl">Waktu Kegiatan</td><td class="sep">:</td><td>${escapeHtml(item.waktu_kegiatan)}</td></tr>
    <tr><td class="lbl">Tempat Kegiatan</td><td class="sep">:</td><td>${escapeHtml(item.tempat_kegiatan)}</td></tr>
    <tr><td class="lbl">Status Pelaksanaan</td><td class="sep">:</td><td><strong>${escapeHtml(item.status)}</strong></td></tr>
    ${item.catatan ? `<tr><td class="lbl">Keterangan</td><td class="sep">:</td><td>${escapeHtml(item.catatan)}</td></tr>` : ''}
  </table>

  <h2 class="section">II. Data Pelaksanaan (Petugas)</h2>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:32px;text-align:center;">No</th>
        <th>Nama Lengkap</th>
        <th>NIP</th>
        <th>Pangkat / Gol</th>
        <th>Jabatan</th>
        <th>Peran</th>
      </tr>
    </thead>
    <tbody>
      ${petugasRows}
    </tbody>
  </table>

  <h2 class="section">III. Kelengkapan Dokumen</h2>
  <ul class="dok-list">
    <li><strong>Surat Permohonan:</strong> ${
      item.file_surat_permohonan_url
        ? `Tersedia (${escapeHtml(item.file_surat_permohonan_name || 'Terunggah')})`
        : 'Belum diunggah'
    }</li>
    <li><strong>Surat Tugas:</strong> ${
      item.file_surat_tugas_url
        ? `Tersedia (${escapeHtml(item.file_surat_tugas_name || 'Terunggah')})`
        : 'Belum diunggah'
    }</li>
    <li><strong>Dokumentasi Foto Kegiatan:</strong> ${item.foto_kegiatan_urls.length} foto</li>
  </ul>

  <h2 class="section">IV. Dokumentasi Foto Kegiatan</h2>
  ${fotosHtml}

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
      <div>${escapeHtml(pjJabatan || 'Penanggung Jawab')},</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(pjNama || '..................................................')}</div>
      <div>NIP. ${escapeHtml(pjNip || '..............................')}</div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 450);
    };
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(docHtml);
    printWin.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold">Pratinjau & Unduh Laporan PDF</h2>
            <p className="text-xs text-emerald-100/90">
              Sesuaikan penandatangan bila diperlukan, lalu klik &ldquo;Cetak / Unduh PDF&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Signer Controls */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">
              Penanggung Jawab / Ketua Tim
            </label>
            {pjOptions.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  const picked = pjOptions.find((p) => p.id === e.target.value);
                  if (picked) {
                    setPjNama(picked.nama_lengkap);
                    setPjNip(picked.nip);
                    setPjJabatan(picked.jabatan);
                  }
                }}
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-900"
              >
                <option value="">— Pilih Referensi PJ —</option>
                {pjOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_lengkap} ({p.jabatan})
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={pjNama}
              onChange={(e) => setPjNama(e.target.value)}
              placeholder="Nama Penanggung Jawab"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={pjNip}
              onChange={(e) => setPjNip(e.target.value)}
              placeholder="NIP Penanggung Jawab"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={pjJabatan}
              onChange={(e) => setPjJabatan(e.target.value)}
              placeholder="Jabatan Penanggung Jawab"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">
              Mengetahui: Kepala Seksi
            </label>
            {kasiOptions.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  const picked = kasiOptions.find((p) => p.id === e.target.value);
                  if (picked) {
                    setKasiNama(picked.nama_lengkap);
                    setKasiNip(picked.nip);
                    setKasiJabatan(picked.jabatan);
                  }
                }}
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-900"
              >
                <option value="">— Pilih Referensi Kasi —</option>
                {kasiOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_lengkap} ({p.jabatan})
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={kasiNama}
              onChange={(e) => setKasiNama(e.target.value)}
              placeholder="Nama Kepala Seksi Bimas Islam"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={kasiNip}
              onChange={(e) => setKasiNip(e.target.value)}
              placeholder="NIP Kepala Seksi Bimas Islam"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={kasiJabatan}
              onChange={(e) => setKasiJabatan(e.target.value)}
              placeholder="Jabatan Kepala Seksi"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-1 flex flex-col justify-between">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">
                Tempat & Tanggal Laporan
              </label>
              <input
                type="text"
                value={kotaTanggal}
                onChange={(e) => setKotaTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs mt-1"
              />
            </div>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow transition"
            >
              <Printer className="w-4 h-4" />
              Cetak / Unduh PDF
            </button>
          </div>
        </div>

        {/* Preview Sheet */}
        <div className="flex-1 overflow-y-auto bg-slate-200/70 p-4 sm:p-6">
          <div className="bg-white max-w-[210mm] mx-auto shadow-lg rounded-md p-6 sm:p-10 font-serif text-slate-900 text-sm space-y-5">
            {/* Kop */}
            <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-3">
              {profilKantor.logo_url && (
                <img
                  src={profilKantor.logo_url}
                  alt="Logo"
                  className="w-16 h-16 object-contain shrink-0"
                />
              )}
              <div className="flex-1 text-center leading-tight">
                <p className="text-xs sm:text-sm font-bold">{profilKantor.kop_baris_1}</p>
                <p className="text-sm sm:text-base font-bold">{profilKantor.kop_baris_2}</p>
                <p className="text-xs sm:text-sm font-bold">{profilKantor.kop_baris_3}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">{profilKantor.kop_baris_4}</p>
              </div>
            </div>

            {/* Title */}
            <div className="text-center">
              <h3 className="text-sm sm:text-base font-bold uppercase underline">
                Laporan Pelaksanaan Layanan Rohaniwan dan Pembaca Doa
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Jenis Layanan: {getJenisLayananLongLabel(item.jenis_layanan)}
              </p>
            </div>

            {/* Section I */}
            <div>
              <h4 className="text-xs font-bold uppercase border-l-4 border-emerald-700 pl-2 mb-2">
                I. Data Permohonan
              </h4>
              <table className="w-full text-xs">
                <tbody>
                  <tr>
                    <td className="py-1 font-bold w-48">Instansi / Lembaga Pemohon</td>
                    <td className="py-1 w-4">:</td>
                    <td className="py-1">{item.instansi_pemohon}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Nomor Surat Permohonan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{item.nomor_surat_permohonan}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Tanggal Surat Permohonan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{formatTanggalIndo(item.tanggal_surat_permohonan)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Nama Kegiatan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{item.nama_kegiatan}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Hari / Tanggal Kegiatan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{formatTanggalIndo(item.tanggal_kegiatan, true)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Waktu Kegiatan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{item.waktu_kegiatan}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Tempat Kegiatan</td>
                    <td className="py-1">:</td>
                    <td className="py-1">{item.tempat_kegiatan}</td>
                  </tr>
                  <tr>
                    <td className="py-1 font-bold">Status Pelaksanaan</td>
                    <td className="py-1">:</td>
                    <td className="py-1 font-bold">{item.status}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Section II */}
            <div>
              <h4 className="text-xs font-bold uppercase border-l-4 border-emerald-700 pl-2 mb-2">
                II. Data Pelaksanaan (Petugas)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-400 border-collapse">
                  <thead className="bg-emerald-50">
                    <tr>
                      <th className="border border-slate-400 px-2 py-1.5 w-8 text-center">No</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Nama Lengkap</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">NIP</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Pangkat/Gol</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Jabatan</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">Peran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.petugas_list.length > 0 ? (
                      item.petugas_list.map((p, idx) => (
                        <tr key={p.id}>
                          <td className="border border-slate-400 px-2 py-1.5 text-center">{idx + 1}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{p.nama_lengkap}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{p.nip || '-'}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{p.pangkat_gol || '-'}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{p.jabatan || '-'}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{p.peran}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-slate-400 px-2 py-3 text-center text-slate-500 italic"
                        >
                          Belum ada data petugas pelaksana.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section III */}
            <div>
              <h4 className="text-xs font-bold uppercase border-l-4 border-emerald-700 pl-2 mb-2">
                III. Kelengkapan Dokumen
              </h4>
              <ul className="list-disc ml-5 text-xs space-y-1 font-sans">
                <li>
                  <strong>Surat Permohonan:</strong>{' '}
                  {item.file_surat_permohonan_url ? (
                    <a
                      href={item.file_surat_permohonan_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 hover:underline inline-flex items-center gap-1"
                    >
                      {item.file_surat_permohonan_name || 'Lihat Dokumen'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-500">Belum diunggah</span>
                  )}
                </li>
                <li>
                  <strong>Surat Tugas:</strong>{' '}
                  {item.file_surat_tugas_url ? (
                    <a
                      href={item.file_surat_tugas_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:underline inline-flex items-center gap-1"
                    >
                      {item.file_surat_tugas_name || 'Lihat Dokumen'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-500">Belum diunggah</span>
                  )}
                </li>
                <li>
                  <strong>Foto Kegiatan:</strong> {item.foto_kegiatan_urls.length} foto
                </li>
              </ul>
            </div>

            {/* Section IV */}
            <div>
              <h4 className="text-xs font-bold uppercase border-l-4 border-emerald-700 pl-2 mb-2">
                IV. Dokumentasi Foto Kegiatan
              </h4>
              {item.foto_kegiatan_urls.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {item.foto_kegiatan_urls.map((f, idx) => (
                    <div key={`${f.url}_${idx}`} className="border border-slate-300 p-2 text-center">
                      <img
                        src={f.url}
                        alt={f.caption || `Foto ${idx + 1}`}
                        className="w-full h-44 object-cover"
                      />
                      <p className="text-[11px] text-slate-600 mt-1">
                        {f.caption || `Dokumentasi Kegiatan ${idx + 1}`}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">
                  Belum ada foto dokumentasi kegiatan.
                </p>
              )}
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-2 gap-6 pt-6 text-xs">
              <div>
                <p>Mengetahui,</p>
                <p>{kasiJabatan || 'Kepala Seksi Bimas Islam'}</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {kasiNama || '............................................'}
                </p>
                <p>NIP. {kasiNip || '..............................'}</p>
              </div>
              <div>
                <p>{kotaTanggal}</p>
                <p>{pjJabatan || 'Penanggung Jawab'},</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {pjNama || '............................................'}
                </p>
                <p>NIP. {pjNip || '..............................'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
