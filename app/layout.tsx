import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { DialogProvider } from '@/components/ui/DialogProvider';
import { SystemSettingsProvider } from '@/components/providers/SystemSettingsProvider';
import { getPublicRuntimeSettings } from '@/app/admin/pengaturan/_actions/system-controls';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export async function generateMetadata(): Promise<Metadata> {
  'use cache';
  cacheLife('minutes');
  const settings = await getPublicRuntimeSettings();
  const logoUrl = settings.logoUrl;

  return {
    title: {
      default: 'SIM Bimas Islam - Kemenag Kab. Pohuwato',
      template: '%s | SIM Bimas Islam',
    },
    description: 'Sistem Informasi Manajemen Bimas Islam - Kantor Kementerian Agama Kabupaten Pohuwato',
    keywords: ['SIM Bimas Islam', 'Kemenag Pohuwato', 'Kepegawaian', 'PTSP', 'Kebimasislaman'],
    icons: logoUrl
      ? {
          icon: logoUrl,
          shortcut: logoUrl,
          apple: logoUrl,
        }
      : undefined,
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <DialogProvider>
          <SystemSettingsProvider>{children}</SystemSettingsProvider>
        </DialogProvider>
      </body>
    </html>
  );
}
