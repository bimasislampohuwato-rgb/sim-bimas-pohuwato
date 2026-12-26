'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import { revalidatePath } from 'next/cache';
import type { ProfilKantorData } from '@/components/master-data/types';

export async function getProfilKantorRecords(): Promise<{
  data: Record<string, unknown>[];
  error: string | null;
}> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { data: [], error: auth.error };

  try {
    const { data, error } = await supabaseAdmin
      .from('profil_kantor')
      .select('*')
      .limit(100);

    if (error) return { data: [], error: error.message };
    return { data: (data || []) as Record<string, unknown>[], error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memuat profil kantor.';
    return { data: [], error: message };
  }
}

export async function saveProfilKantorRecord(
  payload: ProfilKantorData,
  id?: string | null,
  settingsKey?: string
): Promise<{ success: boolean; data?: ProfilKantorData | null; error?: string | null }> {
  const auth = await requireServerAdmin();
  if ('error' in auth) return { success: false, error: auth.error };

  try {
    const nowIso = new Date().toISOString();
    const { id: _ignoredId, created_at: _ignoredCreatedAt, ...cleanPayload } =
      payload as ProfilKantorData & { id?: string; created_at?: string };
    void _ignoredId;
    void _ignoredCreatedAt;

    let savedRecord: ProfilKantorData | null = null;

    if (id) {
      const { data, error } = await supabaseAdmin
        .from('profil_kantor')
        .update({ ...cleanPayload, updated_at: nowIso })
        .eq('id', id)
        .select()
        .single();
      if (error) return { success: false, error: error.message };
      savedRecord = data as ProfilKantorData;
    } else {
      // Cek dulu apakah unit_key sudah ada agar tidak terkena duplicate key constraint
      const existingCheck = cleanPayload.unit_key
        ? await supabaseAdmin
            .from('profil_kantor')
            .select('id')
            .eq('unit_key', cleanPayload.unit_key)
            .maybeSingle()
        : { data: null };

      if (existingCheck.data?.id) {
        const { data, error } = await supabaseAdmin
          .from('profil_kantor')
          .update({ ...cleanPayload, updated_at: nowIso })
          .eq('id', existingCheck.data.id)
          .select()
          .single();
        if (error) return { success: false, error: error.message };
        savedRecord = data as ProfilKantorData;
      } else {
        const newId =
          typeof globalThis.crypto !== 'undefined' && globalThis.crypto.randomUUID
            ? globalThis.crypto.randomUUID()
            : 'pk_' + Date.now();
        const { data, error } = await supabaseAdmin
          .from('profil_kantor')
          .insert([{ id: newId, ...cleanPayload, created_at: nowIso, updated_at: nowIso }])
          .select()
          .single();
        if (error) return { success: false, error: error.message };
        savedRecord = data as ProfilKantorData;
      }
    }

    if (settingsKey && savedRecord) {
      const { error: settingsError } = await supabaseAdmin
        .from('app_settings')
        .upsert(
          { key_name: settingsKey, value_text: JSON.stringify(savedRecord) },
          { onConflict: 'key_name' }
        );
      if (settingsError) return { success: false, error: settingsError.message };
    }

    revalidatePath('/admin/master');
    revalidatePath('/kua/profil');
    return { success: true, data: savedRecord, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menyimpan profil kantor.';
    return { success: false, error: message };
  }
}
