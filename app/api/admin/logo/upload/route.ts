import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth/api-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

const BUCKET_NAME = 'media_sim';
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

async function ensureBucketExists() {
  const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
  if (error) return;
  const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_LOGO_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_TYPES),
    });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAdmin();
  if ('response' in auth) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'File logo tidak ditemukan.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Format logo harus PNG, JPG, WebP, atau SVG.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_LOGO_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran file logo maksimal 2 MB.' },
        { status: 400 }
      );
    }

    await ensureBucketExists();

    const extRaw = file.name.split('.').pop()?.toLowerCase() || 'png';
    const fileExt = ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(extRaw) ? extRaw : 'png';
    const filePath = `instansi/logo_bimas_${Date.now()}.${fileExt}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        { success: false, error: `Gagal upload logo: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = supabaseAdmin.storage.from(BUCKET_NAME).getPublicUrl(filePath);
    const finalLogoUrl = `${pub.publicUrl}?t=${Date.now()}`;

    const { error: dbError } = await supabaseAdmin
      .from('app_settings')
      .upsert(
        {
          key_name: 'logo_bimas_url',
          value_text: finalLogoUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key_name' }
      );

    if (dbError) {
      return NextResponse.json(
        { success: false, error: `Gagal menyimpan URL logo: ${dbError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, url: finalLogoUrl });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal mengunggah logo.' },
      { status: 500 }
    );
  }
}
