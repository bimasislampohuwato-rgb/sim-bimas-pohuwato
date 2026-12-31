'use client';

import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { CollapsibleMenu } from './LayananPublikMenu';
import { MASJID_NESTED_MENUS, isMasjidMenuKey, type MasjidMenuKey } from '../hooks/useSidebar';
import type { MenuKey } from '../hooks/useSidebar';

interface KebimasislamanMenuProps {
  onItemClick?: () => void;
  pathname: string;
  activeMode: string;
  activeSubMenu: MasjidMenuKey;
  openMenus: { dataKebimasislaman: boolean; masjidNested: boolean };
  toggleMenu: (key: MenuKey) => void;
  handleSelectNestedMenu: (key: MasjidMenuKey, onItemClick?: () => void) => void;
}

const isSuperAdmin = (activeMode: string) => activeMode === 'super_admin';
const isAdminBimas = (activeMode: string) => activeMode === 'admin_bimas';
const isAdminKua = (activeMode: string) => activeMode === 'admin_kua';

export function KebimasislamanMenu({
  onItemClick,
  pathname,
  activeMode,
  activeSubMenu,
  openMenus,
  toggleMenu,
  handleSelectNestedMenu,
}: KebimasislamanMenuProps) {
  const canManageMasjid = isSuperAdmin(activeMode) || isAdminBimas(activeMode) || isAdminKua(activeMode);
  const canManageBimasOnly = isSuperAdmin(activeMode) || isAdminBimas(activeMode);
  const isRohaniwanRoute = pathname.startsWith('/admin/kebimasislaman/rohaniwan');
  const isLayananSimasRoute = pathname.startsWith('/admin/kebimasislaman/layanan-simas');
  const isLaporanRoute = pathname.startsWith('/admin/kebimasislaman/laporan');
  const isMajelisTaklimRoute = pathname.startsWith('/admin/kebimasislaman/majelis-taklim');
  const isPengukuranKiblatRoute = pathname.startsWith('/admin/kebimasislaman/pengukuran-kiblat');
  const isOrmasRoute = pathname.startsWith('/admin/kebimasislaman/ormas-islam');
  const isKonflikRoute = pathname.startsWith('/admin/kebimasislaman/deteksi-konflik');
  const isPahamRoute = pathname.startsWith('/admin/kebimasislaman/paham-aliran');
  const isMasjidRoute =
    pathname.startsWith('/admin/kebimasislaman') &&
    !isRohaniwanRoute &&
    !isLayananSimasRoute &&
    !isLaporanRoute &&
    !isMajelisTaklimRoute &&
    !isPengukuranKiblatRoute &&
    !isOrmasRoute &&
    !isKonflikRoute &&
    !isPahamRoute;

  if (!canManageMasjid) return null;

  return (
    <CollapsibleMenu
      title="Data Kebimasislaman"
      icon={<BookOpen className="w-4 h-4" />}
      open={openMenus.dataKebimasislaman}
      onToggle={() => toggleMenu('dataKebimasislaman')}
      pathname={pathname}
    >
      <button
        type="button"
        onClick={() => toggleMenu('masjidNested')}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isMasjidRoute || isLayananSimasRoute
            ? 'bg-emerald-900/70 text-white'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Masjid & Mushalla</span>
        <span className={`text-[9px] transition-transform ${openMenus.masjidNested ? 'rotate-180' : ''}`}>
          ▼
        </span>
      </button>

      {openMenus.masjidNested && (
        <div className="ml-3 pl-3 border-l border-emerald-700/60 space-y-1">
          {MASJID_NESTED_MENUS.map((sub) => {
            const isActive = isMasjidRoute && activeSubMenu === sub.key;
            return (
              <Link
                key={sub.key}
                href={`/admin/kebimasislaman?menu=${sub.key}`}
                onClick={() => handleSelectNestedMenu(sub.key, onItemClick)}
                className={`block px-2.5 py-1.5 rounded-lg text-[11px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-bold shadow-sm'
                    : 'text-emerald-300/80 hover:bg-emerald-800/40 hover:text-white'
                }`}
              >
                ◦ {sub.label}
              </Link>
            );
          })}

          <Link
            href="/admin/kebimasislaman/pengukuran-kiblat"
            onClick={() => onItemClick?.()}
            className={`block px-2.5 py-1.5 rounded-lg text-[11px] transition ${
              isPengukuranKiblatRoute
                ? 'bg-emerald-600 text-white font-bold shadow-sm'
                : 'text-emerald-300/80 hover:bg-emerald-800/40 hover:text-white'
            }`}
          >
            ◦ Permohonan Pengukuran Kiblat
          </Link>

          <Link
            href="/admin/kebimasislaman/layanan-simas"
            onClick={() => onItemClick?.()}
            className={`block px-2.5 py-1.5 rounded-lg text-[11px] transition ${
              isLayananSimasRoute
                ? 'bg-emerald-600 text-white font-bold shadow-sm'
                : 'text-emerald-300/80 hover:bg-emerald-800/40 hover:text-white'
            }`}
          >
            ◦ Surat Keterangan & Rekomendasi
          </Link>
        </div>
      )}

      <Link
        href="/admin/kebimasislaman/majelis-taklim"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isMajelisTaklimRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Majelis Taklim & SKT</span>
      </Link>

      <Link
        href="/admin/kebimasislaman/rohaniwan"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isRohaniwanRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Layanan Rohaniwan & Pembaca Doa</span>
      </Link>

      <Link
        href="/admin/kebimasislaman/ormas-islam"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isOrmasRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Ormas Keagamaan Islam</span>
      </Link>

      <Link
        href="/admin/kebimasislaman/deteksi-konflik"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isKonflikRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Deteksi Dini Konflik</span>
      </Link>

      <Link
        href="/admin/kebimasislaman/paham-aliran"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isPahamRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Paham & Aliran Keagamaan</span>
      </Link>

      <Link
        href="/admin/kebimasislaman/laporan"
        onClick={() => onItemClick?.()}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
          isLaporanRoute
            ? 'bg-emerald-600 text-white font-bold shadow-sm'
            : 'text-emerald-200/90 hover:bg-emerald-800/40 hover:text-white'
        }`}
      >
        <span>• Rekap & Laporan Periodik</span>
      </Link>
    </CollapsibleMenu>
  );
}