import { getDeteksiKonflikPageData } from '@/app/admin/kebimasislaman/_actions/deteksi-konflik';
import DeteksiKonflikClient from './DeteksiKonflikClient';

export default async function DeteksiKonflikPage() {
  const { data, error } = await getDeteksiKonflikPageData();

  return <DeteksiKonflikClient initialData={data} initialError={error} />;
}
