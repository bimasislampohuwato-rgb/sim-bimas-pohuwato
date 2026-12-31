import { getOrmasIslamPageData } from '@/app/admin/kebimasislaman/_actions/ormas-islam';
import OrmasIslamClient from './OrmasIslamClient';

export default async function OrmasIslamPage() {
  const { data, error } = await getOrmasIslamPageData();

  return <OrmasIslamClient initialData={data} initialError={error} />;
}
