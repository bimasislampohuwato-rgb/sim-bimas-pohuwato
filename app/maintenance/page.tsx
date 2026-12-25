import Link from 'next/link';
import { Wrench, RefreshCw, ShieldCheck } from 'lucide-react';
import { getPublicRuntimeSettings } from '@/app/admin/pengaturan/_actions/system-controls';

export default async function MaintenancePage() {
  const settings = await getPublicRuntimeSettings();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#062e21] via-[#093d2c] to-[#042217] text-emerald-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white text-slate-900 rounded-3xl shadow-2xl border border-emerald-200/80 p-8 sm:p-10 text-center space-y-6">
        <div className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
          <Wrench className="w-10 h-10" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold uppercase tracking-wider">
            Mode Pemeliharaan Aktif
          </span>
          <h1 className="text-2xl font-bold text-slate-900">Sistem Sedang Diperbarui</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{settings.maintenanceMessage}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <RefreshCw className="w-4 h-4" />
            Coba Muat Ulang
          </Link>
          <Link
            href="/login"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
          >
            <ShieldCheck className="w-4 h-4" />
            Login Super Admin
          </Link>
        </div>

        <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
          SIM Bimas Islam • Kantor Kementerian Agama Kabupaten Pohuwato
        </p>
      </div>
    </div>
  );
}
