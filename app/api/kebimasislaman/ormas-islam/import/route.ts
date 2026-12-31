import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdminBimas } from '@/lib/auth/api-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

function cleanStr(val: any): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === '-') return null;
  return s;
}

function cleanInt(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = parseInt(String(val).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

function normalizeKab(val: any): string {
  const s = String(val || '').trim();
  if (!s) return 'KAB. POHUWATO';
  if (/pahuwato/i.test(s)) return s.replace(/pahuwato/gi, 'POHUWATO');
  return s;
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAdminBimas();
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Tidak ada baris data untuk diimpor.' },
        { status: 400 }
      );
    }

    const withNomor = new Map<string, Record<string, any>>();
    const withoutNomor: Array<Record<string, any>> = [];
    let skipped = 0;

    for (const r of rows) {
      const nama = cleanStr(r.nama_lembaga);
      if (!nama) {
        skipped += 1;
        continue;
      }
      const nomor = cleanStr(r.nomor);
      const item: Record<string, any> = {
        no_urut: cleanInt(r.no_urut),
        nomor,
        nama_lembaga: nama,
        bidang: cleanStr(r.bidang),
        nama_ketua: cleanStr(r.nama_ketua),
        pendidikan_ketua: cleanStr(r.pendidikan_ketua),
        afiliasi: cleanStr(r.afiliasi),
        tahun_berdiri: cleanInt(r.tahun_berdiri),
        kualifikasi_pendidikan_pengurus: cleanStr(r.kualifikasi_pendidikan_pengurus),
        latar_pendidikan_pengurus: cleanStr(r.latar_pendidikan_pengurus),
        jumlah_pengurus_l: cleanInt(r.jumlah_pengurus_l) ?? 0,
        jumlah_pengurus_p: cleanInt(r.jumlah_pengurus_p) ?? 0,
        sumber_dana: cleanStr(r.sumber_dana),
        struktur_organisasi: cleanStr(r.struktur_organisasi),
        izin_organisasi: cleanStr(r.izin_organisasi),
        no_akte_notaris: cleanStr(r.no_akte_notaris),
        instansi_mengeluarkan: cleanStr(r.instansi_mengeluarkan),
        rekening_bank: cleanStr(r.rekening_bank),
        nama_bank: cleanStr(r.nama_bank),
        no_rekening: cleanStr(r.no_rekening),
        provinsi: cleanStr(r.provinsi) || 'GORONTALO',
        kabupaten_kota: normalizeKab(r.kabupaten_kota),
        kecamatan: cleanStr(r.kecamatan),
        alamat: cleanStr(r.alamat),
        situasi: cleanStr(r.situasi),
        topografi: cleanStr(r.topografi),
        geografi: cleanStr(r.geografi),
        transportasi: cleanStr(r.transportasi),
        status_tanah: cleanStr(r.status_tanah),
        nomor_sertifikat: cleanStr(r.nomor_sertifikat),
        luas_tanah: cleanStr(r.luas_tanah),
        luas_bangunan: cleanStr(r.luas_bangunan),
        papan_tulis: cleanStr(r.papan_tulis),
        lemari_arsip: cleanStr(r.lemari_arsip),
        meja_kursi: cleanStr(r.meja_kursi),
        unit_komputer: cleanStr(r.unit_komputer),
        alas_tikar: cleanStr(r.alas_tikar),
        papan_nama: cleanStr(r.papan_nama),
        latar_belakang: cleanStr(r.latar_belakang),
        tujuan_berdiri: cleanStr(r.tujuan_berdiri),
        visi: cleanStr(r.visi),
        misi: cleanStr(r.misi),
        status_keaktifan: 'Aktif',
        created_by: auth.user.id,
        updated_at: new Date().toISOString(),
      };

      if (nomor) withNomor.set(nomor, item);
      else withoutNomor.push(item);
    }

    let count = 0;
    const upsertRows = Array.from(withNomor.values());
    for (let i = 0; i < upsertRows.length; i += 100) {
      const batch = upsertRows.slice(i, i + 100);
      const { error } = await supabaseAdmin
        .from('ormas_islam')
        .upsert(batch, { onConflict: 'nomor' });
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      count += batch.length;
    }

    for (let i = 0; i < withoutNomor.length; i += 100) {
      const batch = withoutNomor.slice(i, i + 100);
      const { error } = await supabaseAdmin.from('ormas_islam').insert(batch);
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      count += batch.length;
    }

    return NextResponse.json({ success: true, count, skipped });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal mengimpor data Ormas Islam.' },
      { status: 500 }
    );
  }
}
