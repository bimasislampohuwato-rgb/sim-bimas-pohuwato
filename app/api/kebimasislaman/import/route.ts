import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireApiAdmin } from '@/lib/auth/api-auth';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

const MAX_IMPORT_ROWS = 500;

const ALLOWED_FIELDS_BY_MODE: Record<string, { tableName: string; onConflict: string; fields: string[] }> = {
  masjid: {
    tableName: 'masjid_mushalla',
    onConflict: 'id_masjid_simas',
    fields: [
      'jenis_lembaga',
      'id_masjid_simas',
      'id_baru_simas',
      'nama_masjid',
      'provinsi',
      'kabupaten_kota',
      'kecamatan',
      'tipologi',
      'status_tanah',
      'alamat',
      'tahun_berdiri',
      'luas_tanah',
      'luas_bangunan',
      'telepon',
      'email',
      'latitude_simas',
      'longitude_simas',
      'sumber_data',
    ],
  },
  sdm_masjid: {
    tableName: 'masjid_sdm',
    onConflict: 'masjid_id',
    fields: [
      'masjid_id',
      'id_masjid_simas',
      'nama_masjid',
      'kecamatan',
      'jumlah_pengurus',
      'ketua_pengurus',
      'no_hp_ketua',
      'nama_sekretaris',
      'no_hp_sekretaris',
      'daftar_imam',
      'daftar_khatib',
      'daftar_muazin',
      'jumlah_remaja',
      'ketua_remaja',
      'kategori_jamaah',
    ],
  },
  arah_kiblat: {
    tableName: 'masjid_arah_kiblat',
    onConflict: 'masjid_id',
    fields: [
      'masjid_id',
      'id_masjid_simas',
      'nama_masjid',
      'kecamatan',
      'latitude',
      'lintang_utara',
      'longitude',
      'bujur_timur',
      'azimut_bangunan',
      'elevasi_tempat',
      'azimut_kiblat',
      'penyimpangan',
      'status_penyimpangan',
      'tanggal_pengukuran',
      'foto_kalibrasi_url',
      'catatan',
      'nomor_register',
      'kode_verifikasi',
      'status_verifikasi',
      'tanggal_terbit_sertifikat',
    ],
  },
  data_lain: {
    tableName: 'kebimas_data_lain',
    onConflict: 'nomor_tiket_ptsp',
    fields: [
      'nomor_tiket_ptsp',
      'kategori',
      'nama_objek',
      'kecamatan',
      'hasil_informasi',
      'tanggal_layanan',
      'sumber_data',
    ],
  },
};

function sanitizeRow(row: unknown, allowedFields: Set<string>): Record<string, unknown> | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const input = row as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};
  for (const key of Object.keys(input)) {
    if (allowedFields.has(key)) {
      cleaned[key] = input[key];
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const { mode, payloads } = body ?? {};

    if (typeof mode !== 'string' || !Array.isArray(payloads) || payloads.length === 0) {
      return NextResponse.json({ error: 'Parameter tidak valid' }, { status: 400 });
    }

    if (payloads.length > MAX_IMPORT_ROWS) {
      return NextResponse.json(
        { error: `Maksimal ${MAX_IMPORT_ROWS} baris per permintaan import.` },
        { status: 400 }
      );
    }

    const config = ALLOWED_FIELDS_BY_MODE[mode];
    if (!config) {
      return NextResponse.json({ error: 'Mode tidak dikenali' }, { status: 400 });
    }

    const allowedFields = new Set(config.fields);
    const sanitizedPayloads: Record<string, unknown>[] = [];
    for (let i = 0; i < payloads.length; i++) {
      const cleaned = sanitizeRow(payloads[i], allowedFields);
      if (!cleaned) {
        return NextResponse.json(
          { error: `Baris ke-${i + 1} tidak valid atau tidak memiliki kolom yang diizinkan.` },
          { status: 400 }
        );
      }
      sanitizedPayloads.push(cleaned);
    }

    if (mode === 'masjid') {
      // Pisahkan baris ber-ID SIMAS (upsert + dedup) dan tanpa ID SIMAS (insert)
      const withIdMap = new Map<string, Record<string, unknown>>();
      const withoutId: Record<string, unknown>[] = [];

      for (const row of sanitizedPayloads) {
        const rawId = typeof row.id_masjid_simas === 'string' ? row.id_masjid_simas.trim() : '';
        if (rawId) {
          withIdMap.set(rawId, { ...row, id_masjid_simas: rawId });
        } else {
          withoutId.push({ ...row, id_masjid_simas: null });
        }
      }

      const withIdRows = Array.from(withIdMap.values());
      if (withIdRows.length > 0) {
        const { error: upsertError } = await supabaseAdmin
          .from(config.tableName)
          .upsert(withIdRows, { onConflict: 'id_masjid_simas' });
        if (upsertError) {
          return NextResponse.json({ error: upsertError.message }, { status: 500 });
        }
      }
      if (withoutId.length > 0) {
        const { error: insertError } = await supabaseAdmin
          .from(config.tableName)
          .insert(withoutId);
        if (insertError) {
          return NextResponse.json({ error: insertError.message }, { status: 500 });
        }
      }

      revalidatePath('/admin/kebimasislaman');
      return NextResponse.json({
        success: true,
        importedCount: withIdRows.length + withoutId.length,
        deduplicatedCount: sanitizedPayloads.length - (withIdRows.length + withoutId.length),
      });
    }

    let error: Error | null = null;

    if (config.onConflict) {
      const { error: upsertError } = await supabaseAdmin
        .from(config.tableName)
        .upsert(sanitizedPayloads, { onConflict: config.onConflict });
      error = upsertError;
    } else {
      const { error: insertError } = await supabaseAdmin
        .from(config.tableName)
        .insert(sanitizedPayloads);
      error = insertError;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/admin/kebimasislaman');
    return NextResponse.json({ success: true, importedCount: sanitizedPayloads.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal import data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
