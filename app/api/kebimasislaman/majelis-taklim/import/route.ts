import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdminBimas } from '@/lib/auth/api-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

function cleanStr(val: any): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === '-' || s === '0') return null;
  return s;
}

function cleanInt(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = parseInt(String(val).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

function cleanCoord(val: any, min: number, max: number): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = parseFloat(String(val).replace(',', '.').trim());
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function normalizeKabupaten(val: any): string {
  const s = String(val || '').trim();
  if (!s) return 'KAB. POHUWATO';
  if (/pahuwato/i.test(s)) return s.replace(/pahuwato/gi, 'POHUWATO');
  return s;
}

function normalizeSimpenaisUrl(fullUrl: any, rawPath: any, kind: 'sk' | 'foto'): string | null {
  const u = String(fullUrl || '').trim();
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  const p = String(rawPath || '').trim();
  if (!p) return null;
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  const route = kind === 'sk' ? 'sk_pengurus' : 'foto_kegiatan';
  return `https://simpenais.kemenag.go.id/ormas/${route}?path=${encodeURIComponent(p)}`;
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAdminBimas();
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Tidak ada baris data yang valid untuk diimpor.' },
        { status: 400 }
      );
    }

    const dedupMap = new Map<string, Record<string, any>>();
    let skipped = 0;

    for (const r of rows) {
      const nomorSkt = String(r.nomor_skt || '').trim();
      const nama = String(r.nama_majelis_taklim || '').trim();
      if (!nomorSkt || !nama) {
        skipped += 1;
        continue;
      }

      const skUrl = normalizeSimpenaisUrl(r.sk_pengurus_full_url, r.sk_pengurus_raw, 'sk');
      const fotoUrl = normalizeSimpenaisUrl(r.foto_kegiatan_full_url, r.foto_kegiatan_raw, 'foto');

      dedupMap.set(nomorSkt, {
        no_urut: cleanInt(r.no_urut),
        nomor_skt: nomorSkt,
        nama_majelis_taklim: nama,
        ketua_pimpinan: cleanStr(r.ketua_pimpinan),
        tahun_berdiri: cleanInt(r.tahun_berdiri),
        provinsi: cleanStr(r.provinsi) || 'GORONTALO',
        kabupaten_kota: normalizeKabupaten(r.kabupaten_kota),
        kecamatan: cleanStr(r.kecamatan),
        kelurahan: cleanStr(r.kelurahan),
        alamat: cleanStr(r.alamat),
        latitude: cleanCoord(r.latitude, -90, 90),
        longitude: cleanCoord(r.longitude, -180, 180),
        telepon_pengurus: cleanStr(r.telepon_pengurus),
        telepon_lembaga: cleanStr(r.telepon_lembaga),
        email: cleanStr(r.email),
        jumlah_jamaah: cleanStr(r.jumlah_jamaah),
        jumlah_jamaah_fix: cleanInt(r.jumlah_jamaah_fix),
        jamaah_usia: cleanStr(r.jamaah_usia),
        jamaah_kelamin: cleanStr(r.jamaah_kelamin),
        jamaah_khusus: cleanStr(r.jamaah_khusus),
        waktu_belajar: cleanStr(r.waktu_belajar),
        frekuensi_belajar: cleanStr(r.frekuensi_belajar),
        kegiatan: cleanStr(r.kegiatan),
        kegiatan_unggulan: cleanStr(r.kegiatan_unggulan),
        materi_kajian: cleanStr(r.materi_kajian),
        rujukan_materi: cleanStr(r.rujukan_materi),
        penyelenggara: cleanStr(r.penyelenggara),
        sarana_belajar: cleanStr(r.sarana_belajar),
        fasilitas: typeof r.fasilitas === 'string' ? r.fasilitas.trim() || null : null,
        afiliasi: cleanStr(r.afiliasi),
        no_akte_notaris: cleanStr(r.no_akte_notaris),
        jumlah_pengurus: cleanInt(r.jumlah_pengurus) ?? 0,
        jumlah_pengajar_angka: cleanInt(r.jumlah_pengajar_angka),
        website: cleanStr(r.website),
        instagram: cleanStr(r.instagram),
        facebook: cleanStr(r.facebook),
        twitter: cleanStr(r.twitter),
        youtube: cleanStr(r.youtube),
        tiktok: cleanStr(r.tiktok),
        sk_pengurus_url: skUrl,
        foto_kegiatan_url: fotoUrl,
        updated_at: new Date().toISOString(),
      });
    }

    const payload = Array.from(dedupMap.values());
    if (payload.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Tidak ada baris dengan Nomor SKT dan Nama Majelis Taklim yang valid.',
        },
        { status: 400 }
      );
    }

    const BATCH_SIZE = 100;
    let processed = 0;

    for (let i = 0; i < payload.length; i += BATCH_SIZE) {
      const batch = payload.slice(i, i + BATCH_SIZE);
      const { error } = await supabaseAdmin
        .from('majelis_taklim')
        .upsert(batch, { onConflict: 'nomor_skt' });

      if (error) {
        return NextResponse.json(
          { success: false, error: `Gagal mengimpor batch data: ${error.message}` },
          { status: 500 }
        );
      }
      processed += batch.length;
    }

    return NextResponse.json({
      success: true,
      count: processed,
      skipped,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal mengimpor data Majelis Taklim.' },
      { status: 500 }
    );
  }
}
