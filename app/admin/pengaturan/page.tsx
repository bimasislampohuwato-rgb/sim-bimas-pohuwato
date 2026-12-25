import { Suspense } from 'react';
import { getSystemControlSettings } from '@/app/admin/pengaturan/_actions/system-controls';
import SystemControlClient from './SystemControlClient';

async function SystemControlLoader() {
  const { data, error } = await getSystemControlSettings();
  return <SystemControlClient initialData={data} initialError={error} />;
}

export default function PengaturanSistemPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-gray-500">
          Memuat kontrol sistem Super Admin...
        </div>
      }
    >
      <SystemControlLoader />
    </Suspense>
  );
}
