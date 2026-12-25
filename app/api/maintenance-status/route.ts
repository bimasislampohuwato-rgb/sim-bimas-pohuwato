import { NextResponse } from 'next/server';
import { getPublicRuntimeSettings } from '@/app/admin/pengaturan/_actions/system-controls';
import { isMaintenanceEffectivelyActive } from '@/lib/settings/system-settings';

export async function GET() {
  const settings = await getPublicRuntimeSettings();
  const active = isMaintenanceEffectivelyActive({
    maintenanceMode: settings.maintenanceMode,
    maintenanceAutoReopen: settings.maintenanceAutoReopen,
    maintenanceEnd: settings.maintenanceEnd,
  });

  return NextResponse.json(
    {
      active,
      maintenanceEnd: settings.maintenanceEnd,
      maintenanceMessage: settings.maintenanceMessage,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
