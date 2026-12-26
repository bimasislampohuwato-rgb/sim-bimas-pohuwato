'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, X } from 'lucide-react';
import { useSystemSettings } from '@/components/providers/SystemSettingsProvider';
import { buildKiblatVerifyUrl, formatTanggalIndoSafe } from '@/lib/kiblat/math';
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
  onNotify?: (type: 'success' | 'error', title: string, message: string) => void;
}

export default function SertifikatKiblatModal({
  open,
  onClose,
  data,
  pejabatUtama,
  onNotify,
}: SertifikatKiblatModalProps) {
  const { settings } = useSystemSettings();
  const [template, setTemplate] = useState<CertificateTemplateId>('klasik');
  const [downloading, setDownloading] = useState(false);

  if (!open || !data) return null;

  const logoUrl = settings.logoUrl || data.logoUrl || '';
  const jabatanKepala = pickJabatanKepala(pejabatUtama);
  const jenisLabel = data.jenisLembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid';
  const qrSeed = buildKiblatVerifyUrl(data.kodeVerifikasi || data.nomorRegister || '');
  const issuedDate = formatTanggalIndoSafe(data.tanggalTerbit || data.tanggalPengukuran);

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
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Menyiapkan PDF...' : 'Unduh PDF Sertifikat (A4)'}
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

        {/* Pemilih 3 Template */}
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
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-emerald-700 uppercase">
                      Kementerian Agama Republik Indonesia
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 uppercase">
                      Kantor Kementerian Agama Kabupaten Pohuwato
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Jl. Kompleks Perkantoran Blok C, Marisa, Kab. Pohuwato, Gorontalo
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
                <div className="flex flex-col items-center gap-2">
                  <LogoBadge logoUrl={logoUrl} className="w-16 h-16" />
                  <div className="text-[11px] font-serif font-bold tracking-[0.18em] uppercase text-emerald-800">
                    Kementerian Agama Republik Indonesia
                  </div>
                  <div className="text-sm sm:text-base font-serif font-extrabold uppercase text-emerald-950">
                    Kantor Kementerian Agama Kabupaten Pohuwato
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
                  <div className="flex-1 text-center sm:pr-16">
                    <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-emerald-800">
                      Kementerian Agama Republik Indonesia
                    </div>
                    <div className="text-sm sm:text-lg font-serif font-extrabold uppercase text-emerald-950 mt-0.5">
                      Kantor Kementerian Agama Kabupaten Pohuwato
                    </div>
                    <div className="text-[11px] text-gray-600 mt-0.5">
                      Jl. Kompleks Perkantoran Blok C, Marisa, Kabupaten Pohuwato, Provinsi Gorontalo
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
