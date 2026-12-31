import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth/api-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

const BUCKET_NAME = 'layanan-pengukuran-kiblat';
const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

async function ensureBucketExists() {
  const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
  if (error) return;
  const exists = (buckets || []).some((b) => b.name === BUCKET_NAME);
  if (!exists) {
    await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_DOC_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_TYPES),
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
  const auth = await requireApiAdmin();
  if ('response' in auth) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const folderRaw = String(formData.get('folder') || 'permohonan').trim();
    const allowedFolders = new Set(['permohonan', 'persyaratan', 'foto-ukur', 'sertifikat-final']);
    const folder = allowedFolders.has(folderRaw) ? folderRaw : 'permohonan';

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'File tidak ditemukan dalam permintaan.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Format file harus PDF, JPG, PNG, atau WEBP.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_DOC_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran file terlalu besar. Maksimal 10 MB.' },
        { status: 400 }
      );
    }

    await ensureBucketExists();

    const safeName = sanitizeFileName(file.name || 'berkas_kiblat');
    const filePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(filePath, bytes, {
        contentType: file.type,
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
      { success: false, error: err?.message || 'Gagal mengunggah berkas.' },
      { status: 500 }
    );
  }
}
