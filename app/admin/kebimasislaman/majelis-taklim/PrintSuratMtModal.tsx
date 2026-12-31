'use client';

import React, { useState, useEffect } from 'react';
import { X, Printer, FileText, ClipboardList } from 'lucide-react';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import {
  DEFAULT_KOP_STYLE,
  formatJabatanWithStatus,
  type KopLineStyle,
  type ProfilKantorSimas,
} from '@/lib/layanan-simas/types';
import { getJenisMtLabel, type LayananMajelisTaklimItem } from '@/lib/majelis-taklim/types';

interface PrintSuratMtModalProps {
  item: LayananMajelisTaklimItem | null;
  initialMode: 'surat' | 'laporan';
  profilKantor: ProfilKantorSimas;
  profilKantorList: ProfilKantorSimas[];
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

export default function PrintSuratMtModal({
  item,
  initialMode,
  profilKantor,
  profilKantorList,
  kasiBimas,
  currentUser,
  onClose,
}: PrintSuratMtModalProps) {
  const [mode, setMode] = useState<'surat' | 'laporan'>(initialMode);
  const [selectedUnitKey, setSelectedUnitKey] = useState(profilKantor.unit_key);
  const [kotaTanggal, setKotaTanggal] = useState('');
  const [pjNama, setPjNama] = useState('');
  const [pjNip, setPjNip] = useState('');
  const [kasiNama, setKasiNama] = useState('');
  const [kasiNip, setKasiNip] = useState('');

  useEffect(() => {
    if (!item) return;
    setMode(initialMode);
    setSelectedUnitKey(item.unit_key_penerbit || profilKantor.unit_key);
    setPjNama(item.pj_nama || currentUser.nama || '');
    setPjNip(item.pj_nip || currentUser.nip || '');
    setKasiNama(item.kasi_nama || kasiBimas.nama || '');
    setKasiNip(item.kasi_nip || kasiBimas.nip || '');
    const tglBase = item.tanggal_terbit_skt || new Date().toISOString().slice(0, 10);
    setKotaTanggal(`Pohuwato, ${formatTanggalIndo(tglBase)}`);
  }, [item, initialMode, profilKantor, kasiBimas, currentUser]);

  if (!item) return null;

  const activeProfil =
    profilKantorList.find((u) => u.unit_key === selectedUnitKey) || profilKantor;
  const kopStyle = activeProfil.kop_style || DEFAULT_KOP_STYLE;
  const letterFont = kopStyle.baris_1.fontFamily || 'Times New Roman';
  const lineCss = (st: KopLineStyle) =>
    `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;

  const isPerpanjangan = item.jenis_layanan === 'PERPANJANGAN';
  const effectiveJabatan = formatJabatanWithStatus(
    item.pejabat_jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato',
    item.status_pejabat
  );
  const nomorSktTampil = item.nomor_skt_baru || item.nomor_skt_lama || '-';

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      window.print();
      return;
    }

    const logoHtml = activeProfil.logo_url
      ? `<img src="${escapeHtml(activeProfil.logo_url)}" alt="Logo" class="kop-logo" />`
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

    const contentHtml =
      mode === 'surat'
        ? `
  <div class="judul">
    <h1>${isPerpanjangan ? 'SURAT KETERANGAN PERPANJANGAN TERDAFTAR' : 'SURAT KETERANGAN TERDAFTAR'}</h1>
    <h2>MAJELIS TAKLIM</h2>
    <p>Nomor : ${escapeHtml(item.nomor_surat_keluar || item.nomor_skt_baru || '..................................................')}</p>
  </div>

  <p class="p justify">Berdasarkan Peraturan Menteri Agama Republik Indonesia Nomor 29 Tahun 2019 tentang Majelis Taklim, dengan ini menerangkan bahwa:</p>

  <table class="info indent">
    <tr><td class="lbl">No. SKT</td><td class="sep">:</td><td><strong>${escapeHtml(nomorSktTampil)}</strong></td></tr>
    <tr><td class="lbl">Nama Majelis Taklim</td><td class="sep">:</td><td><strong>${escapeHtml(item.nama_majelis_taklim)}</strong></td></tr>
    <tr><td class="lbl">Nama Ketua / Pimpinan</td><td class="sep">:</td><td>${escapeHtml(item.ketua_pimpinan || '-')}</td></tr>
    <tr><td class="lbl">Tahun Berdiri</td><td class="sep">:</td><td>${escapeHtml(item.tahun_berdiri ? String(item.tahun_berdiri) : '-')}</td></tr>
    <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml([item.alamat, item.kelurahan, item.kecamatan ? `Kec. ${item.kecamatan}` : ''].filter(Boolean).join(', ') || '-')}</td></tr>
    ${item.nomor_skt_lama && isPerpanjangan ? `<tr><td class="lbl">No. SKT Sebelumnya</td><td class="sep">:</td><td>${escapeHtml(item.nomor_skt_lama)}</td></tr>` : ''}
  </table>

  <p class="p justify">Surat Keterangan Terdaftar ini berlaku selama <strong>5 (lima) tahun</strong> terhitung sejak tanggal dikeluarkan${item.tanggal_terbit_skt ? ` (${escapeHtml(formatTanggalIndo(item.tanggal_terbit_skt))}` : ''}${item.tanggal_berakhir_skt ? ` sampai dengan ${escapeHtml(formatTanggalIndo(item.tanggal_berakhir_skt))})` : item.tanggal_terbit_skt ? ')' : ''}. Segala sesuatu akan diubah dan diperbaiki sebagaimana mestinya apabila terdapat kekeliruan.</p>

  <div class="ttd-right-wrap">
    <div class="ttd-right">
      <div>${escapeHtml(kotaTanggal)}</div>
      <div>${escapeHtml(effectiveJabatan)}</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(item.pejabat_nama || '..................................................')}</div>
      <div>NIP. ${escapeHtml(item.pejabat_nip || '..............................')}</div>
    </div>
  </div>`
        : `
  <div class="judul">
    <h1>LAPORAN LAYANAN ${escapeHtml(getJenisMtLabel(item.jenis_layanan).toUpperCase())}</h1>
    <p>Seksi Bimbingan Masyarakat Islam — Kabupaten Pohuwato</p>
  </div>

  <h2 class="section">I. Data Permohonan</h2>
  <table class="info">
    <tr><td class="lbl">Jenis Layanan</td><td class="sep">:</td><td><strong>${escapeHtml(getJenisMtLabel(item.jenis_layanan))}</strong></td></tr>
    <tr><td class="lbl">Nama Pemohon</td><td class="sep">:</td><td>${escapeHtml(item.nama_pemohon || '-')}</td></tr>
    <tr><td class="lbl">No. Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.nomor_surat_permohonan || '-')}</td></tr>
    <tr><td class="lbl">Tgl. Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_surat_permohonan ? formatTanggalIndo(item.tanggal_surat_permohonan) : '-')}</td></tr>
    <tr><td class="lbl">Tgl. Berkas Lengkap</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_berkas_lengkap ? formatTanggalIndo(item.tanggal_berkas_lengkap) : '-')}</td></tr>
    ${item.nomor_tiket_ptsp ? `<tr><td class="lbl">No. Tiket PTSP</td><td class="sep">:</td><td>${escapeHtml(item.nomor_tiket_ptsp)}</td></tr>` : ''}
  </table>

  <h2 class="section">II. Identitas Majelis Taklim & SKT</h2>
  <table class="info">
    <tr><td class="lbl">Nama Majelis Taklim</td><td class="sep">:</td><td><strong>${escapeHtml(item.nama_majelis_taklim)}</strong></td></tr>
    <tr><td class="lbl">Ketua / Pimpinan</td><td class="sep">:</td><td>${escapeHtml(item.ketua_pimpinan || '-')}</td></tr>
    <tr><td class="lbl">Kecamatan / Kelurahan</td><td class="sep">:</td><td>${escapeHtml([item.kelurahan, item.kecamatan].filter(Boolean).join(', ') || '-')}</td></tr>
    <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(item.alamat || '-')}</td></tr>
    ${isPerpanjangan ? `<tr><td class="lbl">No. SKT Lama</td><td class="sep">:</td><td>${escapeHtml(item.nomor_skt_lama || '-')}</td></tr>` : ''}
    <tr><td class="lbl">No. SKT Baru / Terbit</td><td class="sep">:</td><td><strong>${escapeHtml(nomorSktTampil)}</strong></td></tr>
    <tr><td class="lbl">Masa Berlaku (5 Tahun)</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_terbit_skt ? formatTanggalIndo(item.tanggal_terbit_skt) : '-')} s.d. ${escapeHtml(item.tanggal_berakhir_skt ? formatTanggalIndo(item.tanggal_berakhir_skt) : '-')}</td></tr>
    <tr><td class="lbl">Status Layanan</td><td class="sep">:</td><td><strong>${escapeHtml(item.status)}</strong></td></tr>
  </table>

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
  </div>`;

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(getJenisMtLabel(item.jenis_layanan))} - ${escapeHtml(item.nama_majelis_taklim)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: '${escapeHtml(letterFont)}', serif; font-size: 11pt; line-height: 1.45; color: #111827; margin: 0; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 10px; margin-bottom: 20px; }
    .kop-logo { width: 66px; height: 66px; object-fit: contain; flex-shrink: 0; }
    .kop-text { flex: 1; text-align: center; }
    .judul { text-align: center; margin: 8px 0 18px 0; }
    .judul h1 { font-size: 13pt; font-weight: bold; text-decoration: underline; margin: 0; }
    .judul h2 { font-size: 12pt; font-weight: bold; margin: 2px 0 0 0; }
    .judul p { font-size: 10.5pt; margin: 4px 0 0 0; }
    .p { margin: 12px 0; }
    .justify { text-align: justify; }
    h2.section { font-size: 10pt; font-weight: bold; margin: 14px 0 6px 0; text-transform: uppercase; border-left: 3px solid #065f46; padding-left: 8px; }
    table.info { width: 100%; border-collapse: collapse; margin: 6px 0 10px 0; }
    table.info.indent { margin-left: 16px; width: calc(100% - 16px); }
    table.info td { padding: 3px 6px; vertical-align: top; }
    table.info td.lbl { width: 34%; }
    table.info td.sep { width: 3%; }
    table.bordered { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin: 6px 0 10px 0; }
    table.bordered th, table.bordered td { border: 1px solid #cbd5e1; padding: 5px 6px; }
    table.bordered th { background: #f1f5f9; }
    .ttd-right-wrap { display: flex; justify-content: flex-end; margin-top: 34px; page-break-inside: avoid; }
    .ttd-right { width: 52%; text-align: center; }
    .ttd-wrap { display: flex; justify-content: space-between; margin-top: 30px; page-break-inside: avoid; }
    .ttd-box { width: 45%; text-align: center; font-size: 10pt; }
    .ttd-space { height: 64px; }
    .ttd-name { font-weight: bold; text-decoration: underline; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="kop">
    ${logoHtml}
    <div class="kop-text">
      <div style="${lineCss(kopStyle.baris_1)}">${escapeHtml(activeProfil.kop_baris_1)}</div>
      <div style="${lineCss(kopStyle.baris_2)}">${escapeHtml(activeProfil.kop_baris_2)}</div>
      ${activeProfil.kop_baris_3 ? `<div style="${lineCss(kopStyle.baris_3)}">${escapeHtml(activeProfil.kop_baris_3)}</div>` : ''}
      ${activeProfil.kop_baris_4 ? `<div style="${lineCss(kopStyle.baris_4)}">${escapeHtml(activeProfil.kop_baris_4)}</div>` : ''}
    </div>
  </div>
  ${contentHtml}
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">
              Cetak {mode === 'surat' ? 'Draft Surat Keterangan / Pengantar' : 'Laporan Layanan'}
            </h3>
            <p className="text-xs text-emerald-100">
              {item.nama_majelis_taklim} — {nomorSktTampil}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('surat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                mode === 'surat'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-300 text-slate-700'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Draft Surat Resmi
            </button>
            <button
              type="button"
              onClick={() => setMode('laporan')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                mode === 'laporan'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-300 text-slate-700'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" /> Laporan Layanan
            </button>
          </div>

          <input
            type="text"
            value={kotaTanggal}
            onChange={(e) => setKotaTanggal(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {profilKantorList.length > 1 && (
            <div>
              <label className="block font-bold text-slate-700 mb-1">KOP Surat Unit Penerbit</label>
              <select
                value={selectedUnitKey}
                onChange={(e) => setSelectedUnitKey(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {profilKantorList.map((u) => (
                  <option key={u.unit_key} value={u.unit_key}>
                    {u.jenis_unit === 'kua' ? `[KUA] ${u.nama_kantor}` : `[Kantor Induk] ${u.nama_kantor}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'laporan' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-bold text-slate-700">Mengetahui (Kasi Bimas)</p>
                <input
                  type="text"
                  value={kasiNama}
                  onChange={(e) => setKasiNama(e.target.value)}
                  placeholder="Nama"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                />
                <input
                  type="text"
                  value={kasiNip}
                  onChange={(e) => setKasiNip(e.target.value)}
                  placeholder="NIP"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-bold text-slate-700">Penanggung Jawab</p>
                <input
                  type="text"
                  value={pjNama}
                  onChange={(e) => setPjNama(e.target.value)}
                  placeholder="Nama"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                />
                <input
                  type="text"
                  value={pjNip}
                  onChange={(e) => setPjNip(e.target.value)}
                  placeholder="NIP"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
            </div>
          )}

          <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-1 text-slate-700">
            <p className="font-bold text-emerald-950">Preview Ringkas</p>
            <p>
              <strong>Majelis Taklim:</strong> {item.nama_majelis_taklim} ({item.ketua_pimpinan || '-'})
            </p>
            <p>
              <strong>Nomor SKT:</strong> {nomorSktTampil}
            </p>
            <p>
              <strong>Masa Berlaku:</strong>{' '}
              {item.tanggal_terbit_skt ? formatTanggalIndo(item.tanggal_terbit_skt) : '-'} s.d.{' '}
              {item.tanggal_berakhir_skt ? formatTanggalIndo(item.tanggal_berakhir_skt) : '-'}
            </p>
            <p>
              <strong>Pejabat TTD:</strong> {item.pejabat_nama || '-'} ({effectiveJabatan})
            </p>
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
            Cetak / Unduh PDF
          </button>
        </div>
      </div>
    </div>
  );
}
