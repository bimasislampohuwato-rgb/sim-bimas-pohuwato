'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Link from 'next/link';
import { Download, X, Printer, ExternalLink, CheckCircle2, Upload, Loader2 } from 'lucide-react';
import { useSystemSettings } from '@/components/providers/SystemSettingsProvider';
import { buildKiblatVerifyUrl, formatTanggalIndoSafe } from '@/lib/kiblat/math';
import {
  DEFAULT_KOP_STYLE,
  formatJabatanWithStatus,
  type KopLineStyle,
  type KopStyleConfig,
  type StatusPejabatTtd,
} from '@/lib/layanan-simas/types';
import {
  approveKiblatTteInternal,
  getKemenagKopAndPejabat,
  saveKiblatFinalPdf,
  type KiblatPejabatOption,
} from '@/app/admin/kebimasislaman/_actions/kiblat-tte';
import {
  CERTIFICATE_TEMPLATES,
  renderCertificateToPdfBlob,
  type CertificateTemplateId,
  type SertifikatKiblatPayload,
} from '@/lib/kiblat/certificate-pdf';
import type { PejabatUtamaItem } from '@/app/admin/kebimasislaman/_actions/kebimasislaman';

function sanitizeFilePart(input: string): string {
  return (input || 'Sertifikat')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function pickJabatanKepala(list?: PejabatUtamaItem[]) {
  if (!list || list.length === 0) {
    return 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato';
  }
  const sorted = [...list].sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
  const kakankemenag =
    sorted.find((p) => (p.jabatan || '').toLowerCase().includes('kepala')) || sorted[0];
  return (
    kakankemenag?.jabatan ||
    'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
  );
}

function RealQrPreview({ payloadText, sizePx = 80 }: { payloadText: string; sizePx?: number }) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payloadText, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#064e3b', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [payloadText]);

  return (
    <div className="inline-flex flex-col items-center bg-white p-1.5 rounded-lg border border-emerald-900/25 shadow-2xs shrink-0">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt="QR Code Verifikasi Sertifikat"
          width={sizePx}
          height={sizePx}
          style={{ width: sizePx, height: sizePx }}
          className="block rounded-xs"
        />
      ) : (
        <div
          style={{ width: sizePx, height: sizePx }}
          className="bg-emerald-50 flex items-center justify-center text-[9px] text-emerald-700 font-semibold"
        >
          QR...
        </div>
      )}
      <span className="text-[8px] font-mono font-bold text-emerald-900 mt-1 tracking-tight">
        SCAN VERIFIKASI
      </span>
    </div>
  );
}

function LogoBadge({ logoUrl, className = 'w-14 h-14' }: { logoUrl?: string; className?: string }) {
  if (logoUrl) {
    return (
      <div className={`${className} rounded-full bg-white border border-amber-500/40 shadow-xs flex items-center justify-center overflow-hidden p-1 shrink-0`}>
        <img src={logoUrl} alt="Logo Kemenag" className="w-full h-full object-contain" />
      </div>
    );
  }
  return (
    <div className={`${className} rounded-full bg-emerald-800 border-2 border-amber-500 text-amber-200 flex items-center justify-center font-bold text-[10px] shrink-0`}>
      KEMENAG
    </div>
  );
}

interface SertifikatKiblatModalProps {
  open: boolean;
  onClose: () => void;
  data: SertifikatKiblatPayload | null;
  pejabatUtama?: PejabatUtamaItem[];
  isReadOnlyKua?: boolean;
  onStatusUpdated?: () => Promise<void> | void;
  onNotify?: (type: 'success' | 'error', title: string, message: string) => void;
}

export default function SertifikatKiblatModal({
  open,
  onClose,
  data,
  pejabatUtama,
  isReadOnlyKua = false,
  onStatusUpdated,
  onNotify,
}: SertifikatKiblatModalProps) {
  const { settings } = useSystemSettings();
  const [template, setTemplate] = useState<CertificateTemplateId>('klasik');
  const [downloading, setDownloading] = useState(false);

  // Pilihan TTD: TTE vs Manual + Pejabat + Plt./Plh. + KOP Kantor Kemenag
  const [modeTtd, setModeTtd] = useState<'TTE' | 'MANUAL'>('TTE');
  const [statusPejabat, setStatusPejabat] = useState<StatusPejabatTtd>('Definitif');
  const [selectedPejabatIdx, setSelectedPejabatIdx] = useState<number>(0);
  const [kopKemenag, setKopKemenag] = useState<{
    kop_baris_1: string;
    kop_baris_2: string;
    kop_baris_3: string;
    kop_baris_4: string;
    logo_url: string;
    style: KopStyleConfig;
  }>({
    kop_baris_1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
    kop_baris_2: 'KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO',
    kop_baris_3: 'SEKSI BIMBINGAN MASYARAKAT ISLAM',
    kop_baris_4: 'Jl. Kompleks Perkantoran Blok C, Marisa, Kab. Pohuwato',
    logo_url: '',
    style: DEFAULT_KOP_STYLE,
  });
  const [serverPejabatList, setServerPejabatList] = useState<KiblatPejabatOption[]>([]);
  const [approvingTte, setApprovingTte] = useState(false);
  const [tteApprovedInfo, setTteApprovedInfo] = useState<string | null>(null);
  const [uploadingFinalPdf, setUploadingFinalPdf] = useState(false);
  const [finalPdfUrl, setFinalPdfUrl] = useState<string | null>(null);
  const [finalPdfName, setFinalPdfName] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !data) return;
    let active = true;

    // Muat status TTE & PDF final tersimpan dari database (agar tidak reset saat refresh)
    if (data.tteStatus === 'DISETUJUI_INTERNAL' || data.tteApprovedAt) {
      const tgl = data.tteApprovedAt
        ? new Date(data.tteApprovedAt).toLocaleString('id-ID')
        : '';
      setTteApprovedInfo(
        `Disetujui oleh ${data.ttePejabatNama || data.ttePejabatJabatan || 'Pejabat'}${tgl ? ` (${tgl})` : ''}`
      );
    } else {
      setTteApprovedInfo(null);
    }
    setFinalPdfUrl(data.fileFinalUrl || null);
    setFinalPdfName(data.fileFinalName || null);

    getKemenagKopAndPejabat()
      .then((res) => {
        if (!active) return;
        setKopKemenag({
          kop_baris_1: res.data.kop_baris_1,
          kop_baris_2: res.data.kop_baris_2,
          kop_baris_3: res.data.kop_baris_3,
          kop_baris_4: res.data.kop_baris_4,
          logo_url: res.data.logo_url,
          style: res.data.style,
        });
        setServerPejabatList(res.data.pejabatList || []);
      })
      .catch(() => {
        // fallback ke default
      });
    return () => {
      active = false;
    };
  }, [open, data]);

  if (!open || !data) return null;

  const logoUrl = kopKemenag.logo_url || settings.logoUrl || data.logoUrl || '';
  const mergedPejabat: KiblatPejabatOption[] =
    serverPejabatList.length > 0
      ? serverPejabatList
      : (pejabatUtama || []).map((p) => ({
          id: p.id,
          nama: (p as PejabatUtamaItem & { nama_pegawai?: string }).nama_pegawai || p.nama || '',
          nip: (p as PejabatUtamaItem & { nip_pegawai?: string }).nip_pegawai || '',
          jabatan: p.jabatan || '',
          urutan: p.urutan ?? 99,
        }));
  const sortedPejabat = [...mergedPejabat].sort((a, b) => a.urutan - b.urutan);
  const pickedPejabat = sortedPejabat[selectedPejabatIdx] || sortedPejabat[0] || null;
  const rawJabatanKepala = pickedPejabat?.jabatan || pickJabatanKepala(pejabatUtama);
  const jabatanKepala = formatJabatanWithStatus(rawJabatanKepala, statusPejabat);
  const namaPejabatTtd = pickedPejabat?.nama || '';
  const nipPejabatTtd = pickedPejabat?.nip || '';

  const handleApproveTteInternal = async () => {
    if (!data.nomorRegister) {
      onNotify?.('error', 'Nomor Register Kosong', 'Isi Nomor Register terlebih dahulu.');
      return;
    }
    setApprovingTte(true);
    const res = await approveKiblatTteInternal({
      nomorRegister: data.nomorRegister,
      pejabatNama: namaPejabatTtd || jabatanKepala,
      pejabatNip: nipPejabatTtd,
      pejabatJabatan: jabatanKepala,
    });
    setApprovingTte(false);
    if (!res.success) {
      onNotify?.('error', 'Gagal Persetujuan TTE', res.error || 'Terjadi kesalahan.');
      return;
    }
    setTteApprovedInfo(
      `Disetujui oleh ${namaPejabatTtd || jabatanKepala} (${new Date().toLocaleString('id-ID')})`
    );
    await onStatusUpdated?.();
    onNotify?.(
      'success',
      'TTE Internal Disetujui',
      `Sertifikat ${data.nomorRegister} resmi disetujui untuk diterbitkan dan kini dapat diunduh Admin KUA.`
    );
  };

  const handleUploadFinalBsrePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !data.nomorRegister) return;
    setUploadingFinalPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const upRes = await fetch('/api/kebimasislaman/kiblat/upload-final', {
        method: 'POST',
        body: fd,
      });
      const upJson = await upRes.json();
      if (!upRes.ok || !upJson.success) {
        throw new Error(upJson.error || 'Gagal mengunggah PDF final.');
      }
      const saveRes = await saveKiblatFinalPdf({
        nomorRegister: data.nomorRegister,
        fileUrl: upJson.url,
        fileName: upJson.name || file.name,
      });
      if (!saveRes.success) {
        throw new Error(saveRes.error || 'Gagal menyimpan referensi PDF final.');
      }
      setFinalPdfUrl(upJson.url);
      setFinalPdfName(upJson.name || file.name);
      await onStatusUpdated?.();
      onNotify?.(
        'success',
        'PDF Final TTE BSrE Tersimpan',
        `Sertifikat "${file.name}" berhasil diunggah dan status berubah menjadi TERBIT.`
      );
    } catch (err: any) {
      onNotify?.('error', 'Gagal Upload PDF Final', err?.message || 'Terjadi kesalahan.');
    } finally {
      setUploadingFinalPdf(false);
      e.target.value = '';
    }
  };
  const jenisLabel = data.jenisLembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid';
  const qrSeed = buildKiblatVerifyUrl(data.kodeVerifikasi || data.nomorRegister || '');
  const issuedDate = formatTanggalIndoSafe(data.tanggalTerbit || data.tanggalPengukuran);

  const handlePrintWithKopKemenag = async () => {
    const win = window.open('', '_blank', 'width=1120,height=780');
    if (!win) {
      window.print();
      return;
    }
    const qrDataUrl = await QRCode.toDataURL(qrSeed, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#064e3b', light: '#ffffff' },
    }).catch(() => '');

    const lineCss = (st: KopLineStyle) =>
      `font-family:'${st.fontFamily}',serif;font-size:${st.fontSize}pt;color:${st.color};font-weight:${st.bold ? 700 : 400};line-height:1.25;`;
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const ttdBlock =
      modeTtd === 'TTE'
        ? `<div class="tte-box">
             ${qrDataUrl ? `<img src="${qrDataUrl}" alt="TTE QR" />` : ''}
             <div class="tte-note">Ditandatangani secara elektronik oleh:<br/><strong>${esc(namaPejabatTtd || jabatanKepala)}</strong>${nipPejabatTtd ? `<br/>NIP. ${esc(nipPejabatTtd)}` : ''}</div>
           </div>`
        : `<div style="height:56px;"></div>
           <div style="font-weight:700;text-decoration:underline;">${esc(namaPejabatTtd || '............................................')}</div>
           <div>NIP. ${esc(nipPejabatTtd || '..............................')}</div>`;

    const alamatText = (() => {
      const al = String(data.alamatLengkap || '-').trim();
      const kec = String(data.kecamatan || '').trim();
      if (!kec || al.toLowerCase().includes(kec.toLowerCase())) return al;
      return `${al} • Kec. ${kec}`;
    })();

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Sertifikat Arah Kiblat - ${esc(data.namaLembaga || '')}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: '${esc(kopKemenag.style.baris_1.fontFamily)}', serif; margin: 0; color: #111827; background: #fff; }
    .frame { border: 6px double #065f46; padding: 24px 36px; height: 188mm; display: flex; flex-direction: column; justify-content: space-between; }
    .kop { display: flex; align-items: center; gap: 18px; border-bottom: 3px double #064e3b; padding-bottom: 12px; }
    .kop img { width: 70px; height: 70px; object-fit: contain; }
    .kop-text { flex: 1; text-align: center; }
    .title { text-align: center; margin: 18px 0 12px; }
    .title h1 { margin: 0; font-size: 23pt; color: #064e3b; letter-spacing: 1.5px; text-transform: uppercase; }
    .title p { margin: 5px 0 0; font-size: 11pt; color: #374151; }
    .target { text-align: center; margin: 10px 0 16px; }
    .target h2 { margin: 4px 0; font-size: 21pt; color: #111827; letter-spacing: 0.5px; }
    .target p { margin: 0; font-size: 11pt; color: #374151; }
    .grid { display: grid; grid-template-columns: 1.2fr 0.8fr; column-gap: 28px; background: #ecfdf5; border: 1.5px solid #a7f3d0; border-radius: 12px; padding: 14px 22px; font-size: 10.5pt; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 1px dashed #a7f3d0; padding: 5px 0; }
    .row:last-child { border-bottom: none; }
    .row strong { white-space: nowrap; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; padding-top: 16px; font-size: 10.5pt; }
    .qr-verify { display: flex; align-items: center; gap: 12px; }
    .qr-verify img { width: 84px; height: 84px; border: 1px solid #cbd5e1; padding: 3px; }
    .signer { width: 42%; text-align: left; }
    .tte-box { display: flex; align-items: center; gap: 10px; border: 1.5px solid #065f46; border-radius: 8px; padding: 8px 10px; margin-top: 8px; background: #f0fdf4; }
    .tte-box img { width: 58px; height: 58px; flex-shrink: 0; }
    .tte-note { font-size: 8.8pt; line-height: 1.35; }
  </style>
</head>
<body>
  <div class="frame">
    <div>
      <div class="kop">
        ${logoUrl ? `<img src="${esc(logoUrl)}" alt="Logo" />` : ''}
        <div class="kop-text">
          <div style="${lineCss(kopKemenag.style.baris_1)}">${esc(kopKemenag.kop_baris_1)}</div>
          <div style="${lineCss(kopKemenag.style.baris_2)}">${esc(kopKemenag.kop_baris_2)}</div>
          <div style="${lineCss(kopKemenag.style.baris_3)}">${esc(kopKemenag.kop_baris_3)}</div>
          <div style="${lineCss(kopKemenag.style.baris_4)}">${esc(kopKemenag.kop_baris_4)}</div>
        </div>
      </div>

      <div class="title">
        <h1>Sertifikat Arah Kiblat</h1>
        <p>Nomor Register: <strong>${esc(data.nomorRegister || '-')}</strong></p>
      </div>

      <div class="target">
        <p>Dengan ini menerangkan bahwa telah dilakukan kalibrasi / pengukuran arah kiblat pada ${esc(jenisLabel)}:</p>
        <h2>${esc(data.namaLembaga || '-')}</h2>
        <p>${esc(alamatText)} • ID SIMAS: <strong>${esc(data.idSimas || '-')}</strong></p>
      </div>

      <div class="grid">
        <div>
          <div class="row"><span>Koordinat Lokasi</span><strong>${esc(data.koordinatText || '-')}</strong></div>
          <div class="row"><span>Azimut Bangunan</span><strong>${esc(data.azimutBangunanText || '-')}</strong></div>
          <div class="row"><span>Azimut Kiblat</span><strong>${esc(data.azimutKiblatText || '-')}</strong></div>
        </div>
        <div>
          <div class="row"><span>Penyimpangan</span><strong>${esc(data.penyimpanganText || '-')}</strong></div>
          <div class="row"><span>Status</span><strong>${esc(data.statusPenyimpangan || '-')}</strong></div>
          <div class="row"><span>Elevasi / Tgl. Ukur</span><strong>${esc(data.elevasiText || '-')} / ${esc(data.tanggalPengukuran || '-')}</strong></div>
        </div>
      </div>
    </div>

    <div class="footer">
      <div class="qr-verify">
        ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Verifikasi" />` : ''}
        <div style="font-size:9pt;color:#374151;line-height:1.4;">
          <strong>Verifikasi Sertifikat</strong><br/>
          Kode: <span style="font-family:monospace;font-weight:700;">${esc(data.kodeVerifikasi || '-')}</span>
        </div>
      </div>
      <div class="signer">
        <div>Pohuwato, ${esc(issuedDate)}</div>
        <div><strong>${esc(jabatanKepala)}</strong></div>
        ${ttdBlock}
      </div>
    </div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const pdfBlob = await renderCertificateToPdfBlob(
        { ...data, logoUrl },
        jabatanKepala,
        template
      );
      const url = URL.createObjectURL(pdfBlob);
      const fileName = `Sertifikat_Kiblat_${template}_${sanitizeFilePart(
        data.namaLembaga || 'Lembaga'
      )}_${sanitizeFilePart(data.nomorRegister || 'Reg')}.pdf`;

      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify?.(
        'success',
        'PDF Sertifikat Terunduh',
        `Template "${CERTIFICATE_TEMPLATES.find((t) => t.id === template)?.label}" berhasil diunduh (A4 Landscape).`
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat file PDF sertifikat.';
      onNotify?.('error', 'Gagal Mengunduh PDF', message);
    } finally {
      setDownloading(false);
    }
  };

  const infoRows = (
    <div
      className={`grid grid-cols-1 md:grid-cols-2 gap-3 text-xs rounded-xl p-4 border ${
        template === 'modern'
          ? 'bg-emerald-50/70 border-emerald-200'
          : template === 'seremonial'
            ? 'bg-white/80 border-amber-600/50'
            : 'bg-emerald-50/60 border-emerald-800/30'
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex justify-between gap-2 border-b border-emerald-900/10 pb-1">
          <span className="text-gray-600 font-medium">Koordinat Lokasi</span>
          <span className="font-bold text-gray-900 text-right">{data.koordinatText || '-'}</span>
        </div>
        <div className="flex justify-between gap-2 border-b border-emerald-900/10 pb-1">
          <span className="text-gray-600 font-medium">Azimut Bangunan / Mihrab</span>
          <span className="font-bold text-gray-900">{data.azimutBangunanText || '-'}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 font-medium">Azimut Arah Kiblat</span>
          <span className="font-bold text-emerald-900">{data.azimutKiblatText || '-'}</span>
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between gap-2 border-b border-emerald-900/10 pb-1">
          <span className="text-gray-600 font-medium">Nilai Penyimpangan</span>
          <span className="font-bold text-gray-900">{data.penyimpanganText || '-'}</span>
        </div>
        <div className="flex justify-between gap-2 border-b border-emerald-900/10 pb-1">
          <span className="text-gray-600 font-medium">Status Kalibrasi</span>
          <span className="font-bold text-emerald-800">{data.statusPenyimpangan || '-'}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-gray-600 font-medium">Elevasi &amp; Tgl. Ukur</span>
          <span className="font-bold text-gray-900">
            {data.elevasiText || '-'} • {data.tanggalPengukuran || '-'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6 overflow-y-auto backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[95vh] overflow-y-auto p-4 sm:p-6 space-y-4">
        {/* Toolbar Modal */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Pratinjau Sertifikat Kalibrasi Arah Kiblat (A4 Landscape)
            </h3>
            <p className="text-xs text-gray-500">
              No. Register: <strong>{data.nomorRegister}</strong> • Kode Verifikasi:{' '}
              <strong>{data.kodeVerifikasi}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintWithKopKemenag}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF (KOP Kemenag)
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold transition disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Menyiapkan...' : 'Unduh Template Canvas'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold transition"
            >
              <X className="w-3.5 h-3.5" />
              Tutup
            </button>
          </div>
        </div>

        {/* Pengaturan TTD (Khusus Admin Bimas & Super Admin) */}
        {!isReadOnlyKua && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase text-slate-600">Model TTD:</span>
            <button
              type="button"
              onClick={() => setModeTtd('TTE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                modeTtd === 'TTE'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              TTE (Elektronik)
            </button>
            <button
              type="button"
              onClick={() => setModeTtd('MANUAL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                modeTtd === 'MANUAL'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Manual (Tanda Tangan Basah)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusPejabat}
              onChange={(e) => setStatusPejabat(e.target.value as StatusPejabatTtd)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-900"
            >
              <option value="Definitif">Definitif</option>
              <option value="Plt.">Plt.</option>
              <option value="Plh.">Plh.</option>
            </select>
            {sortedPejabat.length > 0 && (
              <select
                value={selectedPejabatIdx}
                onChange={(e) => setSelectedPejabatIdx(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 max-w-[260px]"
              >
                {sortedPejabat.map((p, idx) => (
                  <option key={p.id} value={idx}>
                    {p.nama || p.jabatan} — {p.jabatan}
                  </option>
                ))}
              </select>
            )}
            <Link
              href="/admin/master"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
            >
              Kelola Pejabat TTE <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
        )}

        {/* Alur Persetujuan TTE Internal & Upload PDF Final Hasil TTE BSrE (Khusus Admin Bimas) */}
        {!isReadOnlyKua && (
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase text-emerald-950">
                Pengesahan &amp; Arsip TTE
              </span>
              {finalPdfUrl ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                  Terbit (PDF TTE BSrE)
                </span>
              ) : tteApprovedInfo ? (
                <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                  Disetujui Internal
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                  Menunggu TTE
                </span>
              )}
            </div>
            {tteApprovedInfo && (
              <p className="text-[11px] text-emerald-800 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {tteApprovedInfo}
              </p>
            )}
            {finalPdfUrl && (
              <a
                href={finalPdfUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
              >
                Lihat PDF Final BSrE: {finalPdfName || 'Sertifikat Final.pdf'}{' '}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={approvingTte}
              onClick={handleApproveTteInternal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition disabled:opacity-60"
            >
              {approvingTte ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {approvingTte ? 'Memproses...' : 'Setujui TTE Internal'}
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition">
              {uploadingFinalPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {uploadingFinalPdf ? 'Mengunggah...' : 'Upload PDF TTE BSrE'}
              <input
                type="file"
                accept="application/pdf"
                disabled={uploadingFinalPdf}
                onChange={handleUploadFinalBsrePdf}
                className="hidden"
              />
            </label>
          </div>
        </div>
        )}

        {/* Pemilih 3 Template (Khusus Admin Bimas & Super Admin) */}
        {!isReadOnlyKua && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mr-1">
            Pilih Template:
          </span>
          {CERTIFICATE_TEMPLATES.map((item) => {
            const active = template === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTemplate(item.id)}
                className={`px-3.5 py-2 rounded-xl border text-left transition ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                    : 'bg-gray-50 hover:bg-gray-100 text-gray-800 border-gray-200'
                }`}
              >
                <div className="text-xs font-bold leading-none">{item.label}</div>
                <div
                  className={`text-[10px] mt-1 ${
                    active ? 'text-emerald-100' : 'text-gray-500'
                  }`}
                >
                  {item.subtitle}
                </div>
              </button>
            );
          })}
        </div>
        )}

        {/* PRATINJAU TEMPLATE 2: MODERN MINIMALIS */}
        {template === 'modern' && (
          <div className="rounded-xl overflow-hidden border border-slate-300 shadow-md flex bg-white text-slate-900">
            <div className="w-4 sm:w-6 bg-emerald-900 shrink-0 relative">
              <div className="absolute right-0 inset-y-0 w-1 bg-amber-500" />
            </div>
            <div className="flex-1 p-5 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-emerald-900 pb-4">
                <div className="flex items-center gap-3">
                  <LogoBadge logoUrl={logoUrl} className="w-12 h-12" />
                  <div className="space-y-0.5 leading-tight">
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_1.fontFamily,
                        fontSize: `${kopKemenag.style.baris_1.fontSize}pt`,
                        color: kopKemenag.style.baris_1.color,
                        fontWeight: kopKemenag.style.baris_1.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_1}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_2.fontFamily,
                        fontSize: `${kopKemenag.style.baris_2.fontSize}pt`,
                        color: kopKemenag.style.baris_2.color,
                        fontWeight: kopKemenag.style.baris_2.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_2}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_3.fontFamily,
                        fontSize: `${kopKemenag.style.baris_3.fontSize}pt`,
                        color: kopKemenag.style.baris_3.color,
                        fontWeight: kopKemenag.style.baris_3.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_3}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_4.fontFamily,
                        fontSize: `${kopKemenag.style.baris_4.fontSize}pt`,
                        color: kopKemenag.style.baris_4.color,
                        fontWeight: kopKemenag.style.baris_4.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_4}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center self-start sm:self-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-bold">
                  ✓ TERVERIFIKASI RESMI
                </span>
              </div>

              <div>
                <p className="text-[10px] font-bold tracking-widest text-amber-600 uppercase">
                  Dokumen Resmi Pengukuran
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight mt-0.5">
                  SERTIFIKAT KALIBRASI ARAH KIBLAT
                </h2>
                <p className="text-xs font-mono font-bold text-slate-500 mt-1">
                  NO. REGISTER: {data.nomorRegister}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Diberikan kepada {jenisLabel}:
                </p>
                <div className="text-lg sm:text-xl font-extrabold text-emerald-900 uppercase mt-0.5">
                  {data.namaLembaga}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {data.alamatLengkap || '-'}
                  {data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}
                  {data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}
                </p>
              </div>

              {infoRows}

              <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 pt-2">
                <div className="text-[11px] text-slate-600 space-y-1">
                  <div>
                    Kode Verifikasi: <strong className="font-mono">{data.kodeVerifikasi}</strong>
                  </div>
                  <div>
                    Diterbitkan di Pohuwato: <strong>{issuedDate}</strong>
                  </div>
                  <div className="text-emerald-700 font-semibold">
                    Dokumen sah &amp; dapat diverifikasi melalui scan QR Code.
                  </div>
                </div>
                <div className="flex items-end gap-4">
                  <div className="text-center">
                    <div className="text-[11px] font-bold text-slate-800">{jabatanKepala}</div>
                    <div className="mt-2 w-44 h-14 rounded-lg border border-dashed border-emerald-400 flex items-center justify-center text-[10px] text-emerald-800 font-semibold">
                      Ruang TTE Resmi
                    </div>
                  </div>
                  <RealQrPreview payloadText={qrSeed} sizePx={76} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRATINJAU TEMPLATE 3: ORNAMEN ISLAMI SEREMONIAL */}
        {template === 'seremonial' && (
          <div className="bg-gradient-to-br from-[#fffef9] via-[#fdf8e7] to-[#ede3c3] border-[6px] border-emerald-900 p-2 sm:p-3 text-gray-900 rounded-lg shadow-inner">
            <div className="border-2 border-amber-600 p-1">
              <div className="border border-emerald-700/60 p-4 sm:p-7 space-y-5 text-center">
                <div className="flex flex-col items-center gap-1.5 leading-tight">
                  <LogoBadge logoUrl={logoUrl} className="w-16 h-16" />
                  <div
                    style={{
                      fontFamily: kopKemenag.style.baris_1.fontFamily,
                      fontSize: `${kopKemenag.style.baris_1.fontSize}pt`,
                      color: kopKemenag.style.baris_1.color,
                      fontWeight: kopKemenag.style.baris_1.bold ? 700 : 400,
                    }}
                  >
                    {kopKemenag.kop_baris_1}
                  </div>
                  <div
                    style={{
                      fontFamily: kopKemenag.style.baris_2.fontFamily,
                      fontSize: `${kopKemenag.style.baris_2.fontSize}pt`,
                      color: kopKemenag.style.baris_2.color,
                      fontWeight: kopKemenag.style.baris_2.bold ? 700 : 400,
                    }}
                  >
                    {kopKemenag.kop_baris_2}
                  </div>
                  <div
                    style={{
                      fontFamily: kopKemenag.style.baris_3.fontFamily,
                      fontSize: `${kopKemenag.style.baris_3.fontSize}pt`,
                      color: kopKemenag.style.baris_3.color,
                      fontWeight: kopKemenag.style.baris_3.bold ? 700 : 400,
                    }}
                  >
                    {kopKemenag.kop_baris_3}
                  </div>
                  <div
                    style={{
                      fontFamily: kopKemenag.style.baris_4.fontFamily,
                      fontSize: `${kopKemenag.style.baris_4.fontSize}pt`,
                      color: kopKemenag.style.baris_4.color,
                      fontWeight: kopKemenag.style.baris_4.bold ? 700 : 400,
                    }}
                  >
                    {kopKemenag.kop_baris_4}
                  </div>
                </div>

                <div className="inline-block px-6 sm:px-10 py-2.5 rounded-full bg-emerald-900 border-2 border-amber-500 shadow-md">
                  <h2 className="text-base sm:text-xl font-serif font-bold tracking-wider uppercase text-amber-100">
                    Sertifikat Kalibrasi Arah Kiblat
                  </h2>
                </div>

                <div className="text-xs font-mono font-bold text-amber-800">
                  Nomor Register: {data.nomorRegister}
                </div>

                <div className="space-y-1 py-1">
                  <p className="text-xs font-serif italic text-gray-600">
                    Dengan ini menerangkan bahwa telah dilaksanakan kalibrasi arah kiblat pada {jenisLabel}:
                  </p>
                  <div className="text-xl sm:text-2xl font-serif font-extrabold text-emerald-950 uppercase">
                    {data.namaLembaga}
                  </div>
                  <p className="text-xs text-gray-700 max-w-2xl mx-auto">
                    {data.alamatLengkap || '-'}
                    {data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}
                    {data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}
                  </p>
                </div>

                <div className="text-left">{infoRows}</div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pt-2">
                  <div className="flex items-center gap-3 text-left">
                    <RealQrPreview payloadText={qrSeed} sizePx={78} />
                    <div className="text-[11px] text-gray-700 space-y-1">
                      <div>Kode: <strong className="font-mono">{data.kodeVerifikasi}</strong></div>
                      <div>Terbit: <strong>{issuedDate}</strong></div>
                      <div className="text-amber-800 font-bold">Terverifikasi Digital</div>
                    </div>
                  </div>
                  <div className="w-20 h-20 rounded-full bg-amber-500/15 border-2 border-amber-700 flex flex-col items-center justify-center text-amber-900 font-serif font-bold text-[9px] leading-tight shrink-0">
                    <span>VERIFIKASI</span>
                    <span className="text-xs">RESMI</span>
                  </div>
                  <div className="text-center min-w-[220px]">
                    <div className="text-xs font-bold text-gray-800">{jabatanKepala}</div>
                    <div className="mt-2 mx-auto w-48 h-14 rounded-lg border border-dashed border-amber-700/70 bg-white/60 flex items-center justify-center text-[10px] font-semibold text-amber-900">
                      Ruang TTE Resmi
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRATINJAU TEMPLATE 1: KLASIK HIJAU-EMAS (DEFAULT) */}
        {template === 'klasik' && (
          <div className="bg-[#fcfaf2] border-[5px] border-emerald-900 p-2 text-gray-900">
            <div className="border-2 border-amber-600 p-1">
              <div className="border border-emerald-700/60 p-4 sm:p-7 space-y-5">
                <div className="flex flex-col sm:flex-row items-center gap-4 border-b-2 border-emerald-900 pb-4">
                  <LogoBadge logoUrl={logoUrl} className="w-16 h-16" />
                  <div className="flex-1 text-center sm:pr-16 space-y-0.5 leading-tight">
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_1.fontFamily,
                        fontSize: `${kopKemenag.style.baris_1.fontSize}pt`,
                        color: kopKemenag.style.baris_1.color,
                        fontWeight: kopKemenag.style.baris_1.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_1}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_2.fontFamily,
                        fontSize: `${kopKemenag.style.baris_2.fontSize}pt`,
                        color: kopKemenag.style.baris_2.color,
                        fontWeight: kopKemenag.style.baris_2.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_2}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_3.fontFamily,
                        fontSize: `${kopKemenag.style.baris_3.fontSize}pt`,
                        color: kopKemenag.style.baris_3.color,
                        fontWeight: kopKemenag.style.baris_3.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_3}
                    </div>
                    <div
                      style={{
                        fontFamily: kopKemenag.style.baris_4.fontFamily,
                        fontSize: `${kopKemenag.style.baris_4.fontSize}pt`,
                        color: kopKemenag.style.baris_4.color,
                        fontWeight: kopKemenag.style.baris_4.bold ? 700 : 400,
                      }}
                    >
                      {kopKemenag.kop_baris_4}
                    </div>
                  </div>
                </div>

                <div className="text-center space-y-1">
                  <h2 className="text-xl sm:text-2xl font-serif font-extrabold tracking-wider uppercase text-emerald-950">
                    Sertifikat Kalibrasi Arah Kiblat
                  </h2>
                  <div className="text-xs sm:text-sm font-mono font-bold text-amber-800">
                    Nomor Register: {data.nomorRegister}
                  </div>
                </div>

                <div className="text-center space-y-1 py-1">
                  <p className="text-xs font-serif italic text-gray-600">
                    Diberikan kepada {jenisLabel}:
                  </p>
                  <div className="text-lg sm:text-2xl font-serif font-extrabold text-gray-900 uppercase">
                    {data.namaLembaga}
                  </div>
                  <p className="text-xs text-gray-700 max-w-2xl mx-auto">
                    {data.alamatLengkap || '-'}
                    {data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}
                    {data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}
                  </p>
                </div>

                {infoRows}

                <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 pt-2">
                  <div className="flex items-start gap-3.5">
                    <RealQrPreview payloadText={qrSeed} sizePx={82} />
                    <div className="text-[11px] text-gray-600 space-y-1">
                      <div>
                        Kode Verifikasi Dokumen:{' '}
                        <span className="font-mono font-bold text-gray-900">
                          {data.kodeVerifikasi}
                        </span>
                      </div>
                      <div>
                        Diterbitkan di Pohuwato: <strong>{issuedDate}</strong>
                      </div>
                      <div className="text-emerald-800 font-semibold">
                        Pengesahan Tanda Tangan Elektronik (TTE)
                      </div>
                      {data.catatan && (
                        <div className="max-w-md text-gray-500">Catatan: {data.catatan}</div>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-center min-w-[240px]">
                    <div className="text-xs font-bold text-gray-800">{jabatanKepala}</div>
                    <div className="mt-2 mx-auto w-52 h-16 rounded-lg border border-dashed border-emerald-700/50 bg-white/70 flex flex-col items-center justify-center px-2">
                      <span className="text-[10px] font-semibold text-emerald-800">
                        Ruang Tanda Tangan Elektronik (TTE)
                      </span>
                      <span className="text-[9px] text-gray-400">Siap dibubuhkan TTE resmi</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
