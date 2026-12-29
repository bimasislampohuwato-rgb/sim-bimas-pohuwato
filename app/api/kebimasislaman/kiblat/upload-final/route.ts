import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdminBimas } from '@/lib/auth/api-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

const BUCKET_NAME = 'sertifikat-kiblat-final';
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

async function ensureBucketExists() {
  const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
  if (error) return;
  const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_PDF_BYTES,
      allowedMimeTypes: ['application/pdf'],
    });
  }
}

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAdminBimas();
  if ('response' in auth) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'File PDF tidak ditemukan.' },
        { status: 400 }
      );
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { success: false, error: 'Format file harus PDF hasil TTE BSrE.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran file PDF maksimal 10 MB.' },
        { status: 400 }
      );
    }

    await ensureBucketExists();

    const safeName = sanitizeFileName(file.name || 'sertifikat_tte.pdf');
    const filePath = `final/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { success: false, error: `Upload gagal: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = supabaseAdmin.storage.from(BUCKET_NAME).getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      url: pub.publicUrl,
      name: file.name,
      path: filePath,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal mengunggah PDF final.' },
      { status: 500 }
    );
  }
}
