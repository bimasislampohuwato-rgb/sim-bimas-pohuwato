'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import { useDialog } from '@/components/ui/DialogProvider';
import { useSystemSettings } from '@/components/providers/SystemSettingsProvider';
import {
  clearAuditLogEntries,
  cleanupTestData,
  getSystemControlSettings,
  saveSystemControlSettings,
  type CleanupTarget,
  type SystemControlPayload,
} from '@/app/admin/pengaturan/_actions/system-controls';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
  IDLE_TIMEOUT_OPTIONS,
  formatWitaSchedule,
  type AllowedIdleTimeout,
  type AuditLogEntry,
} from '@/lib/settings/system-settings';
import {
  ClipboardList,
  Clock,
  Eye,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  Unlock,
  Search,
} from 'lucide-react';

interface SystemControlClientProps {
  initialData: SystemControlPayload | null;
  initialError: string | null;
}

const CATEGORY_BADGES: Record<AuditLogEntry['category'], { label: string; className: string }> = {
  SETTINGS: { label: 'Pengaturan', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  USER_MGMT: { label: 'Akun User', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CLEANUP: { label: 'Pembersihan', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  SECURITY: { label: 'Keamanan', className: 'bg-amber-50 text-amber-800 border-amber-200' },
};

function formatWita(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso)) + ' WITA';
  } catch {
    return iso;
  }
}

export default function SystemControlClient({
  initialData,
  initialError,
}: SystemControlClientProps) {
  const { showAlert, showConfirm, showToast } = useDialog();
  const { refreshSettings } = useSystemSettings();

  const [showImportExcel, setShowImportExcel] = useState(
    initialData?.settings.showImportExcel ?? true
  );
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState<AllowedIdleTimeout>(
    initialData?.settings.idleTimeoutMinutes ?? 30
  );
  const [maintenanceMode, setMaintenanceMode] = useState(
    initialData?.settings.maintenanceMode ?? false
  );
  const [maintenanceTitle, setMaintenanceTitle] = useState(
    initialData?.settings.maintenanceTitle ?? DEFAULT_MAINTENANCE_TITLE
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    initialData?.settings.maintenanceMessage ?? DEFAULT_MAINTENANCE_MESSAGE
  );
  const [maintenanceStart, setMaintenanceStart] = useState(
    initialData?.settings.maintenanceStart ?? ''
  );
  const [maintenanceEnd, setMaintenanceEnd] = useState(
    initialData?.settings.maintenanceEnd ?? ''
  );
  const [maintenanceContact, setMaintenanceContact] = useState(
    initialData?.settings.maintenanceContact ?? ''
  );
  const [maintenanceAutoReopen, setMaintenanceAutoReopen] = useState(
    initialData?.settings.maintenanceAutoReopen ?? true
  );
  const [maintenanceUpdatedAt, setMaintenanceUpdatedAt] = useState(
    initialData?.settings.maintenanceUpdatedAt ?? ''
  );
  const [maintenanceUpdatedBy, setMaintenanceUpdatedBy] = useState(
    initialData?.settings.maintenanceUpdatedBy ?? ''
  );

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialData?.auditLogs ?? []);
  const [counts, setCounts] = useState(
    initialData?.counts ?? {
      ptspTotal: 0,
      ptspUjiCoba: 0,
      kebimasDataLainTotal: 0,
      auditLogTotal: 0,
    }
  );

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [logQuery, setLogQuery] = useState('');

  // State Pembersihan Data Uji Coba
  const [cleanupTarget, setCleanupTarget] = useState<CleanupTarget>('ptsp_uji_coba');
  const [cleanupConfirmText, setCleanupConfirmText] = useState('');
  const [cleaning, setCleaning] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q)
    );
  }, [auditLogs, logQuery]);

  const reloadPanel = async () => {
    setRefreshing(true);
    const { data, error } = await getSystemControlSettings();
    setRefreshing(false);

    if (error || !data) {
      showToast({
        variant: 'error',
        title: 'Gagal Memuat Ulang',
        message: error || 'Data pengaturan tidak dapat dimuat.',
      });
      return;
    }

    setShowImportExcel(data.settings.showImportExcel);
    setIdleTimeoutMinutes(data.settings.idleTimeoutMinutes);
    setMaintenanceMode(data.settings.maintenanceMode);
    setMaintenanceTitle(data.settings.maintenanceTitle);
    setMaintenanceMessage(data.settings.maintenanceMessage);
    setMaintenanceStart(data.settings.maintenanceStart);
    setMaintenanceEnd(data.settings.maintenanceEnd);
    setMaintenanceContact(data.settings.maintenanceContact);
    setMaintenanceAutoReopen(data.settings.maintenanceAutoReopen);
    setMaintenanceUpdatedAt(data.settings.maintenanceUpdatedAt);
    setMaintenanceUpdatedBy(data.settings.maintenanceUpdatedBy);
    setAuditLogs(data.auditLogs);
    setCounts(data.counts);
  };

  const saveSettingsWithMode = async (nextMaintenanceMode: boolean, successMsg?: string) => {
    setSaving(true);
    const res = await saveSystemControlSettings({
      showImportExcel,
      idleTimeoutMinutes,
      maintenanceMode: nextMaintenanceMode,
      maintenanceTitle,
      maintenanceMessage,
      maintenanceStart,
      maintenanceEnd,
      maintenanceContact,
      maintenanceAutoReopen,
    });
    setSaving(false);

    if (!res.success) {
      await showAlert({
        variant: 'error',
        title: 'Gagal Menyimpan Pengaturan',
        message: res.error || 'Terjadi kesalahan saat menyimpan pengaturan sistem.',
      });
      return;
    }

    setMaintenanceMode(nextMaintenanceMode);
    await refreshSettings();
    await reloadPanel();
    showToast({
      variant: 'success',
      title: 'Pengaturan Tersimpan',
      message: successMsg || 'Konfigurasi Kontrol Sistem Super Admin telah aktif.',
    });
  };

  const handleSaveSettings = async () => {
    await saveSettingsWithMode(maintenanceMode);
  };

  const handleToggleMaintenance = async () => {
    const turningOn = !maintenanceMode;
    const ok = await showConfirm({
      title: turningOn ? 'Aktifkan Mode Pemeliharaan?' : 'Matikan Mode Pemeliharaan?',
      message: turningOn
        ? 'Seluruh pengguna selain Super Admin akan otomatis dialihkan ke halaman pemberitahuan pemeliharaan.'
        : 'Akses aplikasi akan segera dibuka kembali untuk seluruh pengguna.',
      confirmText: turningOn ? 'Ya, Aktifkan Sekarang' : 'Ya, Buka Akses',
      cancelText: 'Batal',
      variant: turningOn ? 'danger' : 'primary',
    });
    if (!ok) return;

    await saveSettingsWithMode(
      turningOn,
      turningOn
        ? 'Mode Pemeliharaan berhasil diaktifkan.'
        : 'Mode Pemeliharaan dimatikan. Aplikasi kembali ONLINE.'
    );
  };

  const handleClearAuditLog = async () => {
    const ok = await showConfirm({
      title: 'Bersihkan Audit Log?',
      message: 'Seluruh riwayat aktivitas sebelumnya akan dihapus permanen dan digantikan catatan pembersihan baru.',
      confirmText: 'Ya, Bersihkan',
      cancelText: 'Batal',
      variant: 'danger',
    });
    if (!ok) return;

    const res = await clearAuditLogEntries();
    if (!res.success) {
      showToast({ variant: 'error', title: 'Gagal', message: res.error || 'Audit log gagal dibersihkan.' });
      return;
    }

    await reloadPanel();
    showToast({ variant: 'success', title: 'Berhasil', message: 'Audit log telah dibersihkan.' });
  };

  const handleRunCleanup = async () => {
    if (cleanupConfirmText.trim() !== 'HAPUS') {
      await showAlert({
        variant: 'warning',
        title: 'Konfirmasi Belum Sesuai',
        message: 'Silakan ketik kata HAPUS dengan huruf kapital untuk menjalankan pembersihan data.',
      });
      return;
    }

    const labelMap: Record<CleanupTarget, string> = {
      ptsp_uji_coba: `Tiket PTSP Uji Coba / Test (${counts.ptspUjiCoba} data)`,
      ptsp_semua: `SELURUH Permohonan PTSP (${counts.ptspTotal} data)`,
      kebimas_data_lain: `Seluruh Arsip Kebimas Data Lain (${counts.kebimasDataLainTotal} data)`,
    };

    const ok = await showConfirm({
      title: 'Konfirmasi Akhir Pembersihan Data',
      message: `Anda akan menghapus permanen: ${labelMap[cleanupTarget]}. Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus Permanen',
      cancelText: 'Batal',
      variant: 'danger',
    });
    if (!ok) return;

    setCleaning(true);
    const res = await cleanupTestData({
      target: cleanupTarget,
      confirmationText: cleanupConfirmText,
    });
    setCleaning(false);

    if (!res.success) {
      await showAlert({
        variant: 'error',
        title: 'Pembersihan Gagal',
        message: res.error || 'Gagal menghapus data uji coba.',
      });
      return;
    }

    setCleanupConfirmText('');
    await reloadPanel();
    await showAlert({
      variant: 'success',
      title: 'Pembersihan Selesai',
      message: `Sebanyak ${res.deletedCount ?? 0} baris data berhasil dibersihkan dari database.`,
    });
  };

  if (initialError && !initialData) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <HeaderBar />
          <main className="flex-1 p-6 md:p-10 flex items-center justify-center">
            <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Akses Khusus Super Admin</h2>
              <p className="text-xs text-slate-600">{initialError}</p>
              <Link
                href="/pegawai"
                className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Kembali ke Dashboard
              </Link>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-10 pb-24 md:pb-12">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-[10px] font-bold uppercase tracking-wider mb-2">
                  Khusus Super Admin
                </div>
                <h1 className="text-2xl font-bold text-slate-900">Kontrol Sistem & Keamanan</h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Pengaturan terpusat tombol Import Excel, batas waktu sesi, mode pemeliharaan, audit log, dan pembersihan data uji coba.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={reloadPanel}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </div>

            {/* 1. GRID PENGATURAN UTAMA */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Toggle Import Excel */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">1. Tombol Import Excel / CSV</h2>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Sembunyikan atau tampilkan seluruh tombol Import Excel pada modul Kepegawaian & Kebimasislaman (SIMAS, SDM, Kiblat).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showImportExcel}
                    onClick={() => setShowImportExcel((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      showImportExcel ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        showImportExcel ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Status saat ini:</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                      showImportExcel
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {showImportExcel ? 'TAMPIL' : 'DISEMBUNYIKAN'}
                  </span>
                </div>
              </div>

              {/* Pengaturan Auto-Logout */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">2. Auto-Logout Sesi Login</h2>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      Keluarkan akun otomatis jika tidak ada aktivitas selama durasi yang dipilih (dengan peringatan 1 menit sebelumnya).
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {IDLE_TIMEOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setIdleTimeoutMinutes(opt.value)}
                      className={`text-left px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                        idleTimeoutMinutes === opt.value
                          ? 'bg-sky-50 border-sky-400 text-sky-800 ring-1 ring-sky-200'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. MODE PEMELIHARAAN */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-bold text-slate-900">
                    🛠️ Mode Pemeliharaan & Pembaruan Sistem (Maintenance Mode)
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                      maintenanceMode
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        maintenanceMode ? 'bg-rose-600' : 'bg-emerald-600'
                      }`}
                    />
                    {maintenanceMode ? 'PEMELIHARAAN AKTIF' : 'NORMAL (ONLINE)'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-4xl">
                  Gunakan fitur ini saat aplikasi akan diperbarui atau dalam pemeliharaan. Seluruh pengguna selain{' '}
                  <strong>Super Admin</strong> otomatis dialihkan ke halaman pemberitahuan resmi berisi permohonan maaf & jadwal pemeliharaan. Monitor Keep-Alive (<code>/api/health</code>) dan akses{' '}
                  <strong>Super Admin</strong> tetap berjalan normal.
                </p>

                <div>
                  <Link
                    href="/maintenance?preview=1"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pratinjau Halaman
                  </Link>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Judul Pemberitahuan Pemeliharaan
                  </label>
                  <input
                    type="text"
                    value={maintenanceTitle}
                    onChange={(e) => setMaintenanceTitle(e.target.value)}
                    placeholder="Pemeliharaan & Pembaruan Sistem"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Pesan Permohonan Maaf & Informasi kepada Pengguna
                  </label>
                  <textarea
                    rows={3}
                    value={maintenanceMessage}
                    onChange={(e) => setMaintenanceMessage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Dari Tanggal & Jam (WITA)
                    </label>
                    <input
                      type="datetime-local"
                      value={maintenanceStart}
                      onChange={(e) => setMaintenanceStart(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Tampil: {formatWitaSchedule(maintenanceStart)}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Sampai Tanggal & Jam (WITA)
                    </label>
                    <input
                      type="datetime-local"
                      value={maintenanceEnd}
                      onChange={(e) => setMaintenanceEnd(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Tampil: {formatWitaSchedule(maintenanceEnd)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Kontak Bantuan Darurat (Opsional)
                    </label>
                    <input
                      type="text"
                      value={maintenanceContact}
                      onChange={(e) => setMaintenanceContact(e.target.value)}
                      placeholder="Contoh: 08114326021"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <label className="flex items-start gap-2.5 pt-1 md:pt-5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={maintenanceAutoReopen}
                      onChange={(e) => setMaintenanceAutoReopen(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-xs text-slate-700 leading-relaxed">
                      <strong>Otomatis buka akses kembali</strong> saat waktu selesai pemeliharaan sudah terlewati
                    </span>
                  </label>
                </div>

                {maintenanceUpdatedAt && (
                  <p className="text-[11px] text-slate-400">
                    Terakhir diperbarui: {formatWita(maintenanceUpdatedAt)}
                    {maintenanceUpdatedBy ? ` oleh ${maintenanceUpdatedBy}` : ''}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-2xs transition disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal & Pesan'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMaintenance}
                  disabled={saving}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm transition disabled:opacity-50 ${
                    maintenanceMode
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {maintenanceMode ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      Matikan Mode Pemeliharaan
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Aktifkan Mode Pemeliharaan Sekarang
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 4. REKAM AKTIVITAS APLIKASI (AUDIT LOG) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      4. Rekam Aktivitas Aplikasi (Audit Log)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Menyimpan hingga 200 aktivitas sensitif terbaru (perubahan pengaturan, manajemen akun, dan pembersihan data).
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={logQuery}
                      onChange={(e) => setLogQuery(e.target.value)}
                      placeholder="Cari aktivitas..."
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-44 sm:w-56"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleClearAuditLog}
                    className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition"
                  >
                    Bersihkan Log
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-80 overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="text-left px-3.5 py-2.5 font-semibold text-slate-600">Waktu</th>
                        <th className="text-left px-3.5 py-2.5 font-semibold text-slate-600">Kategori</th>
                        <th className="text-left px-3.5 py-2.5 font-semibold text-slate-600">Aktor</th>
                        <th className="text-left px-3.5 py-2.5 font-semibold text-slate-600">Aktivitas & Rincian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                            Belum ada catatan aktivitas yang cocok.
                          </td>
                        </tr>
                      ) : (
                        filteredLogs.map((log) => {
                          const badge = CATEGORY_BADGES[log.category] || CATEGORY_BADGES.SETTINGS;
                          return (
                            <tr key={log.id} className="hover:bg-slate-50/70">
                              <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                                {formatWita(log.timestamp)}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-700 font-medium whitespace-nowrap">
                                {log.actorEmail}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <p className="font-semibold text-slate-900">{log.action}</p>
                                <p className="text-slate-500 text-[11px] mt-0.5">{log.details}</p>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* 5. PEMBERSIHAN DATA UJI COBA */}
            <div className="bg-white rounded-2xl border border-rose-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    5. Pembersihan Data Uji Coba (Zona Berbahaya)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Adaptasi fitur pembersihan data uji coba MAMONIKA untuk domain SIM Bimas Islam (karena tidak ada tabel data nikah di aplikasi ini). Gunakan dengan sangat hati-hati.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setCleanupTarget('ptsp_uji_coba')}
                  className={`text-left p-4 rounded-xl border transition ${
                    cleanupTarget === 'ptsp_uji_coba'
                      ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">Tiket PTSP Uji Coba</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Hanya permohonan mengandung kata &ldquo;uji coba&rdquo; atau &ldquo;test&rdquo;.
                  </p>
                  <p className="text-lg font-extrabold text-rose-600 mt-2">{counts.ptspUjiCoba} data</p>
                </button>

                <button
                  type="button"
                  onClick={() => setCleanupTarget('kebimas_data_lain')}
                  className={`text-left p-4 rounded-xl border transition ${
                    cleanupTarget === 'kebimas_data_lain'
                      ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">Arsip Kebimas Data Lain</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Seluruh isi tabel <code>kebimas_data_lain</code>.
                  </p>
                  <p className="text-lg font-extrabold text-rose-600 mt-2">
                    {counts.kebimasDataLainTotal} data
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setCleanupTarget('ptsp_semua')}
                  className={`text-left p-4 rounded-xl border transition ${
                    cleanupTarget === 'ptsp_semua'
                      ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">Seluruh Permohonan PTSP</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Kosongkan seluruh tabel <code>ptsp_permohonan</code>.
                  </p>
                  <p className="text-lg font-extrabold text-rose-600 mt-2">{counts.ptspTotal} data</p>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-2 border-t border-slate-100">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ketik <code className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">HAPUS</code> untuk konfirmasi
                  </label>
                  <input
                    type="text"
                    value={cleanupConfirmText}
                    onChange={(e) => setCleanupConfirmText(e.target.value)}
                    placeholder="HAPUS"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRunCleanup}
                  disabled={cleaning || cleanupConfirmText.trim() !== 'HAPUS'}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  {cleaning ? 'Membersihkan...' : 'Jalankan Pembersihan'}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
