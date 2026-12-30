'use client';

import { Suspense, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { DesktopSidebar } from './DesktopSidebar';
import { MobileNav } from './MobileNav';
import { MoreDrawer } from './MoreDrawer';

export function SidebarContent() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // Otomatis tutup drawer mobile setiap kali berpindah halaman
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  return (
    <>
      <DesktopSidebar />
      <MobileNav
        moreOpen={moreOpen}
        onToggleMore={() => setMoreOpen((prev) => !prev)}
        onItemClick={() => setMoreOpen(false)}
      />
      {moreOpen && <MoreDrawer onClose={() => setMoreOpen(false)} />}
    </>
  );
}

export function Sidebar() {
  return (
    <Suspense fallback={null}>
      <SidebarContent />
    </Suspense>
  );
}

export default Sidebar;
