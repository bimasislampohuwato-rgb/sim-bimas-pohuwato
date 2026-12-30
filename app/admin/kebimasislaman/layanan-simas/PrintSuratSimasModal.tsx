'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { X, Printer, FileText, ClipboardList } from 'lucide-react';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';
import {
  DEFAULT_KOP_STYLE,
  DEFAULT_PERUNTUKAN_REKOMENDASI,
  buildSimasProfileUrl,
  formatJabatanWithStatus,
  getJenisSuratLabel,
  type KopLineStyle,
  type LayananSuratSimasItem,
  type ProfilKantorSimas,
} from '@/lib/layanan-simas/types';

interface PrintSuratSimasModalProps {
  item: LayananSuratSimasItem | null;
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

function formatAlamatDenganKecamatan(
  alamat: string | null | undefined,
  kecamatan: string | null | undefined
): string {
  const al = String(alamat || '').trim();
  const kec = String(kecamatan || '').trim();
  if (!al) return kec ? `Kec. ${kec}` : '-';
  if (!kec) return al;
  if (al.toLowerCase().includes(kec.toLowerCase())) return al;
  return `${al}, Kec. ${kec}`;
}

export default function PrintSuratSimasModal({
  item,
  initialMode,
  profilKantor,
  profilKantorList,
  kasiBimas,
  currentUser,
  onClose,
}: PrintSuratSimasModalProps) {
  const [mode, setMode] = useState<'surat' | 'laporan'>(initialMode);
  const [selectedUnitKey, setSelectedUnitKey] = useState<string>(profilKantor.unit_key);
  const [pjNama, setPjNama] = useState('');
  const [pjNip, setPjNip] = useState('');
  const [kasiNama, setKasiNama] = useState('');
  const [kasiNip, setKasiNip] = useState('');
  const [kotaTanggal, setKotaTanggal] = useState('');
  const [autoQrUrl, setAutoQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setMode(initialMode);
    setSelectedUnitKey(item.unit_key_penerbit || profilKantor.unit_key);
    setPjNama(item.pj_nama || currentUser.nama || '');
    setPjNip(item.pj_nip || currentUser.nip || '');
    setKasiNama(item.kasi_nama || kasiBimas.nama || '');
    setKasiNip(item.kasi_nip || kasiBimas.nip || '');
    const tglBase = item.tanggal_surat_keluar || new Date().toISOString().slice(0, 10);
    setKotaTanggal(`Pohuwato, ${formatTanggalIndo(tglBase)}`);

    const targetUrl = buildSimasProfileUrl(item.id_masjid_simas, item.jenis_lembaga);
    if (targetUrl) {
      let cancelled = false;
      QRCode.toDataURL(targetUrl, {
        width: 400,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' },
      })
        .then((url) => {
          if (!cancelled) setAutoQrUrl(url);
        })
        .catch(() => {
          if (!cancelled) setAutoQrUrl(null);
        });
      return () => {
        cancelled = true;
      };
    }
    setAutoQrUrl(null);
  }, [item, initialMode, kasiBimas, currentUser]);

  if (!item) return null;

  const activeProfil =
    profilKantorList.find((u) => u.unit_key === selectedUnitKey) || profilKantor;
  const activeQrUrl = autoQrUrl || item.qr_simas_url || null;

  const isRekomendasi = item.jenis_surat === 'REKOMENDASI';
  const lembagaLabel = item.jenis_lembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid';
  const judulSurat = isRekomendasi ? 'SURAT REKOMENDASI' : 'SURAT KETERANGAN';
  const bodyPeruntukan = item.peruntukan_rekomendasi || DEFAULT_PERUNTUKAN_REKOMENDASI;
  const alamatLengkapText = formatAlamatDenganKecamatan(item.alamat, item.kecamatan);

  const kopStyle = activeProfil.kop_style || DEFAULT_KOP_STYLE;
  const letterFontFamily = kopStyle.baris_1.fontFamily || 'Times New Roman';
  const lineCss = (st: KopLineStyle) =>
    `font-family:'${st.fontFamily}', serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;
  const effectivePejabatJabatan = formatJabatanWithStatus(
    item.pejabat_jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato',
    item.status_pejabat
  );

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      window.print();
      return;
    }

    const logoHtml = activeProfil.logo_url
      ? `<img src="${escapeHtml(activeProfil.logo_url)}" alt="Logo" class="kop-logo" />`
      : '';

    const qrHtml = activeQrUrl
      ? `<div class="qr-box"><img src="${escapeHtml(activeQrUrl)}" alt="QR SIMAS" /></div>`
      : `<div class="qr-box"></div>`;

    const contentHtml =
      mode === 'surat'
        ? `
  <div class="judul">
    <h1>${judulSurat}</h1>
    <p>Nomor : ${escapeHtml(item.nomor_surat_keluar || '..................................................')}</p>
  </div>

  <p class="p">Yang bertanda tangan di bawah ini:</p>
  <table class="info indent">
    <tr><td class="lbl">Nama</td><td class="sep">:</td><td>${escapeHtml(item.pejabat_nama || '-')}</td></tr>
    <tr><td class="lbl">NIP</td><td class="sep">:</td><td>${escapeHtml(item.pejabat_nip || '-')}</td></tr>
    <tr><td class="lbl">Jabatan</td><td class="sep">:</td><td>${escapeHtml(effectivePejabatJabatan)}</td></tr>
  </table>

  <p class="p">${isRekomendasi ? 'Dengan ini memberikan rekomendasi kepada:' : 'Dengan ini menerangkan bahwa:'}</p>
  <table class="info indent">
    <tr><td class="lbl">Nama ${lembagaLabel}</td><td class="sep">:</td><td><strong>${escapeHtml(item.nama_masjid)}</strong></td></tr>
    <tr><td class="lbl">Nomor ID SIMAS</td><td class="sep">:</td><td><strong>${escapeHtml(item.id_masjid_simas || '-')}</strong></td></tr>
    <tr><td class="lbl">Tipologi</td><td class="sep">:</td><td>${escapeHtml(item.tipologi || '-')}</td></tr>
    <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(alamatLengkapText)}</td></tr>
  </table>

  ${
    isRekomendasi
      ? `<p class="p justify">${escapeHtml(bodyPeruntukan)}</p>`
      : `<p class="p justify">Adalah benar telah terdaftar pada Sistem Informasi Masjid (SIMAS) Kementerian Agama Republik Indonesia dengan Nomor Identitas Nasional ${lembagaLabel} : <strong>${escapeHtml(item.id_masjid_simas || '-')}</strong>.</p>`
  }

  <p class="p justify">Demikian ${isRekomendasi ? 'Surat Rekomendasi' : 'Surat Keterangan'} ini dibuat untuk dapat digunakan sebagaimana mestinya.</p>

  <div class="ttd-split">
    ${qrHtml}
    <div class="ttd-right">
      <div>${escapeHtml(kotaTanggal)}</div>
      <div>${escapeHtml(effectivePejabatJabatan)}</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(item.pejabat_nama || '..................................................')}</div>
      <div>NIP. ${escapeHtml(item.pejabat_nip || '..............................')}</div>
    </div>
  </div>`
        : `
  <div class="judul">
    <h1>LAPORAN LAYANAN ${escapeHtml(getJenisSuratLabel(item.jenis_surat).toUpperCase())}</h1>
    <p>Seksi Bimbingan Masyarakat Islam — Kabupaten Pohuwato</p>
  </div>

  <h2 class="section">I. Data Permohonan & Persyaratan</h2>
  <table class="info">
    <tr><td class="lbl">Nama Pemohon / Instansi</td><td class="sep">:</td><td>${escapeHtml(item.nama_pemohon || '-')}</td></tr>
    <tr><td class="lbl">Nomor Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.nomor_surat_permohonan || '-')}</td></tr>
    <tr><td class="lbl">Tanggal Surat Permohonan</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_surat_permohonan ? formatTanggalIndo(item.tanggal_surat_permohonan) : '-')}</td></tr>
    <tr><td class="lbl">Tanggal Berkas Lengkap</td><td class="sep">:</td><td>${escapeHtml(item.tanggal_berkas_lengkap ? formatTanggalIndo(item.tanggal_berkas_lengkap) : '-')}</td></tr>
    ${item.nomor_tiket_ptsp ? `<tr><td class="lbl">No. Tiket PTSP</td><td class="sep">:</td><td>${escapeHtml(item.nomor_tiket_ptsp)}</td></tr>` : ''}
    <tr><td class="lbl">File Surat Permohonan</td><td class="sep">:</td><td>${item.file_surat_permohonan_url ? `Tersedia (${escapeHtml(item.file_surat_permohonan_name || 'Terunggah')})` : 'Belum diunggah'}</td></tr>
  </table>

  <h2 class="section">II. Identitas ${lembagaLabel} (SIMAS)</h2>
  <table class="info">
    <tr><td class="lbl">Jenis Layanan</td><td class="sep">:</td><td><strong>${escapeHtml(getJenisSuratLabel(item.jenis_surat))}</strong></td></tr>
    <tr><td class="lbl">Nama ${lembagaLabel}</td><td class="sep">:</td><td>${escapeHtml(item.nama_masjid)}</td></tr>
    <tr><td class="lbl">Nomor ID SIMAS</td><td class="sep">:</td><td>${escapeHtml(item.id_masjid_simas || '-')}</td></tr>
    <tr><td class="lbl">Tipologi</td><td class="sep">:</td><td>${escapeHtml(item.tipologi || '-')}</td></tr>
    <tr><td class="lbl">Kecamatan</td><td class="sep">:</td><td>${escapeHtml(item.kecamatan || '-')}</td></tr>
    <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(item.alamat || '-')}</td></tr>
  </table>

  <h2 class="section">III. Data Surat Keluar & Status Dokumen</h2>
  <table class="info">
    <tr><td class="lbl">Nomor Surat Keluar</td><td class="sep">:</td><td>${escapeHtml(item.nomor_surat_keluar || '-')}</td></tr>
    <tr><td class="lbl">Tanggal Surat Keluar</td><td class="sep">:</td><td>${escapeHtml(formatTanggalIndo(item.tanggal_surat_keluar))}</td></tr>
    <tr><td class="lbl">Pejabat Penandatangan</td><td class="sep">:</td><td>${escapeHtml(item.pejabat_nama || '-')} ${item.pejabat_nip ? `(NIP. ${escapeHtml(item.pejabat_nip)})` : ''}</td></tr>
    <tr><td class="lbl">Jabatan Pejabat</td><td class="sep">:</td><td>${escapeHtml(item.pejabat_jabatan || '-')}</td></tr>
    <tr><td class="lbl">File Draft dari SIMAS</td><td class="sep">:</td><td>${item.file_simas_url ? `Tersedia (${escapeHtml(item.file_simas_name || 'Terunggah')})` : 'Belum diunggah'}</td></tr>
    <tr><td class="lbl">File Final (TTD & Cap)</td><td class="sep">:</td><td>${item.file_final_url ? `Tersedia (${escapeHtml(item.file_final_name || 'Terunggah')})` : 'Belum diunggah'}</td></tr>
    <tr><td class="lbl">Status Layanan</td><td class="sep">:</td><td><strong>${escapeHtml(item.status)}</strong></td></tr>
    ${item.catatan ? `<tr><td class="lbl">Catatan</td><td class="sep">:</td><td>${escapeHtml(item.catatan)}</td></tr>` : ''}
  </table>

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
  <title>${escapeHtml(judulSurat)} - ${escapeHtml(item.nama_masjid)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: '${escapeHtml(letterFontFamily)}', serif; font-size: 11.5pt; line-height: 1.5; color: #111827; margin: 0; }
    .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #111827; padding-bottom: 10px; margin-bottom: 20px; }
    .kop-logo { width: 68px; height: 68px; object-fit: contain; flex-shrink: 0; }
    .kop-text { flex: 1; text-align: center; }
    .kop-text .b1 { font-size: 12pt; font-weight: bold; }
    .kop-text .b2 { font-size: 13pt; font-weight: bold; }
    .kop-text .b3 { font-size: 11.5pt; font-weight: bold; }
    .kop-text .b4 { font-size: 9.5pt; color: #374151; margin-top: 2px; }
    .judul { text-align: center; margin: 10px 0 22px 0; }
    .judul h1 { font-size: 13.5pt; font-weight: bold; text-decoration: underline; margin: 0; }
    .judul p { font-size: 11pt; margin: 4px 0 0 0; }
    .p { margin: 12px 0; }
    .justify { text-align: justify; }
    h2.section { font-size: 11pt; font-weight: bold; margin: 14px 0 6px 0; text-transform: uppercase; border-left: 3px solid #065f46; padding-left: 8px; }
    table.info { width: 100%; border-collapse: collapse; margin: 6px 0 12px 0; }
    table.info.indent { margin-left: 16px; width: calc(100% - 16px); }
    table.info td { padding: 3px 6px; vertical-align: top; }
    table.info td.lbl { width: 32%; }
    table.info td.sep { width: 3%; }
    .ttd-split { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 34px; page-break-inside: avoid; }
    .qr-box { width: 3.3cm; height: 3.3cm; flex-shrink: 0; padding-top: 4px; }
    .qr-box img { width: 3.3cm; height: 3.3cm; object-fit: contain; display: block; }
    .ttd-right { width: 54%; line-height: 1.4; }
    .ttd-wrap { display: flex; justify-content: space-between; margin-top: 34px; page-break-inside: avoid; }
    .ttd-box { width: 45%; line-height: 1.4; }
    .ttd-space { height: 68px; }
    .ttd-name { font-weight: bold; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="kop">
    ${logoHtml}
    <div class="kop-text">
      <div style="${lineCss(kopStyle.baris_1)}">${escapeHtml(activeProfil.kop_baris_1)}</div>
      <div style="${lineCss(kopStyle.baris_2)}">${escapeHtml(activeProfil.kop_baris_2)}</div>
      <div style="${lineCss(kopStyle.baris_3)}">${escapeHtml(activeProfil.kop_baris_3)}</div>
      <div style="${lineCss(kopStyle.baris_4)}">${escapeHtml(activeProfil.kop_baris_4)}</div>
    </div>
  </div>
  ${contentHtml}
  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 400); };
  </script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {mode === 'surat' ? `Cetak Draft ${judulSurat}` : 'Cetak Laporan Layanan'}
            </h2>
            <p className="text-xs text-emerald-100/90">
              {item.nama_masjid} — {item.id_masjid_simas || 'No ID SIMAS'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode & Action Bar */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('surat')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'surat'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-4 h-4" /> Draft Surat Resmi
            </button>
            <button
              type="button"
              onClick={() => setMode('laporan')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'laporan'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="w-4 h-4" /> Laporan Layanan
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profilKantorList.length > 1 && (
              <select
                value={selectedUnitKey}
                onChange={(e) => setSelectedUnitKey(e.target.value)}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 max-w-[230px]"
                title="Pilih KOP Kantor / KUA"
              >
                {profilKantorList.map((u) => (
                  <option key={u.unit_key} value={u.unit_key}>
                    KOP: {u.nama_kantor}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={kotaTanggal}
              onChange={(e) => setKotaTanggal(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs w-44"
            />
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow transition"
            >
              <Printer className="w-4 h-4" /> Cetak / Unduh PDF
            </button>
          </div>
        </div>

        {/* Signer edit row for Laporan */}
        {mode === 'laporan' && (
          <div className="px-5 py-3 bg-emerald-50/50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={kasiNama}
                onChange={(e) => setKasiNama(e.target.value)}
                placeholder="Nama Kasi Bimas Islam"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={kasiNip}
                onChange={(e) => setKasiNip(e.target.value)}
                placeholder="NIP Kasi Bimas Islam"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={pjNama}
                onChange={(e) => setPjNama(e.target.value)}
                placeholder="Nama Penanggung Jawab"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={pjNip}
                onChange={(e) => setPjNip(e.target.value)}
                placeholder="NIP Penanggung Jawab"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        )}

        {/* Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-200/70 p-4 sm:p-6">
          <div
            className="bg-white max-w-[210mm] mx-auto shadow-lg rounded-md p-6 sm:p-10 text-slate-900 text-sm space-y-4"
            style={{ fontFamily: `'${letterFontFamily}', serif` }}
          >
            {/* Kop */}
            <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-3">
              {activeProfil.logo_url && (
                <img
                  src={activeProfil.logo_url}
                  alt="Logo"
                  className="w-16 h-16 object-contain shrink-0"
                />
              )}
              <div className="flex-1 text-center leading-tight space-y-0.5">
                <p
                  style={{
                    fontFamily: kopStyle.baris_1.fontFamily,
                    fontSize: `${kopStyle.baris_1.fontSize}pt`,
                    color: kopStyle.baris_1.color,
                    fontWeight: kopStyle.baris_1.bold ? 700 : 400,
                  }}
                >
                  {activeProfil.kop_baris_1}
                </p>
                <p
                  style={{
                    fontFamily: kopStyle.baris_2.fontFamily,
                    fontSize: `${kopStyle.baris_2.fontSize}pt`,
                    color: kopStyle.baris_2.color,
                    fontWeight: kopStyle.baris_2.bold ? 700 : 400,
                  }}
                >
                  {activeProfil.kop_baris_2}
                </p>
                <p
                  style={{
                    fontFamily: kopStyle.baris_3.fontFamily,
                    fontSize: `${kopStyle.baris_3.fontSize}pt`,
                    color: kopStyle.baris_3.color,
                    fontWeight: kopStyle.baris_3.bold ? 700 : 400,
                  }}
                >
                  {activeProfil.kop_baris_3}
                </p>
                <p
                  style={{
                    fontFamily: kopStyle.baris_4.fontFamily,
                    fontSize: `${kopStyle.baris_4.fontSize}pt`,
                    color: kopStyle.baris_4.color,
                    fontWeight: kopStyle.baris_4.bold ? 700 : 400,
                  }}
                >
                  {activeProfil.kop_baris_4}
                </p>
              </div>
            </div>

            {mode === 'surat' ? (
              <>
                <div className="text-center py-2">
                  <h3 className="text-base font-bold underline">{judulSurat}</h3>
                  <p className="text-xs mt-1">
                    Nomor : {item.nomor_surat_keluar || '............................................'}
                  </p>
                </div>

                <p className="text-xs">Yang bertanda tangan di bawah ini:</p>
                <table className="w-full text-xs ml-4">
                  <tbody>
                    <tr>
                      <td className="py-0.5 w-36">Nama</td>
                      <td className="w-4">:</td>
                      <td>{item.pejabat_nama || '-'}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5">NIP</td>
                      <td>:</td>
                      <td>{item.pejabat_nip || '-'}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5">Jabatan</td>
                      <td>:</td>
                      <td>{effectivePejabatJabatan}</td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-xs pt-2">
                  {isRekomendasi
                    ? 'Dengan ini memberikan rekomendasi kepada:'
                    : 'Dengan ini menerangkan bahwa:'}
                </p>
                <table className="w-full text-xs ml-4">
                  <tbody>
                    <tr>
                      <td className="py-0.5 w-36">Nama {lembagaLabel}</td>
                      <td className="w-4">:</td>
                      <td className="font-bold">{item.nama_masjid}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5">Nomor ID SIMAS</td>
                      <td>:</td>
                      <td className="font-bold">{item.id_masjid_simas || '-'}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5">Tipologi</td>
                      <td>:</td>
                      <td>{item.tipologi || '-'}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5">Alamat</td>
                      <td>:</td>
                      <td>{alamatLengkapText}</td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-xs text-justify leading-relaxed pt-2">
                  {isRekomendasi ? (
                    bodyPeruntukan
                  ) : (
                    <>
                      Adalah benar telah terdaftar pada Sistem Informasi Masjid (SIMAS) Kementerian
                      Agama Republik Indonesia dengan Nomor Identitas Nasional {lembagaLabel} :{' '}
                      <strong>{item.id_masjid_simas || '-'}</strong>.
                    </>
                  )}
                </p>

                <p className="text-xs text-justify leading-relaxed">
                  Demikian {isRekomendasi ? 'Surat Rekomendasi' : 'Surat Keterangan'} ini dibuat
                  untuk dapat digunakan sebagaimana mestinya.
                </p>

                <div className="flex justify-between items-start pt-8 text-xs">
                  <div className="shrink-0 pt-1">
                    {activeQrUrl && (
                      <img
                        src={activeQrUrl}
                        alt="QR Code SIMAS"
                        style={{ width: '3.3cm', height: '3.3cm' }}
                        className="object-contain block"
                      />
                    )}
                  </div>
                  <div className="w-1/2">
                    <p>{kotaTanggal}</p>
                    <p>{effectivePejabatJabatan}</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {item.pejabat_nama || '............................................'}
                    </p>
                    <p>NIP. {item.pejabat_nip || '..............................'}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-center py-2">
                  <h3 className="text-sm font-bold uppercase underline">
                    Laporan Layanan {getJenisSuratLabel(item.jenis_surat)}
                  </h3>
                </div>
                <table className="w-full text-xs">
                  <tbody>
                    <tr><td className="py-1 font-bold w-48">Jenis Surat</td><td className="w-4">:</td><td>{getJenisSuratLabel(item.jenis_surat)}</td></tr>
                    <tr><td className="py-1 font-bold">Nama {lembagaLabel}</td><td>:</td><td>{item.nama_masjid}</td></tr>
                    <tr><td className="py-1 font-bold">Nomor ID SIMAS</td><td>:</td><td>{item.id_masjid_simas || '-'}</td></tr>
                    <tr><td className="py-1 font-bold">Tipologi / Kecamatan</td><td>:</td><td>{item.tipologi || '-'} / {item.kecamatan || '-'}</td></tr>
                    <tr><td className="py-1 font-bold">Alamat</td><td>:</td><td>{item.alamat || '-'}</td></tr>
                    <tr><td className="py-1 font-bold">Nomor Surat Keluar</td><td>:</td><td>{item.nomor_surat_keluar || '-'}</td></tr>
                    <tr><td className="py-1 font-bold">Tanggal Surat Keluar</td><td>:</td><td>{formatTanggalIndo(item.tanggal_surat_keluar)}</td></tr>
                    <tr><td className="py-1 font-bold">Pejabat TTD</td><td>:</td><td>{item.pejabat_nama || '-'} ({item.pejabat_jabatan || '-'})</td></tr>
                    <tr><td className="py-1 font-bold">File Draft SIMAS</td><td>:</td><td>{item.file_simas_url ? item.file_simas_name || 'Tersedia' : 'Belum diunggah'}</td></tr>
                    <tr><td className="py-1 font-bold">File Final (TTD & Cap)</td><td>:</td><td>{item.file_final_url ? item.file_final_name || 'Tersedia' : 'Belum diunggah'}</td></tr>
                    <tr><td className="py-1 font-bold">Status</td><td>:</td><td className="font-bold">{item.status}</td></tr>
                  </tbody>
                </table>

                <div className="grid grid-cols-2 gap-6 pt-8 text-xs">
                  <div>
                    <p>Mengetahui,</p>
                    <p>{kasiBimas.jabatan || 'Kepala Seksi Bimas Islam'}</p>
                    <div className="h-16" />
                    <p className="font-bold underline">{kasiNama || '................................'}</p>
                    <p>NIP. {kasiNip || '........................'}</p>
                  </div>
                  <div>
                    <p>{kotaTanggal}</p>
                    <p>Penanggung Jawab,</p>
                    <div className="h-16" />
                    <p className="font-bold underline">{pjNama || '................................'}</p>
                    <p>NIP. {pjNip || '........................'}</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
