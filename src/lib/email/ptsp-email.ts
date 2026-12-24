export interface PtspEmailPayload {
  to: string;
  namaPemohon: string;
  nomorTiket: string;
  jenisLayanan: string;
  status: string;
  namaPetugas?: string;
  noHpPetugas?: string;
  linkSuratTugas?: string;
  catatanAdmin?: string;
  trackingUrl?: string;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHttpUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildPtspEmailContent(payload: PtspEmailPayload): { subject: string; html: string } {
  const isSelesai = payload.status === 'selesai';
  const safeTiket = escapeHtml(payload.nomorTiket);
  const safeNama = escapeHtml(payload.namaPemohon);
  const safeJenis = escapeHtml(payload.jenisLayanan);
  const safePetugas = payload.namaPetugas ? escapeHtml(payload.namaPetugas) : '';
  const safeHpPetugas = payload.noHpPetugas ? escapeHtml(payload.noHpPetugas) : '';
  const safeCatatan = payload.catatanAdmin ? escapeHtml(payload.catatanAdmin) : '';
  const safeSuratUrl = sanitizeHttpUrl(payload.linkSuratTugas);
  const safeTrackingUrl = sanitizeHttpUrl(payload.trackingUrl);

  const subject = isSelesai
    ? `[SELESAI] Permohonan PTSP #${payload.nomorTiket} - Kemenag Kab. Pohuwato`
    : `[DITERIMA] Bukti Pengajuan PTSP #${payload.nomorTiket} - Kemenag Kab. Pohuwato`;

  const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f3f4f6; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e5e7eb; }
          .header { background: linear-gradient(135deg, #064e3b 0%, #047857 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
          .header h1 { margin: 0; font-size: 18px; letter-spacing: 0.5px; }
          .header p { margin: 4px 0 0; font-size: 12px; color: #a7f3d0; }
          .content { padding: 28px 24px; color: #1f2937; font-size: 14px; line-height: 1.6; }
          .badge { display: inline-block; padding: 6px 12px; border-radius: 9999px; font-size: 12px; font-weight: bold; margin-bottom: 16px; }
          .badge-masuk { background-color: #fef3c7; color: #92400e; }
          .badge-selesai { background-color: #d1fae5; color: #065f46; }
          .box { background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin: 16px 0; }
          .box-row { margin-bottom: 8px; font-size: 13px; }
          .box-label { color: #6b7280; display: inline-block; width: 150px; }
          .box-val { font-weight: bold; color: #111827; }
          .btn { display: inline-block; background-color: #059669; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: bold; font-size: 13px; margin-top: 12px; }
          .footer { background-color: #f9fafb; padding: 18px 24px; text-align: center; font-size: 11px; color: #6b7280; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>SEKSI BIMBINGAN MASYARAKAT ISLAM</h1>
            <p>Kantor Kementerian Agama Kabupaten Pohuwato</p>
          </div>
          <div class="content">
            <span class="badge ${isSelesai ? 'badge-selesai' : 'badge-masuk'}">
              ${isSelesai ? '✅ PERMOHONAN SELESAI DIPROSES' : '📩 PERMOHONAN BERHASIL DITERIMA'}
            </span>
            <p>Assalamu'alaikum Warahmatullahi Wabarakatuh, <strong>${safeNama}</strong>.</p>
            <p>
              ${
                isSelesai
                  ? 'Permohonan layanan PTSP Anda telah selesai diverifikasi dan ditindaklanjuti oleh tim kami. Berikut adalah rincian penyelesaian layanan Anda:'
                  : 'Terima kasih telah menggunakan layanan PTSP Online Kemenag Kabupaten Pohuwato. Permohonan Anda telah masuk ke sistem kami dengan rincian sebagai berikut:'
              }
            </p>

            <div class="box">
              <div class="box-row"><span class="box-label">Nomor Tiket:</span> <span class="box-val">#${safeTiket}</span></div>
              <div class="box-row"><span class="box-label">Jenis Layanan:</span> <span class="box-val">${safeJenis}</span></div>
              <div class="box-row"><span class="box-label">Status Saat Ini:</span> <span class="box-val">${isSelesai ? 'Selesai' : 'Menunggu Verifikasi'}</span></div>
              ${
                isSelesai && safePetugas
                  ? `<div class="box-row"><span class="box-label">Petugas Ditugaskan:</span> <span class="box-val">${safePetugas}</span></div>`
                  : ''
              }
              ${
                isSelesai && safeHpPetugas
                  ? `<div class="box-row"><span class="box-label">Kontak Petugas:</span> <span class="box-val">${safeHpPetugas}</span></div>`
                  : ''
              }
              ${
                safeCatatan
                  ? `<div class="box-row"><span class="box-label">Catatan Admin:</span> <span class="box-val">${safeCatatan}</span></div>`
                  : ''
              }
            </div>

            ${
              isSelesai && safeSuratUrl
                ? `<p><a href="${escapeHtml(safeSuratUrl)}" class="btn" target="_blank" rel="noopener noreferrer">📄 Unduh Surat Tugas / Dokumen Hasil</a></p>`
                : ''
            }

            ${
              safeTrackingUrl
                ? `<p style="margin-top: 16px;">Anda dapat memantau riwayat dan detail tiket kapan saja melalui tautan berikut:<br/>
                   <a href="${escapeHtml(safeTrackingUrl)}" style="color: #059669; font-weight: bold;">${escapeHtml(safeTrackingUrl)}</a></p>`
                : ''
            }
          </div>
          <div class="footer">
            Pesan ini dikirim secara otomatis oleh Sistem Informasi Manajemen Bimas Islam.<br/>
            Kantor Kementerian Agama Kabupaten Pohuwato • Gorontalo
          </div>
        </div>
      </body>
      </html>
    `;

  return { subject, html };
}
