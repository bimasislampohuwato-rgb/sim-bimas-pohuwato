import { getMajelisTaklimPageData } from '@/app/admin/kebimasislaman/_actions/majelis-taklim';
import MajelisTaklimClient from './MajelisTaklimClient';

export default async function MajelisTaklimPage() {
  const { data, error } = await getMajelisTaklimPageData();

  return <MajelisTaklimClient initialData={data} initialError={error} />;
}
