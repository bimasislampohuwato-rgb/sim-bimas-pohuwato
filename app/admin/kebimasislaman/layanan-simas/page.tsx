import { getLayananSimasPageData } from '@/app/admin/kebimasislaman/_actions/layanan-simas';
import LayananSimasClient from './LayananSimasClient';

export default async function LayananSimasPage() {
  const { data, error } = await getLayananSimasPageData();

  return <LayananSimasClient initialData={data} initialError={error} />;
}
