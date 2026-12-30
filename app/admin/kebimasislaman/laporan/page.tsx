import { getLaporanPeriodikData } from '@/app/admin/kebimasislaman/_actions/laporan';
import LaporanPeriodikClient from './LaporanPeriodikClient';

export default async function LaporanPeriodikPage() {
  const { data, error } = await getLaporanPeriodikData();

  return <LaporanPeriodikClient initialData={data} initialError={error} />;
}
