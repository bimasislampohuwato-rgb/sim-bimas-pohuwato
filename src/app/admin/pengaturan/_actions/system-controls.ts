'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerSuperAdmin } from '@/lib/auth/api-auth';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  DEFAULT_MAINTENANCE_TITLE,
  DEFAULT_SYSTEM_SETTINGS,
  MAX_AUDIT_LOG_ENTRIES,
  SYSTEM_SETTING_KEYS,
  mapRowsToSystemSettings,
  parseAuditLogs,
  type AllowedIdleTimeout,
  type AuditLogEntry,
  type SystemSettings,
} from '@/lib/settings/system-settings';

export interface CleanupCounts {
  ptspTotal: number;
  ptspUjiCoba: number;
  kebimasDataLainTotal: number;
  auditLogTotal: number;
}

export interface SystemControlPayload {
  settings: SystemSettings;
  auditLogs: AuditLogEntry[];
  counts: CleanupCounts;
}

const ALL_SETTING_KEYS = [
  SYSTEM_SETTING_KEYS.SHOW_IMPORT_EXCEL,
  SYSTEM_SETTING_KEYS.IDLE_TIMEOUT_MINUTES,
  SYSTEM_SETTING_KEYS.MAINTENANCE_MODE,
  SYSTEM_SETTING_KEYS.MAINTENANCE_TITLE,
  SYSTEM_SETTING_KEYS.MAINTENANCE_MESSAGE,
  SYSTEM_SETTING_KEYS.MAINTENANCE_START,
  SYSTEM_SETTING_KEYS.MAINTENANCE_END,
  SYSTEM_SETTING_KEYS.MAINTENANCE_CONTACT,
  SYSTEM_SETTING_KEYS.MAINTENANCE_AUTO_REOPEN,
  SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_AT,
  SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_BY,
  SYSTEM_SETTING_KEYS.LOGO_BIMAS_URL,
];

export async function recordAuditLog(params: {
  actorEmail: string;
  actorRole: string;
  action: string;
  category: AuditLogEntry['category'];
  details: string;
}): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from('app_settings')
      .select('value_text')
      .eq('key_name', SYSTEM_SETTING_KEYS.AUDIT_LOG_ENTRIES)
      .single();

    const current = parseAuditLogs(data?.value_text);
    const nextEntry: AuditLogEntry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      category: params.category,
      details: params.details,
    };

    const trimmed = [nextEntry, ...current].slice(0, MAX_AUDIT_LOG_ENTRIES);
    await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          key_name: SYSTEM_SETTING_KEYS.AUDIT_LOG_ENTRIES,
          value_text: JSON.stringify(trimmed),
        },
        { onConflict: 'key_name' }
      );
  } catch (err) {
    console.error('Gagal mencatat audit log:', err);
  }
}

export async function getPublicRuntimeSettings(): Promise<SystemSettings> {
  try {
    const { data } = await supabaseAdmin
      .from('app_settings')
      .select('key_name, value_text')
      .in('key_name', ALL_SETTING_KEYS);

    return mapRowsToSystemSettings(data);
  } catch {
    return DEFAULT_SYSTEM_SETTINGS;
  }
}

export async function getSystemControlSettings(): Promise<{
  data: SystemControlPayload | null;
  error: string | null;
}> {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { data: null, error: auth.error };

  try {
    const [settingsRes, ptspTotalRes, ptspUjiRes, kebimasLainRes] = await Promise.all([
      supabaseAdmin
        .from('app_settings')
        .select('key_name, value_text')
        .in('key_name', [...ALL_SETTING_KEYS, SYSTEM_SETTING_KEYS.AUDIT_LOG_ENTRIES]),
      supabaseAdmin.from('ptsp_permohonan').select('id', { count: 'exact', head: true }),
      supabaseAdmin
        .from('ptsp_permohonan')
        .select('id', { count: 'exact', head: true })
        .or('nama_pemohon.ilike.%uji coba%,nama_pemohon.ilike.%test%,keterangan_permohonan.ilike.%uji coba%,keterangan_permohonan.ilike.%test%'),
      supabaseAdmin.from('kebimas_data_lain').select('id', { count: 'exact', head: true }),
    ]);

    const rows = settingsRes.data || [];
    const settings = mapRowsToSystemSettings(rows);
    const auditRow = rows.find((r) => r.key_name === SYSTEM_SETTING_KEYS.AUDIT_LOG_ENTRIES);
    const auditLogs = parseAuditLogs(auditRow?.value_text);

    return {
      data: {
        settings,
        auditLogs,
        counts: {
          ptspTotal: ptspTotalRes.count ?? 0,
          ptspUjiCoba: ptspUjiRes.count ?? 0,
          kebimasDataLainTotal: kebimasLainRes.count ?? 0,
          auditLogTotal: auditLogs.length,
        },
      },
      error: null,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memuat pengaturan sistem.';
    return { data: null, error: message };
  }
}

export async function saveSystemControlSettings(input: {
  showImportExcel: boolean;
  idleTimeoutMinutes: AllowedIdleTimeout;
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceStart: string;
  maintenanceEnd: string;
  maintenanceContact: string;
  maintenanceAutoReopen: boolean;
}): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const nowIso = new Date().toISOString();
    const actorLabel = auth.user.email || auth.user.id;

    const entries = [
      { key_name: SYSTEM_SETTING_KEYS.SHOW_IMPORT_EXCEL, value_text: String(Boolean(input.showImportExcel)) },
      { key_name: SYSTEM_SETTING_KEYS.IDLE_TIMEOUT_MINUTES, value_text: String(Number(input.idleTimeoutMinutes) || 0) },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_MODE, value_text: String(Boolean(input.maintenanceMode)) },
      {
        key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_TITLE,
        value_text: input.maintenanceTitle.trim() || DEFAULT_MAINTENANCE_TITLE,
      },
      {
        key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_MESSAGE,
        value_text: input.maintenanceMessage.trim() || DEFAULT_MAINTENANCE_MESSAGE,
      },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_START, value_text: input.maintenanceStart.trim() },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_END, value_text: input.maintenanceEnd.trim() },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_CONTACT, value_text: input.maintenanceContact.trim() },
      {
        key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_AUTO_REOPEN,
        value_text: String(Boolean(input.maintenanceAutoReopen)),
      },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_AT, value_text: nowIso },
      { key_name: SYSTEM_SETTING_KEYS.MAINTENANCE_UPDATED_BY, value_text: actorLabel },
    ];

    const { error } = await supabaseAdmin
      .from('app_settings')
      .upsert(entries, { onConflict: 'key_name' });

    if (error) return { success: false, error: error.message };

    await recordAuditLog({
      actorEmail: actorLabel,
      actorRole: auth.user.role || 'super_admin',
      action: 'Memperbarui Pengaturan Sistem',
      category: 'SETTINGS',
      details: `Import Excel: ${input.showImportExcel ? 'Tampil' : 'Sembunyi'} | Auto-Logout: ${input.idleTimeoutMinutes} mnt | Maintenance: ${input.maintenanceMode ? 'AKTIF' : 'Nonaktif'}`,
    });

    revalidatePath('/admin/pengaturan');
    revalidatePath('/pegawai');
    revalidatePath('/admin/kebimasislaman');
    revalidatePath('/maintenance');

    return { success: true, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sistem.';
    return { success: false, error: message };
  }
}

export async function clearAuditLogEntries(): Promise<{ success: boolean; error: string | null }> {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const fresh: AuditLogEntry[] = [
      {
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        actorEmail: auth.user.email || auth.user.id,
        actorRole: auth.user.role || 'super_admin',
        action: 'Membersihkan Audit Log',
        category: 'SECURITY',
        details: 'Riwayat aktivitas sebelumnya dibersihkan oleh Super Admin.',
      },
    ];

    const { error } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          key_name: SYSTEM_SETTING_KEYS.AUDIT_LOG_ENTRIES,
          value_text: JSON.stringify(fresh),
        },
        { onConflict: 'key_name' }
      );

    if (error) return { success: false, error: error.message };
    revalidatePath('/admin/pengaturan');
    return { success: true, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membersihkan audit log.';
    return { success: false, error: message };
  }
}

export type CleanupTarget = 'ptsp_uji_coba' | 'ptsp_semua' | 'kebimas_data_lain';

export async function cleanupTestData(params: {
  target: CleanupTarget;
  confirmationText: string;
}): Promise<{ success: boolean; deletedCount?: number; error: string | null }> {
  const auth = await requireServerSuperAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  if (params.confirmationText.trim() !== 'HAPUS') {
    return { success: false, error: 'Konfirmasi gagal. Ketik kata HAPUS dengan huruf kapital.' };
  }

  try {
    let deletedCount = 0;

    if (params.target === 'ptsp_uji_coba') {
      const { data, error } = await supabaseAdmin
        .from('ptsp_permohonan')
        .delete()
        .or('nama_pemohon.ilike.%uji coba%,nama_pemohon.ilike.%test%,keterangan_permohonan.ilike.%uji coba%,keterangan_permohonan.ilike.%test%')
        .select('id');
      if (error) return { success: false, error: error.message };
      deletedCount = data?.length ?? 0;
    } else if (params.target === 'ptsp_semua') {
      const { data, error } = await supabaseAdmin
        .from('ptsp_permohonan')
        .delete()
        .neq('id', '')
        .select('id');
      if (error) return { success: false, error: error.message };
      deletedCount = data?.length ?? 0;
    } else if (params.target === 'kebimas_data_lain') {
      const { data, error } = await supabaseAdmin
        .from('kebimas_data_lain')
        .delete()
        .neq('id', '')
        .select('id');
      if (error) return { success: false, error: error.message };
      deletedCount = data?.length ?? 0;
    } else {
      return { success: false, error: 'Target pembersihan tidak valid.' };
    }

    await recordAuditLog({
      actorEmail: auth.user.email || auth.user.id,
      actorRole: auth.user.role || 'super_admin',
      action: 'Pembersihan Data Uji Coba',
      category: 'CLEANUP',
      details: `Target: ${params.target} | Jumlah terhapus: ${deletedCount} baris`,
    });

    revalidatePath('/admin/pengaturan');
    revalidatePath('/admin/ptsp');
    revalidatePath('/admin/kebimasislaman');

    return { success: true, deletedCount, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membersihkan data uji coba.';
    return { success: false, error: message };
  }
}
