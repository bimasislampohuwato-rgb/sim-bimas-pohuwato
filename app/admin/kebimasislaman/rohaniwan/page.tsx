import { getRohaniwanPageData } from '@/app/admin/kebimasislaman/_actions/rohaniwan';
import RohaniwanClient from './RohaniwanClient';

export default async function LayananRohaniwanPage() {
  const { data, error } = await getRohaniwanPageData();

  return <RohaniwanClient initialData={data} initialError={error} />;
}
