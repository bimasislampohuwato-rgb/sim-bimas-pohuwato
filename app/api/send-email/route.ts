import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { requireApiAdmin } from '@/lib/auth/api-auth';
import { buildPtspEmailContent } from '@/lib/email/ptsp-email';

const smtpPort = Number(process.env.SMTP_PORT) || 465;
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: smtpPort,
  secure: smtpPort === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const {
      to,
      namaPemohon,
      nomorTiket,
      jenisLayanan,
      status,
      namaPetugas,
      noHpPetugas,
      linkSuratTugas,
      catatanAdmin,
      trackingUrl,
    } = body;

    if (!to || typeof to !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Alamat email pemohon tidak tersedia.' },
        { status: 400 }
      );
    }

    const { subject, html } = buildPtspEmailContent({
      to,
      namaPemohon: String(namaPemohon ?? ''),
      nomorTiket: String(nomorTiket ?? ''),
      jenisLayanan: String(jenisLayanan ?? ''),
      status: String(status ?? 'masuk'),
      namaPetugas: namaPetugas ? String(namaPetugas) : undefined,
      noHpPetugas: noHpPetugas ? String(noHpPetugas) : undefined,
      linkSuratTugas: linkSuratTugas ? String(linkSuratTugas) : undefined,
      catatanAdmin: catatanAdmin ? String(catatanAdmin) : undefined,
      trackingUrl: trackingUrl ? String(trackingUrl) : undefined,
    });

    await transporter.sendMail({
      from: `"PTSP Bimas Islam Pohuwato" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });

    return NextResponse.json({ success: true, message: 'Email berhasil dikirim.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim email.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
