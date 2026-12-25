'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useDialog } from '@/components/ui/DialogProvider';
import { formatWitaSchedule } from '@/lib/settings/system-settings';

interface CheckStatusButtonProps {
  initialActive: boolean;
  maintenanceEnd: string;
}

export default function CheckStatusButton({
  initialActive,
  maintenanceEnd,
}: CheckStatusButtonProps) {
  const { showAlert } = useDialog();
  const [checking, setChecking] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/maintenance-status', { cache: 'no-store' });
      const data = (await res.json()) as {
        active?: boolean;
        maintenanceEnd?: string;
        maintenanceMessage?: string;
      };

      const isActive = typeof data.active === 'boolean' ? data.active : initialActive;
      const endTime = data.maintenanceEnd ?? maintenanceEnd;

      if (isActive) {
        await showAlert({
          variant: 'warning',
          title: 'Status: Masih Dalam Pemeliharaan',
          message: endTime
            ? `Aplikasi saat ini masih dalam proses pemeliharaan dan pembaruan sistem. Estimasi selesai: ${formatWitaSchedule(endTime)}. Silakan coba kembali setelah jadwal selesai.`
            : 'Aplikasi saat ini masih dalam proses pemeliharaan dan pembaruan sistem. Silakan coba kembali beberapa saat lagi.',
          buttonText: 'Mengerti',
        });
      } else {
        await showAlert({
          variant: 'success',
          title: 'Status: Aplikasi Kembali Online!',
          message: 'Pemeliharaan sistem telah selesai. Anda akan diarahkan ke halaman utama.',
          buttonText: 'Buka Aplikasi',
        });
        window.location.href = '/';
      }
    } catch {
      await showAlert({
        variant: 'info',
        title: 'Status Belum Dapat Dipastikan',
        message: 'Gagal memeriksa status terbaru. Silakan coba beberapa saat lagi.',
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCheck}
      disabled={checking}
      className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/30 transition disabled:opacity-60"
    >
      <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
      {checking ? 'Memeriksa Status...' : 'Cek Status Aplikasi'}
    </button>
  );
}
