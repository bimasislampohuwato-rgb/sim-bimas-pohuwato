'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/lib/supabase/client';
import { useDialog } from '@/components/ui/DialogProvider';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SYSTEM_SETTING_KEYS,
  mapRowsToSystemSettings,
  type SystemSettings,
} from '@/lib/settings/system-settings';

interface SystemSettingsContextValue {
  settings: SystemSettings;
  refreshSettings: () => Promise<void>;
}

const SystemSettingsContext = createContext<SystemSettingsContextValue>({
  settings: DEFAULT_SYSTEM_SETTINGS,
  refreshSettings: async () => {},
});

const PUBLIC_UNMONITORED_PATHS = new Set(['/', '/login', '/maintenance', '/ptsp/tambah', '/ptsp/lacak']);

export function SystemSettingsProvider({ children }: { children: ReactNode }) {
  const { showToast } = useDialog();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const lastActivityRef = useRef<number>(0);
  const warnedRef = useRef<boolean>(false);

  const refreshSettings = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('app_settings')
        .select('key_name, value_text')
        .in('key_name', [
          SYSTEM_SETTING_KEYS.SHOW_IMPORT_EXCEL,
          SYSTEM_SETTING_KEYS.IDLE_TIMEOUT_MINUTES,
          SYSTEM_SETTING_KEYS.MAINTENANCE_MODE,
          SYSTEM_SETTING_KEYS.MAINTENANCE_MESSAGE,
        ]);

      if (data) {
        setSettings(mapRowsToSystemSettings(data));
      }
    } catch {
      // Keep default settings if network/RLS fails
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refreshSettings();
    });
    supabase.auth.getUser().then(({ data }) => {
      setIsAuthenticated(Boolean(data.user));
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session?.user));
      lastActivityRef.current = Date.now();
      warnedRef.current = false;
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [refreshSettings]);

  // Auto-Logout Sesi Login (Batas Waktu Tidak Aktif)
  useEffect(() => {
    const timeoutMinutes = settings.idleTimeoutMinutes;
    if (!isAuthenticated || timeoutMinutes <= 0) return;

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (PUBLIC_UNMONITORED_PATHS.has(currentPath)) return;

    const timeoutMs = timeoutMinutes * 60 * 1000;
    const warningMs = Math.max(0, timeoutMs - 60 * 1000);
    lastActivityRef.current = Date.now();
    warnedRef.current = false;

    const markActivity = () => {
      lastActivityRef.current = Date.now();
      warnedRef.current = false;
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, markActivity, { passive: true }));

    const interval = window.setInterval(async () => {
      const idleMs = Date.now() - lastActivityRef.current;

      if (warningMs > 0 && idleMs >= warningMs && idleMs < timeoutMs && !warnedRef.current) {
        warnedRef.current = true;
        showToast({
          variant: 'warning',
          title: 'Sesi Hampir Berakhir',
          message: 'Tidak ada aktivitas. Sesi akan keluar otomatis dalam 1 menit jika tidak ada interaksi.',
          durationMs: 10000,
        });
      }

      if (idleMs >= timeoutMs) {
        window.clearInterval(interval);
        localStorage.removeItem('active_mode');
        await supabase.auth.signOut();
        window.location.href = '/login?alasan=idle';
      }
    }, 15000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActivity));
      window.clearInterval(interval);
    };
  }, [isAuthenticated, settings.idleTimeoutMinutes, showToast]);

  return (
    <SystemSettingsContext.Provider value={{ settings, refreshSettings }}>
      {children}
    </SystemSettingsContext.Provider>
  );
}

export function useSystemSettings() {
  return useContext(SystemSettingsContext);
}
