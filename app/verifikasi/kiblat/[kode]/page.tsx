import { Suspense } from 'react';
import Link from 'next/link';
import { CheckCircle2, Compass, ShieldAlert, ArrowLeft } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { formatTanggalIndoSafe } from '@/lib/kiblat/math';

interface VerifikasiKiblatPageProps {
  params: Promise<{ kode: string }>;
}

async function VerifikasiKiblatContent({ kode }: { kode: string }) {
  const decodedKode = decodeURIComponent(kode || '').trim();
  const isValidFormat = decodedKode.length >= 3 && decodedKode.length <= 80;

  const [recordRes, logoRes] = await Promise.all([
    isValidFormat
      ? supabaseAdmin
          .from('masjid_arah_kiblat')
          .select(
            'nama_masjid, kecamatan, nomor_register, kode_verifikasi, status_verifikasi, tanggal_terbit_sertifikat, tanggal_pengukuran, azimut_bangunan, azimut_kiblat, penyimpangan, status_penyimpangan, latitude, longitude'
          )
          .eq('kode_verifikasi', decodedKode)
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabaseAdmin
      .from('app_settings')
      .select('value_text')
      .eq('key_name', 'logo_bimas_url')
      .maybeSingle(),
  ]);

  const record = recordRes.data;
  const logoUrl = logoRes.data?.value_text || '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#062e21] via-[#093d2c] to-[#042217] text-emerald-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="max-w-xl w-full space-y-4">
        <div className="flex justify-start">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-800/60 bg-emerald-900/50 border border-emerald-600/50 px-4 py-2 rounded-xl transition backdrop-blur-md"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Beranda
          </Link>
        </div>

        <div className="rounded-3xl bg-[#042217]/85 border border-emerald-800/70 shadow-2xl backdrop-blur-md overflow-hidden">
          <div className="px-6 py-5 border-b border-emerald-900/70 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-700/80 border border-emerald-500/30 flex items-center justify-center overflow-hidden shrink-0">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo Kemenag" className="w-full h-full object-contain p-1" />
              ) : (
                <Compass className="w-6 h-6 text-emerald-200" />
              )}
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                Verifikasi Sertifikat Arah Kiblat
              </h1>
              <p className="text-[11px] text-emerald-300">
                Seksi Bimas Islam • Kemenag Kab. Pohuwato
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {!record ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-400 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-white">Sertifikat Tidak Ditemukan</h2>
                <p className="text-xs sm:text-sm text-emerald-100/75 leading-relaxed">
                  Kode verifikasi <code className="font-mono text-amber-300">{decodedKode || '-'}</code> tidak terdaftar pada database resmi Seksi Bimas Islam Kemenag Kabupaten Pohuwato.
                </p>
              </div>
            ) : (
              <>
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    DOKUMEN RESMI TERVERIFIKASI
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white pt-1">
                    {record.nama_masjid || 'Masjid / Mushalla'}
                  </h2>
                  <p className="text-xs text-emerald-300/90">
                    Kecamatan {record.kecamatan || '-'} • Kabupaten Pohuwato
                  </p>
                </div>

                <div className="rounded-2xl bg-[#062e21]/80 border border-emerald-800/70 divide-y divide-emerald-900/70 text-xs sm:text-sm">
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Nomor Register</span>
                    <span className="font-bold text-white font-mono text-right">
                      {record.nomor_register || '-'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Kode Verifikasi</span>
                    <span className="font-bold text-emerald-300 font-mono text-right">
                      {record.kode_verifikasi || '-'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Tanggal Terbit</span>
                    <span className="font-semibold text-white text-right">
                      {formatTanggalIndoSafe(record.tanggal_terbit_sertifikat)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Tanggal Pengukuran</span>
                    <span className="font-semibold text-white text-right">
                      {formatTanggalIndoSafe(record.tanggal_pengukuran)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Azimut Bangunan</span>
                    <span className="font-semibold text-white font-mono text-right">
                      {record.azimut_bangunan != null ? `${record.azimut_bangunan}°` : '-'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Azimut Arah Kiblat</span>
                    <span className="font-semibold text-emerald-300 font-mono text-right">
                      {record.azimut_kiblat != null ? `${record.azimut_kiblat}°` : '-'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Nilai Penyimpangan</span>
                    <span className="font-bold text-white font-mono text-right">
                      {record.penyimpangan != null
                        ? `${record.penyimpangan > 0 ? '+' : ''}${Number(record.penyimpangan).toFixed(2)}°`
                        : '-'}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-emerald-300/80">Status Kalibrasi</span>
                    <span
                      className={`font-bold text-right ${
                        record.status_penyimpangan === 'Sesuai / Presisi'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {record.status_penyimpangan || '-'}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="px-6 py-4 border-t border-emerald-900/70 bg-[#042217] text-center text-[11px] text-emerald-300/70">
            © 2026 Kantor Kementerian Agama Kabupaten Pohuwato
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function VerifikasiKiblatPage({ params }: VerifikasiKiblatPageProps) {
  const { kode } = await params;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#062e21] text-emerald-200 flex items-center justify-center text-sm">
          Memverifikasi keaslian sertifikat...
        </div>
      }
    >
      <VerifikasiKiblatContent kode={kode} />
    </Suspense>
  );
}
