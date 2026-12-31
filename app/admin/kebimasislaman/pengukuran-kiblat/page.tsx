import { getPengukuranKiblatPageData } from '@/app/admin/kebimasislaman/_actions/pengukuran-kiblat';
import PengukuranKiblatClient from './PengukuranKiblatClient';

export default async function PengukuranKiblatPage() {
  const { data, error } = await getPengukuranKiblatPageData();

  return <PengukuranKiblatClient initialData={data} initialError={error} />;
}
