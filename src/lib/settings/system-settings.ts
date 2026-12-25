export const SYSTEM_SETTING_KEYS = {
  SHOW_IMPORT_EXCEL: 'show_import_excel',
  IDLE_TIMEOUT_MINUTES: 'idle_timeout_minutes',
  MAINTENANCE_MODE: 'maintenance_mode',
  MAINTENANCE_MESSAGE: 'maintenance_message',
  AUDIT_LOG_ENTRIES: 'audit_log_entries',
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
  maintenanceMessage: string;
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

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Sistem Informasi Manajemen Bimas Islam sedang dalam proses pemeliharaan dan pembaruan layanan. Silakan coba beberapa saat lagi.';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  showImportExcel: true,
  idleTimeoutMinutes: 30,
  maintenanceMode: false,
  maintenanceMessage: DEFAULT_MAINTENANCE_MESSAGE,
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
    maintenanceMessage:
      map.get(SYSTEM_SETTING_KEYS.MAINTENANCE_MESSAGE)?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
  };
}
