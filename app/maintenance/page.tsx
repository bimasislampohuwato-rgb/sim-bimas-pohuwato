import Link from 'next/link';
import { CalendarDays, Lock, PhoneCall, ShieldCheck, Wrench } from 'lucide-react';
import { getPublicRuntimeSettings } from '@/app/admin/pengaturan/_actions/system-controls';
import {
  formatWitaSchedule,
  isMaintenanceEffectivelyActive,
} from '@/lib/settings/system-settings';
import CheckStatusButton from './CheckStatusButton';

interface MaintenancePageProps {
  searchParams: Promise<{ preview?: string }>;
}

export default async function MaintenancePage({ searchParams }: MaintenancePageProps) {
  const [settings, params] = await Promise.all([getPublicRuntimeSettings(), searchParams]);
  const isPreview = params?.preview === '1';
  const isActive = isMaintenanceEffectivelyActive({
    maintenanceMode: settings.maintenanceMode,
    maintenanceAutoReopen: settings.maintenanceAutoReopen,
    maintenanceEnd: settings.maintenanceEnd,
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#062e21] via-[#093d2c] to-[#042217] text-emerald-100 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="max-w-3xl w-full space-y-5">
        {isPreview && (
          <div className="rounded-2xl bg-amber-950/50 border border-amber-500/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 backdrop-blur-md">
            <p className="text-xs text-amber-200 leading-relaxed">
              <strong className="text-amber-300">👁️ Mode Pratinjau Super Admin</strong> — Beginilah tampilan yang akan dilihat pengguna saat Mode Pemeliharaan diaktifkan.
            </p>
            <Link
              href="/admin/pengaturan"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition shrink-0"
            >
              ← Kembali ke Pengaturan
            </Link>
          </div>
        )}

        <div className="rounded-3xl bg-[#042217]/80 border border-emerald-800/70 shadow-2xl backdrop-blur-md overflow-hidden">
          {/* Header Kartu */}
          <div className="px-6 sm:px-8 py-5 border-b border-emerald-900/70 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-700/80 border border-emerald-500/30 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                {settings.logoUrl ? (
                  <img
                    src={settings.logoUrl}
                    alt="Logo Kemenag Pohuwato"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <span className="text-xl">🕌</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-wide text-white truncate">
                  SIM Bimas Islam
                </p>
                <p className="text-[11px] text-emerald-300 truncate">
                  Kantor Kementerian Agama Kab. Pohuwato
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-bold tracking-wider uppercase shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              PEMELIHARAAN SISTEM
            </span>
          </div>

          {/* Konten Utama */}
          <div className="px-6 sm:px-10 py-10 sm:py-12 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
              <Wrench className="w-8 h-8" />
            </div>

            <div className="space-y-3 max-w-xl mx-auto">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {settings.maintenanceTitle}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed whitespace-pre-line">
                {settings.maintenanceMessage}
              </p>
            </div>

            {/* Kotak Jadwal Pemeliharaan */}
            <div className="rounded-2xl bg-[#062e21]/80 border border-emerald-800/70 p-5 text-left space-y-3 max-w-2xl mx-auto">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                <CalendarDays className="w-4 h-4" />
                Jadwal Pemeliharaan Layanan
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#042217]/80 border border-emerald-800/60 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
                    Mulai Pemeliharaan
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-white mt-1.5 leading-snug">
                    {formatWitaSchedule(settings.maintenanceStart)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#042217]/80 border border-emerald-800/60 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
                    Estimasi Selesai
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-emerald-400 mt-1.5 leading-snug">
                    {formatWitaSchedule(settings.maintenanceEnd)}
                  </p>
                </div>
              </div>
            </div>

            {settings.maintenanceContact && (
              <div>
                <a
                  href={`https://wa.me/${settings.maintenanceContact.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-900/60 hover:bg-emerald-800/70 border border-emerald-700/60 text-xs text-emerald-100 transition"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    Bantuan / Informasi: <strong className="text-white">{settings.maintenanceContact}</strong>
                  </span>
                </a>
              </div>
            )}

            <div className="pt-2">
              <CheckStatusButton
                initialActive={isActive}
                maintenanceEnd={settings.maintenanceEnd}
              />
            </div>
          </div>

          {/* Footer Kartu */}
          <div className="px-6 sm:px-8 py-4 border-t border-emerald-900/70 bg-[#042217] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-emerald-300/70">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Terima kasih atas pengertian & kerja sama Bapak/Ibu.
            </span>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-emerald-200 hover:text-white font-semibold transition"
            >
              <Lock className="w-3.5 h-3.5" />
              Login Khusus Super Admin
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
