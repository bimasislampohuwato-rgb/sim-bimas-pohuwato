'use server';

import nodemailer from 'nodemailer';
import { requireServerAdmin } from '@/lib/auth/api-auth';
import { buildPtspEmailContent, type PtspEmailPayload } from '@/lib/email/ptsp-email';

const smtpPort = Number(process.env.SMTP_PORT) || 587;
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: smtpPort,
  secure: smtpPort === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmailNotification(data: PtspEmailPayload) {
  const auth = await requireServerAdmin();
  if ('error' in auth) {
    return { success: false, message: auth.error };
  }

  try {
    if (!data.to) {
      return { success: false, message: 'Alamat email pemohon tidak tersedia.' };
    }

    const { subject, html } = buildPtspEmailContent(data);

    await transporter.sendMail({
      from: `"PTSP Bimas Islam Pohuwato" <${process.env.SMTP_USER}>`,
      to: data.to,
      subject,
      html,
    });

    return { success: true, message: 'Email berhasil dikirim.' };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mengirim email.';
    console.error('Error Nodemailer:', message);
    return { success: false, message };
  }
}
