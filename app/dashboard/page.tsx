import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import DashboardClient, { type DashboardData } from './DashboardClient';

async function loadDashboardData(): Promise<DashboardData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      profile: null,
      pegawaiSelf: null,
      stats: {
        totalPegawai: 0,
        ptspTotal: 0,
        ptspMenunggu: 0,
        ptspSelesai: 0,
        totalMasjid: 0,
        totalKiblatSiap: 0,
      },
    };
  }

  const [profRes, pegCountRes, ptspRes, masjidCountRes, kiblatCountRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nama_lengkap, nip, email, role, jabatan_admin, kua_wilayah')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.from('pegawai').select('id', { count: 'exact', head: true }),
    supabase.from('ptsp_permohonan').select('status'),
    supabase.from('masjid_mushalla').select('id', { count: 'exact', head: true }),
    supabase
      .from('masjid_arah_kiblat')
      .select('id', { count: 'exact', head: true })
      .not('nomor_register', 'is', null),
  ]);

  const profile = profRes.data || null;
  let pegawaiSelf = null;

  if (profile?.nip) {
    const { data } = await supabase
      .from('pegawai')
      .select('id, nama_lengkap, nip, jabatan, unit_kerja, no_hp, email')
      .eq('nip', profile.nip)
      .maybeSingle();
    pegawaiSelf = data;
  } else if (profile?.email) {
    const { data } = await supabase
      .from('pegawai')
      .select('id, nama_lengkap, nip, jabatan, unit_kerja, no_hp, email')
      .eq('email', profile.email)
      .maybeSingle();
    pegawaiSelf = data;
  }

  const ptspRows = ptspRes.data || [];
  const ptspTotal = ptspRows.length;
  const ptspSelesai = ptspRows.filter((r) => (r.status || '').toLowerCase() === 'selesai').length;
  const ptspMenunggu = ptspTotal - ptspSelesai;

  return {
    profile,
    pegawaiSelf,
    stats: {
      totalPegawai: pegCountRes.count ?? 0,
      ptspTotal,
      ptspMenunggu,
      ptspSelesai,
      totalMasjid: masjidCountRes.count ?? 0,
      totalKiblatSiap: kiblatCountRes.count ?? 0,
    },
  };
}

async function DashboardLoader() {
  const data = await loadDashboardData();
  return <DashboardClient data={data} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Memuat beranda utama...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
