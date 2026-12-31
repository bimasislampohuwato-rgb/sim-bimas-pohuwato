'use client';

import React, { useState, useEffect } from 'react';
import { X, Printer } from 'lucide-react';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import {
  DEFAULT_KOP_STYLE,
  formatJabatanWithStatus,
  type KopLineStyle,
  type ProfilKantorSimas,
} from '@/lib/layanan-simas/types';
import type { PengukuranKiblatItem } from '@/lib/kiblat/permohonan-types';

interface PrintLaporanKiblatModalProps {
  item: PengukuranKiblatItem | null;
  profilKantor: ProfilKantorSimas;
  kasiBimas: { nama: string; nip: string; jabatan: string };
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

export default function PrintLaporanKiblatModal({
  item,
  profilKantor,
  kasiBimas,
  currentUser,
  onClose,
}: PrintLaporanKiblatModalProps) {
  const [kotaTanggal, setKotaTanggal] = useState('');
  const [pjNama, setPjNama] = useState('');
  const [pjNip, setPjNip] = useState('');
  const [kasiNama, setKasiNama] = useState('');
  const [kasiNip, setKasiNip] = useState('');

  useEffect(() => {
    if (!item) return;
    setPjNama(item.pj_nama || currentUser.nama || '');
    setPjNip(item.pj_nip || currentUser.nip || '');
    setKasiNama(item.kasi_nama || kasiBimas.nama || '');
    setKasiNip(item.kasi_nip || kasiBimas.nip || '');
    const base = item.tanggal_terbit_sertifikat || item.tanggal_pengukuran || new Date().toISOString().slice(0, 10);
    setKotaTanggal(`Pohuwato, ${formatTanggalIndo(base)}`);
  }, [item, kasiBimas, currentUser]);

  if (!item) return null;

  const kopStyle = profilKantor.kop_style || DEFAULT_KOP_STYLE;
  const letterFont = kopStyle.baris_1.fontFamily || 'Times New Roman';
  const lineCss = (st: KopLineStyle) =>
    `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;
  const effectiveJabatan = formatJabatanWithStatus(item.pejabat_jabatan || '', item.status_pejabat);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      window.print();
      return;
    }

    const logoHtml = profilKantor.logo_url
      ? `<img src="${escapeHtml(profilKantor.logo_url)}" alt="Logo" class="kop-logo" />`
      : '';

    const checklistHtml = (item.persyaratan_checklist || [])
      .map(
        (c, i) => `
      <tr>
        <td style="text-align:center;width:28px">${i + 1}</td>
        <td>${escapeHtml(c.label)}</td>
        <td style="text-align:center;width:90px">${c.terpenuhi ? 'Lengkap' : 'Belum'}</td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Pengukuran Arah Kiblat - ${escapeHtml(item.nama_masjid)}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 16mm; }
    * { box-sizing: border-box; }
    body { font-family: '${escapeHtml(letterFont)}', serif; font-size: 10.5pt; line-height: 1.4; color: #111827; margin: 0; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 8px; margin-bottom: 16px; }
    .kop-logo { width: 64px; height: 64px; object-fit: contain; flex-shrink: 0; }
    .kop-text { flex: 1; text-align: center; }
    .judul { text-align: center; margin: 8px 0 14px 0; }
    .judul h1 { font-size: 12.5pt; font-weight: bold; text-decoration: underline; margin: 0; }
    .judul p { font-size: 10pt; margin: 3px 0 0 0; }
    h2.section { font-size: 10pt; font-weight: bold; margin: 12px 0 6px 0; text-transform: uppercase; border-left: 3px solid #065f46; padding-left: 8px; }
    table.info { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    table.info td { padding: 3px 6px; vertical-align: top; }
    table.info td.lbl { width: 35%; }
    table.info td.sep { width: 3%; }
    table.bordered { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin-bottom: 10px; }
    table.bordered th, table.bordered td { border: 1px solid #cbd5e1; padding: 5px 6px; }
    table.bordered th { background: #f1f5f9; }
    .foto { max-width: 240px; max-height: 160px; object-fit: cover; border: 1px solid #cbd5e1; margin-top: 6px; }
    .ttd-wrap { display: flex; justify-content: space-between; margin-top: 28px; page-break-inside: avoid; }
    .ttd-box { width: 45%; text-align: center; font-size: 10pt; }
    .ttd-space { height: 60px; }
    .ttd-name { font-weight: bold; text-decoration: underline; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="kop">
    ${logoHtml}
    <div class="kop-text">
      <div style="${lineCss(kopStyle.baris_1)}">${escapeHtml(profilKantor.kop_baris_1)}</div>
      <div style="${lineCss(kopStyle.baris_2)}">${escapeHtml(profilKantor.kop_baris_2)}</div>
      ${profilKantor.kop_baris_3 ? `<div style="${lineCss(kopStyle.baris_3)}">${escapeHtml(profilKantor.kop_baris_3)}</div>` : ''}
      ${profilKantor.kop_baris_4 ? `<div style="${lineCss(kopStyle.baris_4)}">${escapeHtml(profilKantor.kop_baris_4)}</div>` : ''}
    </div>
  </div>

  <div class="judul">
    <h1>LAPORAN PENGUKURAN ARAH KIBLAT (${item.jenis_lembaga === 'MUSHALLA' ? 'MUSHALLA' : 'MASJID'} BARU)</h1>
    <p>Seksi Bimbingan Masyarakat Islam — Kabupaten Pohuwato</p>
  </div>

  <h2 class="section">I. Data Permohonan</h2>
  <table class="info">
    <tr><td class="lbl">Nama ${item.jenis_lembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid'}</td><td class="sep">:</td><td><strong>${escapeHtml(item.nama_masjid)}</strong></td></tr>
    <tr><td class="lbl">Alamat Lokasi</td><td class="sep">:</td><td>${escapeHtml([item.alamat, item.desa_kelurahan, item.kecamatan ? `Kec. ${item.kecamatan}` : ''].filter(Boolean).join(', ') || '-')}</td></tr>
    <tr><td class="lbl">Nama Pemohon / Panitia</td><td class="sep">:</td><td>${escapeHtml(item.nama_pemohon || '-')} ${item.no_hp_pemohon ? `(${escapeHtml(item.no_hp_pemohon)})` : ''}</td></tr>
    <tr><td class="lbl">No. Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.nomor_surat_permohonan || '-')}</td></tr>
    <tr><td class="lbl">Tgl. Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_surat_permohonan ? formatTanggalIndo(item.tanggal_surat_permohonan) : '-')}</td></tr>
    <tr><td class="lbl">Tgl. Berkas Lengkap (SLA 2 HK)</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_berkas_lengkap ? formatTanggalIndo(item.tanggal_berkas_lengkap) : '-')}</td></tr>
  </table>

  <h2 class="section">II. Hasil Pengukuran Lapangan</h2>
  <table class="info">
    <tr><td class="lbl">Tanggal Pengukuran</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_pengukuran ? formatTanggalIndo(item.tanggal_pengukuran) : '-')}</td></tr>
    <tr><td class="lbl">Petugas Pengukur</td><td class="sep">:</td><td>${escapeHtml(item.petugas_pengukur || '-')}</td></tr>
    <tr><td class="lbl">Koordinat (Lat / Lng)</td><td class="sep">:</td><td>${item.latitude ?? '-'}, ${item.longitude ?? '-'} ${item.lintang_utara || item.bujur_timur ? `(${escapeHtml(item.lintang_utara || '')} / ${escapeHtml(item.bujur_timur || '')})` : ''}</td></tr>
    <tr><td class="lbl">Elevasi Tempat</td><td class="sep">:</td><td>${item.elevasi_tempat !== null ? `${item.elevasi_tempat} m dpl` : '-'}</td></tr>
    <tr><td class="lbl">Azimut Kiblat</td><td class="sep">:</td><td><strong>${item.azimut_kiblat !== null ? `${item.azimut_kiblat}°` : '-'}</strong></td></tr>
    <tr><td class="lbl">No. Register Sertifikat</td><td class="sep">:</td><td><strong>${escapeHtml(item.nomor_register || '-')}</strong></td></tr>
    <tr><td class="lbl">Pejabat Penandatangan</td><td class="sep">:</td><td>${escapeHtml(item.pejabat_nama || '-')} ${effectiveJabatan ? `(${escapeHtml(effectiveJabatan)})` : ''}</td></tr>
    <tr><td class="lbl">Status Layanan</td><td class="sep">:</td><td><strong>${escapeHtml(item.status)}</strong></td></tr>
  </table>
  ${item.foto_pengukuran_url ? `<div><img src="${escapeHtml(item.foto_pengukuran_url)}" alt="Foto Pengukuran" class="foto" /></div>` : ''}

  ${
    checklistHtml
      ? `<h2 class="section">III. Kelengkapan Persyaratan (SP)</h2>
  <table class="bordered">
    <thead><tr><th>No</th><th>Persyaratan</th><th>Status</th></tr></thead>
    <tbody>${checklistHtml}</tbody>
  </table>`
      : ''
  }

  <div class="ttd-wrap">
    <div class="ttd-box">
      <div>Mengetahui,</div>
      <div>${escapeHtml(kasiBimas.jabatan || 'Kepala Seksi Bimas Islam')}</div>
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Cetak Laporan Pengukuran Arah Kiblat</h3>
            <p className="text-xs text-emerald-100">{item.nama_masjid}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tempat & Tanggal Cetak</label>
            <input
              type="text"
              value={kotaTanggal}
              onChange={(e) => setKotaTanggal(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-slate-700">Mengetahui (Kasi Bimas)</p>
              <input
                type="text"
                value={kasiNama}
                onChange={(e) => setKasiNama(e.target.value)}
                placeholder="Nama"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <input
                type="text"
                value={kasiNip}
                onChange={(e) => setKasiNip(e.target.value)}
                placeholder="NIP"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
              />
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-slate-700">Penanggung Jawab</p>
              <input
                type="text"
                value={pjNama}
                onChange={(e) => setPjNama(e.target.value)}
                placeholder="Nama"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <input
                type="text"
                value={pjNip}
                onChange={(e) => setPjNip(e.target.value)}
                placeholder="NIP"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
