'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import HeaderBar from '@/components/HeaderBar';
import {
  Building2,
  Compass,
  FileText,
  KeyRound,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  ArrowRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';

export interface DashboardData {
  profile: {
    id: string;
    nama_lengkap: string | null;
    nip: string | null;
    email: string | null;
    role: string | null;
    jabatan_admin: string | null;
    kua_wilayah: string | null;
  } | null;
  pegawaiSelf: {
    id: string;
    nama_lengkap: string | null;
    nip: string | null;
    jabatan: string | null;
    unit_kerja: string | null;
    no_hp: string | null;
    email: string | null;
  } | null;
  stats: {
    totalPegawai: number;
    ptspTotal: number;
    ptspMenunggu: number;
    ptspSelesai: number;
    totalMasjid: number;
    totalKiblatSiap: number;
  };
}

function getDefaultMode(profile: DashboardData['profile']): string {
  if (!profile) return 'pegawai';
  if (profile.role === 'super_admin') return 'super_admin';
  if (profile.jabatan_admin) return profile.jabatan_admin;
  return 'pegawai';
}

export default function DashboardClient({ data }: { data: DashboardData }) {
  const [activeMode, setActiveMode] = useState<string>(getDefaultMode(data.profile));

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem('active_mode');
        if (saved) setActiveMode(saved);
      } catch {
        // ignore storage error
      }
    });
  }, []);

  const isPegawaiMode = activeMode === 'pegawai';
  const isSuperAdmin = activeMode === 'super_admin';
  const isAdminKua = activeMode === 'admin_kua';

  const modeLabel =
    activeMode === 'super_admin'
      ? 'Super Admin'
      : activeMode === 'admin_bimas'
        ? 'Admin Bimas Islam'
        : activeMode === 'admin_kua'
          ? `Admin KUA${data.profile?.kua_wilayah ? ` — ${data.profile.kua_wilayah}` : ''}`
          : 'Pegawai (Pribadi)';

  const selesaiPct =
    data.stats.ptspTotal > 0
      ? Math.round((data.stats.ptspSelesai / data.stats.ptspTotal) * 100)
      : 0;
  const menungguPct = data.stats.ptspTotal > 0 ? 100 - selesaiPct : 0;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <HeaderBar />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-10 pb-24 md:pb-12">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Hero Welcome Banner */}
            <div className="rounded-3xl bg-gradient-to-br from-[#062e21] via-[#093d2c] to-[#042217] text-white p-6 sm:p-8 shadow-lg border border-emerald-800/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Mode Aktif: {modeLabel}
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    Selamat Datang, {data.profile?.nama_lengkap || 'Pengguna'}
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-200/80 max-w-2xl">
                    {isPegawaiMode
                      ? 'Ringkasan profil kepegawaian pribadi dan akses cepat layanan SIM Bimas Islam Kemenag Kab. Pohuwato.'
                      : 'Ringkasan kinerja layanan PTSP, data kepegawaian, dan kebimasislaman secara real-time.'}
                  </p>
                </div>
                <div className="text-left sm:text-right text-xs text-emerald-200/75 font-mono shrink-0">
                  <div>NIP: {data.profile?.nip || '-'}</div>
                  <div className="mt-0.5 text-emerald-300 font-sans font-semibold">
                    Kemenag Kab. Pohuwato
                  </div>
                </div>
              </div>
            </div>

            {isPegawaiMode ? (
              /* BERANDA PRIBADI PEGAWAI */
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Jabatan</p>
                    <p className="text-base font-bold text-slate-900 mt-1">
                      {data.pegawaiSelf?.jabatan || 'Belum diatur'}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Unit Kerja</p>
                    <p className="text-base font-bold text-slate-900 mt-1">
                      {data.pegawaiSelf?.unit_kerja || data.profile?.kua_wilayah || 'Kemenag Kab. Pohuwato'}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <p className="text-[11px] font-bold text-slate-500 uppercase">Kontak Aktif</p>
                    <p className="text-base font-bold text-emerald-700 mt-1 font-mono">
                      {data.pegawaiSelf?.no_hp || '-'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Link
                    href="/pegawai"
                    className="group bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Profil Kepegawaian Saya</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Lihat biodata, riwayat jabatan, pendidikan, & keluarga.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 group-hover:translate-x-0.5 transition">
                      Buka Profil <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>

                  <Link
                    href="/akun"
                    className="group bg-white rounded-2xl border border-slate-200 hover:border-sky-400 p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Akun & Kata Sandi</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Ubah foto avatar, nama tampil, dan kata sandi login.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 group-hover:translate-x-0.5 transition">
                      Kelola Akun <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>

                  <Link
                    href="/ptsp/lacak"
                    className="group bg-white rounded-2xl border border-slate-200 hover:border-amber-400 p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Lacak Tiket PTSP</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Pantau status permohonan layanan publik secara real-time.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 group-hover:translate-x-0.5 transition">
                      Lacak Tiket <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </div>
              </>
            ) : (
              /* BERANDA ADMIN / SUPER ADMIN / ADMIN KUA */
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>Total Pegawai</span>
                      <Users className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                      {data.stats.totalPegawai}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>Permohonan PTSP</span>
                      <FileText className="w-4 h-4 text-sky-600" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                      {data.stats.ptspTotal}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>Masjid & Mushalla</span>
                      <Building2 className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                      {data.stats.totalMasjid}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>Sertifikat Kiblat</span>
                      <Compass className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-2">
                      {data.stats.totalKiblatSiap}
                    </div>
                  </div>
                </div>

                {/* Progress Bar Statistik PTSP */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">Ringkasan Penyelesaian Layanan PTSP</h2>
                      <p className="text-xs text-slate-500">Perbandingan permohonan selesai dibanding menunggu proses</p>
                    </div>
                    <Link
                      href="/admin/ptsp"
                      className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                    >
                      Lihat Antrean PTSP <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="w-full h-4 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      style={{ width: `${selesaiPct}%` }}
                      className="bg-emerald-500 h-full transition-all"
                    />
                    <div
                      style={{ width: `${menungguPct}%` }}
                      className="bg-amber-400 h-full transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-emerald-900 font-semibold">
                        Selesai: <strong>{data.stats.ptspSelesai}</strong> ({selesaiPct}%)
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="text-amber-900 font-semibold">
                        Menunggu / Proses: <strong>{data.stats.ptspMenunggu}</strong> ({menungguPct}%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Akses Cepat Admin */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Link
                    href="/pegawai"
                    className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-4 shadow-2xs hover:shadow-sm transition flex items-center gap-3"
                  >
                    <Users className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">Kepegawaian</p>
                      <p className="text-[11px] text-slate-500">Daftar & kelola data</p>
                    </div>
                  </Link>
                  <Link
                    href={isAdminKua ? '/admin/master?section=profil_kantor' : '/admin/ptsp'}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-4 shadow-2xs hover:shadow-sm transition flex items-center gap-3"
                  >
                    {isAdminKua ? (
                      <Building2 className="w-5 h-5 text-sky-600 shrink-0" />
                    ) : (
                      <FileText className="w-5 h-5 text-sky-600 shrink-0" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {isAdminKua ? 'Profil KUA' : 'Antrean PTSP'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isAdminKua ? 'Identitas & kop surat' : 'Verifikasi permohonan'}
                      </p>
                    </div>
                  </Link>
                  <Link
                    href="/admin/kebimasislaman"
                    className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-4 shadow-2xs hover:shadow-sm transition flex items-center gap-3"
                  >
                    <Compass className="w-5 h-5 text-amber-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">Kebimasislaman</p>
                      <p className="text-[11px] text-slate-500">Masjid, SDM & Kiblat</p>
                    </div>
                  </Link>
                  <Link
                    href={isSuperAdmin ? '/admin/pengaturan' : '/admin/master'}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-400 p-4 shadow-2xs hover:shadow-sm transition flex items-center gap-3"
                  >
                    <Settings className="w-5 h-5 text-purple-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {isSuperAdmin ? 'Kontrol Sistem' : 'Master Data'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isSuperAdmin ? 'Audit & maintenance' : 'Profil & referensi'}
                      </p>
                    </div>
                  </Link>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
