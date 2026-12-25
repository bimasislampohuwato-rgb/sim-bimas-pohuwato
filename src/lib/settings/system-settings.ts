export const SYSTEM_SETTING_KEYS = {
  SHOW_IMPORT_EXCEL: 'show_import_excel',
  IDLE_TIMEOUT_MINUTES: 'idle_timeout_minutes',
  MAINTENANCE_MODE: 'maintenance_mode',
  MAINTENANCE_TITLE: 'maintenance_title',
  MAINTENANCE_MESSAGE: 'maintenance_message',
  MAINTENANCE_START: 'maintenance_start',
  MAINTENANCE_END: 'maintenance_end',
  MAINTENANCE_CONTACT: 'maintenance_contact',
  MAINTENANCE_AUTO_REOPEN: 'maintenance_auto_reopen',
  MAINTENANCE_UPDATED_AT: 'maintenance_updated_at',
  MAINTENANCE_UPDATED_BY: 'maintenance_updated_by',
  AUDIT_LOG_ENTRIES: 'audit_log_entries',
  LOGO_BIMAS_URL: 'logo_bimas_url',
} as const;

export const IDLE_TIMEOUT_OPTIONS = [
  { value: 0, label: 'Nonaktif (Tidak Auto-Logout)' },
  { value: 15, label: '15 Menit' },
  { value: 30, label: '30 Menit (Disarankan)' },
  { value: 60, label: '60 Menit (1 Jam)' },
  { value: 120, label: '120 Menit (2 Jam)' },
] as const;

export type AllowedIdleTimeout = (typeof IDLE_TIMEOUT_OPTIONS)[number]['value'];

export interface SystemSettings {
  showImportExcel: boolean;
  idleTimeoutMinutes: AllowedIdleTimeout;
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceStart: string;
  maintenanceEnd: string;
  maintenanceContact: string;
  maintenanceAutoReopen: boolean;
  maintenanceUpdatedAt: string;
  maintenanceUpdatedBy: string;
  logoUrl: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  category: 'SETTINGS' | 'USER_MGMT' | 'CLEANUP' | 'SECURITY';
  details: string;
}

export const DEFAULT_MAINTENANCE_TITLE = 'Pemeliharaan & Pembaruan Sistem';

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Mohon maaf atas ketidaknyamanannya. Saat ini aplikasi sedang dalam proses pembaruan dan pemeliharaan sistem untuk meningkatkan kualitas layanan. Selama proses berlangsung, akses layanan ditutup sementara. Silakan kembali mengakses aplikasi setelah jadwal pemeliharaan selesai.';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  showImportExcel: true,
  idleTimeoutMinutes: 30,
  maintenanceMode: false,
  maintenanceTitle: DEFAULT_MAINTENANCE_TITLE,
  maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
  maintenanceStart: '',
  maintenanceEnd: '',
  maintenanceContact: '',
  maintenanceAutoReopen: true,
  maintenanceUpdatedAt: '',
  maintenanceUpdatedBy: '',
  logoUrl: '',
};

export const MAX_AUDIT_LOG_ENTRIES = 200;

export function parseBooleanSetting(raw: string | null | undefined, fallback: boolean): boolean {
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  return fallback;
}

export function parseIdleTimeout(raw: string | null | undefined): AllowedIdleTimeout {
  const num = Number(raw);
  const valid = IDLE_TIMEOUT_OPTIONS.some((opt) => opt.value === num);
  return valid ? (num as AllowedIdleTimeout) : DEFAULT_SYSTEM_SETTINGS.idleTimeoutMinutes;
}

export function parseAuditLogs(raw: string | null | undefined): AuditLogEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AuditLogEntry =>
        Boolean(item && typeof item === 'object' && typeof item.action === 'string' && typeof item.timestamp === 'string')
    );
  } catch {
    return [];
  }
}

export function formatWitaSchedule(localDateTime: string | null | undefined): string {
  if (!localDateTime || !localDateTime.trim()) return 'Belum dijadwalkan';
  try {
    const normalized = localDateTime.trim();
    const hasOffset = /[Z+-]\d{2}:?\d{2}$/.test(normalized) || normalized.endsWith('Z');
    const date = new Date(hasOffset ? normalized : `${normalized}:00+08:00`);
    if (Number.isNaN(date.getTime())) return normalized;
    const tanggal = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Makassar',
    }).format(date);
    const jam = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Makassar',
    })
      .format(date)
      .replace('.', ':');
    return `${tanggal} — Pukul ${jam} WITA`;
  } catch {
    return localDateTime;
  }
}

export function isMaintenanceEffectivelyActive(settings: {
  maintenanceMode: boolean;
  maintenanceAutoReopen: boolean;
  maintenanceEnd: string;
}): boolean {
  if (!settings.maintenanceMode) return false;
  if (settings.maintenanceAutoReopen && settings.maintenanceEnd) {
    const hasOffset =
      /[Z+-]\d{2}:?\d{2}$/.test(settings.maintenanceEnd) || settings.maintenanceEnd.endsWith('Z');
    const endDate = new Date(
      hasOffset ? settings.maintenanceEnd : `${settings.maintenanceEnd}:00+08:00`
    );
    if (!Number.isNaN(endDate.getTime()) && Date.now() >= endDate.getTime()) {
      return false;
    }
  }
  return true;
}

export function mapRowsToSystemSettings(
  rows: Array<{ key_name?: string | null; value_text?: string | null }> | null | undefined
): SystemSettings {
  const map = new Map<string, string>();
  for (const row of rows || []) {
    if (row.key_name && typeof row.value_text === 'string') {
      map.set(row.key_name, row.value_text);
    }
  }

  return {
    showImportExcel: parseBooleanSetting(
      map.get(SYSTEM_SETTING_KEYS.SHOW_IMPORT_EXCEL),
      DEFAULT_SYSTEM_SETTINGS.showImportExcel
    ),
    idleTimeoutMinutes: parseIdleTimeout(map.get(SYSTEM_SETTING_KEYS.IDLE_TIMEOUT_MINUTES)),
    maintenanceMode: parseBooleanSetting(
      map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_MODE),
      DEFAULT_SYSTEM_SETTINGS.maintenanceMode
    ),
    maintenanceTitle:
      map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_TITLE)?.trim() || DEFAULT_MAINTENANCE_TITLE,
    maintenanceMessage:
      map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_MESSAGE)?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
    maintenanceStart: map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_START)?.trim() || '',
    maintenanceEnd: map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_END)?.trim() || '',
    maintenanceContact: map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_CONTACT)?.trim() || '',
    maintenanceAutoReopen: parseBooleanSetting(
      map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_AUTO_REOPEN),
      DEFAULT_SYSTEM_SETTINGS.maintenanceAutoReopen
    ),
    maintenanceUpdatedAt: map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_AT)?.trim() || '',
    maintenanceUpdatedBy: map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_BY)?.trim() || '',
    logoUrl: map.get(SYSTEM_SETTING_KEYS.LOGO_BIMAS_URL)?.trim() || '',
  };
}
