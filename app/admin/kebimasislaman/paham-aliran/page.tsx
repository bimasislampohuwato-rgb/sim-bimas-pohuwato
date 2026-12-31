import { getPahamAliranPageData } from '@/app/admin/kebimasislaman/_actions/paham-aliran';
import PahamAliranClient from './PahamAliranClient';

export default async function PahamAliranPage() {
  const { data, error } = await getPahamAliranPageData();

  return <PahamAliranClient initialData={data} initialError={error} />;
}
