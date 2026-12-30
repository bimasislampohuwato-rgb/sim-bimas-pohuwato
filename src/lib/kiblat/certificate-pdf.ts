import QRCode from 'qrcode';
import { buildKiblatVerifyUrl, formatTanggalIndoSafe } from '@/lib/kiblat/math';

export type CertificateTemplateId = 'klasik' | 'modern' | 'seremonial';

export const CERTIFICATE_TEMPLATES: Array<{
  id: CertificateTemplateId;
  label: string;
  subtitle: string;
}> = [
  { id: 'klasik', label: 'Klasik Hijau-Emas', subtitle: 'Resmi & Berwibawa' },
  { id: 'modern', label: 'Modern Minimalis', subtitle: 'Bersih & Eksekutif' },
  { id: 'seremonial', label: 'Ornamen Islami', subtitle: 'Mewah & Seremonial' },
];

export interface SertifikatKiblatPayload {
  jenisLembaga?: 'MASJID' | 'MUSHALLA' | null;
  namaLembaga?: string | null;
  alamatLengkap?: string | null;
  kecamatan?: string | null;
  idSimas?: string | null;
  nomorRegister?: string | null;
  kodeVerifikasi?: string | null;
  tanggalTerbit?: string | null;
  tanggalPengukuran?: string | null;
  koordinatText?: string | null;
  azimutBangunanText?: string | null;
  azimutKiblatText?: string | null;
  penyimpanganText?: string | null;
  statusPenyimpangan?: string | null;
  elevasiText?: string | null;
  catatan?: string | null;
  logoUrl?: string | null;
  tteStatus?: string | null;
  ttePejabatNama?: string | null;
  ttePejabatNip?: string | null;
  ttePejabatJabatan?: string | null;
  tteApprovedAt?: string | null;
  fileFinalUrl?: string | null;
  fileFinalName?: string | null;
}

function buildPdfFromJpegBytes(jpegBytes: Uint8Array): Uint8Array {
  let imgWidth = 2480;
  let imgHeight = 1754;
  let pos = 2;
  while (pos < jpegBytes.length) {
    if (jpegBytes[pos] !== 0xff) break;
    const marker = jpegBytes[pos + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      imgHeight = (jpegBytes[pos + 5] << 8) + jpegBytes[pos + 6];
      imgWidth = (jpegBytes[pos + 7] << 8) + jpegBytes[pos + 8];
      break;
    }
    const segLen = (jpegBytes[pos + 2] << 8) + jpegBytes[pos + 3];
    if (segLen < 2) break;
    pos += 2 + segLen;
  }

  const pageW = 841.89;
  const pageH = 595.28;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let totalLen = 0;

  const pushStr = (s: string) => {
    const arr = encoder.encode(s);
    chunks.push(arr);
    totalLen += arr.length;
  };
  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    totalLen += arr.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(totalLen);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(totalLen);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(totalLen);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );
  offsets.push(totalLen);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');
  const streamContent = `q ${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm /Im0 Do Q\n`;
  offsets.push(totalLen);
  pushStr(`5 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`);

  const xrefPos = totalLen;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const out = new Uint8Array(new ArrayBuffer(totalLen));
  let cursor = 0;
  for (const ch of chunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  return out;
}

function drawFallbackEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#065f46';
  ctx.fill();
  ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.strokeStyle = '#d97706';
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r * 0.35 : r * 0.16;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(ang) * rad;
    const py = cy - r * 0.2 + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.34, r * 0.32, Math.PI, 0);
  ctx.lineTo(cx + r * 0.38, cy + r * 0.48);
  ctx.lineTo(cx - r * 0.38, cy + r * 0.48);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.font = `bold ${Math.round(r * 0.2)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('KEMENAG', cx, cy + r * 0.74);
  ctx.restore();
}

async function loadImageSafe(src: string | null | undefined, useCors = true): Promise<HTMLImageElement | null> {
  if (!src || !src.trim()) return null;
  return new Promise((resolve) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawEightPointStarWatermark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

async function drawQrBlock(
  ctx: CanvasRenderingContext2D,
  payload: string,
  x: number,
  y: number,
  size: number,
  darkColor: string
) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = darkColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 14, size + 28, size + 54, 16);
  ctx.fill();
  ctx.stroke();

  const qrUrl = await QRCode.toDataURL(payload, {
    width: 630,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: darkColor, light: '#ffffff' },
  });
  const qrImg = await loadImageSafe(qrUrl, false);
  if (qrImg) {
    ctx.drawImage(qrImg, x, y, size, size);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = darkColor;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SCAN QR VERIFIKASI', x + size / 2, y + size + 24);
}

function drawTteBlock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  jabatanKepala: string,
  accentColor: string
) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(jabatanKepala, cx, topY);

  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.roundRect(cx - 210, topY + 28, 420, 128, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Ruang Tanda Tangan Elektronik (TTE)', cx, topY + 84);
  ctx.fillStyle = '#6b7280';
  ctx.font = '500 16px sans-serif';
  ctx.fillText('Siap dibubuhkan TTE resmi', cx, topY + 114);
}

function wrapTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/);
  let line = '';
  let y = startY;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, y);
}

export async function renderCertificateToPdfBlob(
  data: SertifikatKiblatPayload,
  jabatanKepala: string,
  template: CertificateTemplateId = 'klasik'
): Promise<Blob> {
  const W = 2480;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat kanvas PDF sertifikat.');

  const jenisLabel = data.jenisLembaga === 'MUSHALLA' ? 'Mushalla' : 'Masjid';
  const qrPayload = buildKiblatVerifyUrl(data.kodeVerifikasi || data.nomorRegister || '');
  const issuedDate = formatTanggalIndoSafe(data.tanggalTerbit || data.tanggalPengukuran);
  const logoImg = await loadImageSafe(data.logoUrl, true);

  const leftRows: Array<[string, string]> = [
    ['Koordinat Lokasi', data.koordinatText || '-'],
    ['Azimut Bangunan / Mihrab', data.azimutBangunanText || '-'],
    ['Azimut Arah Kiblat', data.azimutKiblatText || '-'],
  ];
  const rightRows: Array<[string, string]> = [
    ['Nilai Penyimpangan', data.penyimpanganText || '-'],
    ['Status Kalibrasi', data.statusPenyimpangan || '-'],
    ['Elevasi & Tgl. Ukur', `${data.elevasiText || '-'} • ${data.tanggalPengukuran || '-'}`],
  ];

  const drawLogo = (cx: number, cy: number, r: number) => {
    if (logoImg) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const ratio = Math.min((r * 1.9) / logoImg.width, (r * 1.9) / logoImg.height);
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx.drawImage(logoImg, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
    } else {
      drawFallbackEmblem(ctx, cx, cy, r);
    }
  };

  if (template === 'modern') {
    // TEMPLATE 2: MODERN MINIMALIS EKSEKUTIF
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Left vertical emerald + gold bar
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 118, H);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(118, 0, 18, H);

    // Subtle right accent border
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(172, 64, W - 236, H - 128);

    // Top Header
    drawLogo(270, 180, 62);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('KEMENTERIAN AGAMA REPUBLIK INDONESIA', 360, 160);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 32px sans-serif';
    ctx.fillText('KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO', 360, 204);
    ctx.fillStyle = '#64748b';
    ctx.font = '500 19px sans-serif';
    ctx.fillText('Jl. Kompleks Perkantoran Blok C, Marisa, Kabupaten Pohuwato, Provinsi Gorontalo', 360, 236);

    // Badge on right
    ctx.fillStyle = '#ecfdf5';
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(W - 430, 140, 310, 64, 32);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('✓ TERVERIFIKASI RESMI', W - 275, 180);

    // Divider
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(216, 286, W - 320, 4);

    // Title left-aligned
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d97706';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('DOKUMEN RESMI PENGUKURAN', 216, 360);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 58px sans-serif';
    ctx.fillText('SERTIFIKAT KALIBRASI', 216, 428);
    ctx.fillText('ARAH KIBLAT', 216, 494);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`NO. REGISTER: ${data.nomorRegister || '-'}`, 216, 548);

    // Recipient Card
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(216, 594, W - 320, 168, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(`DIBERIKAN KEPADA ${jenisLabel.toUpperCase()}:`, 256, 644);
    ctx.fillStyle = '#064e3b';
    ctx.font = '800 44px sans-serif';
    ctx.fillText((data.namaLembaga || '-').toUpperCase(), 256, 700);
    ctx.fillStyle = '#475569';
    ctx.font = '500 21px sans-serif';
    const addr = `${data.alamatLengkap || '-'}${data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}${data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}`;
    ctx.fillText(addr, 256, 738);

    // Data 2-col cards
    const cardW = (W - 320 - 36) / 2;
    const drawModernCol = (rows: Array<[string, string]>, x: number) => {
      ctx.fillStyle = '#f0fdf4';
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, 804, cardW, 252, 22);
      ctx.fill();
      ctx.stroke();

      rows.forEach(([label, val], idx) => {
        const y = 864 + idx * 72;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#475569';
        ctx.font = '600 21px sans-serif';
        ctx.fillText(label, x + 36, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#064e3b';
        ctx.font = 'bold 23px monospace';
        ctx.fillText(val, x + cardW - 36, y);
        if (idx < rows.length - 1) {
          ctx.strokeStyle = '#dcfce7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 36, y + 24);
          ctx.lineTo(x + cardW - 36, y + 24);
          ctx.stroke();
        }
      });
    };
    drawModernCol(leftRows, 216);
    drawModernCol(rightRows, 216 + cardW + 36);

    // Bottom: Meta + TTE + QR
    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.font = '600 21px sans-serif';
    ctx.fillText(`Kode Verifikasi: ${data.kodeVerifikasi || '-'}`, 216, 1210);
    ctx.fillText(`Diterbitkan di Pohuwato: ${issuedDate}`, 216, 1252);
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Dokumen sah & dapat diverifikasi melalui scan QR Code.', 216, 1298);

    drawTteBlock(ctx, W - 760, 1185, jabatanKepala, '#047857');
    await drawQrBlock(ctx, qrPayload, W - 360, 1168, 200, '#064e3b');
  } else if (template === 'seremonial') {
    // TEMPLATE 3: ORNAMEN ISLAMI SEREMONIAL
    const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, W * 0.7);
    bgGrad.addColorStop(0, '#fffef9');
    bgGrad.addColorStop(0.7, '#fdf8e7');
    bgGrad.addColorStop(1, '#ede3c3');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Triple border
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 18;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 6;
    ctx.strokeRect(68, 68, W - 136, H - 136);
    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 3;
    ctx.strokeRect(86, 86, W - 172, H - 172);

    // Geometric corner rosettes
    const corners = [
      [112, 112],
      [W - 112, 112],
      [112, H - 112],
      [W - 112, H - 112],
    ];
    for (const [cx, cy] of corners) {
      drawEightPointStarWatermark(ctx, cx, cy, 44, 'rgba(180, 83, 9, 0.55)');
    }

    // Center watermark
    drawEightPointStarWatermark(ctx, W / 2, H / 2 + 40, 560, 'rgba(6, 78, 59, 0.055)');

    // Centered Logo & Kop
    drawLogo(W / 2, 198, 70);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 22px serif';
    ctx.fillText('KEMENTERIAN AGAMA REPUBLIK INDONESIA', W / 2, 308);
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 34px serif';
    ctx.fillText('KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO', W / 2, 352);

    // Gold Ribbon Banner for Title
    ctx.fillStyle = '#064e3b';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 560, 392, 1120, 96, 48);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 48px serif';
    ctx.fillText('SERTIFIKAT KALIBRASI ARAH KIBLAT', W / 2, 456);

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`Nomor Register: ${data.nomorRegister || '-'}`, W / 2, 534);

    // Recipient
    ctx.fillStyle = '#4b5563';
    ctx.font = 'italic 26px serif';
    ctx.fillText(`Dengan ini menerangkan bahwa telah dilaksanakan kalibrasi arah kiblat pada ${jenisLabel}:`, W / 2, 596);
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 56px serif';
    ctx.fillText((data.namaLembaga || '-').toUpperCase(), W / 2, 668);
    ctx.fillStyle = '#374151';
    ctx.font = '500 22px sans-serif';
    wrapTextCentered(
      ctx,
      `${data.alamatLengkap || '-'}${data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}${data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}`,
      W / 2,
      714,
      1900,
      30
    );

    // Elegant Table Box
    const boxX = 200;
    const boxY = 770;
    const boxW = W - 400;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 250, 24);
    ctx.fill();
    ctx.stroke();

    const colW = (boxW - 140) / 2;
    const drawSeremonialCol = (rows: Array<[string, string]>, x: number) => {
      rows.forEach(([label, val], idx) => {
        const y = boxY + 64 + idx * 72;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4b5563';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(label, x, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = label === 'Status Kalibrasi' ? '#047857' : '#064e3b';
        ctx.font = 'bold 23px sans-serif';
        ctx.fillText(val, x + colW, y);
      });
    };
    drawSeremonialCol(leftRows, boxX + 52);
    drawSeremonialCol(rightRows, boxX + 88 + colW);

    // Bottom: QR (left), Official Seal (center), TTE (right)
    await drawQrBlock(ctx, qrPayload, 230, 1110, 210, '#064e3b');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#374151';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(`Kode: ${data.kodeVerifikasi || '-'}`, 484, 1170);
    ctx.fillText(`Terbit: ${issuedDate}`, 484, 1210);
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('Terverifikasi Digital', 484, 1252);

    // Digital seal center-right
    ctx.save();
    ctx.translate(W / 2 + 80, 1215);
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#b45309';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 16px serif';
    ctx.fillText('VERIFIKASI', 0, -10);
    ctx.font = 'bold 20px serif';
    ctx.fillText('RESMI', 0, 18);
    ctx.restore();

    drawTteBlock(ctx, W - 490, 1130, jabatanKepala, '#b45309');
  } else {
    // TEMPLATE 1: KLASIK HIJAU-EMAS KEMENAG (DEFAULT)
    ctx.fillStyle = '#fcfaf2';
    ctx.fillRect(0, 0, W, H);

    const grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.65);
    grad.addColorStop(0, 'rgba(255, 253, 247, 1)');
    grad.addColorStop(1, 'rgba(236, 253, 245, 0.6)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Watermark
    drawEightPointStarWatermark(ctx, W / 2, H / 2 + 20, 520, 'rgba(6, 95, 70, 0.05)');

    // Classic double border + gold inner hairline
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 14;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.strokeRect(72, 72, W - 144, H - 144);
    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 2;
    ctx.strokeRect(86, 86, W - 172, H - 172);

    // Corner ornamental brackets
    const brackets = [
      [104, 104, 1, 1],
      [W - 104, 104, -1, 1],
      [104, H - 104, 1, -1],
      [W - 104, H - 104, -1, -1],
    ];
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 5;
    for (const [cx, cy, dx, dy] of brackets) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 48);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 48, cy);
      ctx.stroke();
    }

    // Header Kop
    drawLogo(235, 198, 70);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText('KEMENTERIAN AGAMA REPUBLIK INDONESIA', W / 2, 162);
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 36px serif';
    ctx.fillText('KANTOR KEMENTERIAN AGAMA KABUPATEN POHUWATO', W / 2, 210);
    ctx.fillStyle = '#4b5563';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(
      'Jl. Kompleks Perkantoran Blok C, Marisa, Kabupaten Pohuwato, Provinsi Gorontalo',
      W / 2,
      248
    );

    // Double line under header
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(148, 286);
    ctx.lineTo(W - 148, 286);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(148, 296);
    ctx.lineTo(W - 148, 296);
    ctx.stroke();

    // Title
    ctx.fillStyle = '#064e3b';
    ctx.font = 'bold 56px serif';
    ctx.fillText('SERTIFIKAT KALIBRASI ARAH KIBLAT', W / 2, 384);
    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`Nomor Register: ${data.nomorRegister || '-'}`, W / 2, 434);

    // Recipient
    ctx.fillStyle = '#4b5563';
    ctx.font = 'italic 26px serif';
    ctx.fillText(`Diberikan kepada ${jenisLabel}:`, W / 2, 502);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 52px serif';
    ctx.fillText((data.namaLembaga || '-').toUpperCase(), W / 2, 568);
    ctx.fillStyle = '#374151';
    ctx.font = '500 22px sans-serif';
    wrapTextCentered(
      ctx,
      `${data.alamatLengkap || '-'}${data.kecamatan ? ` • Kecamatan ${data.kecamatan}` : ''}${data.idSimas ? ` • ID SIMAS: ${data.idSimas}` : ''}`,
      W / 2,
      614,
      1950,
      30
    );

    // Table Box
    const boxX = 180;
    const boxY = 678;
    const boxW = W - 360;
    ctx.fillStyle = 'rgba(236, 253, 245, 0.72)';
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 258, 22);
    ctx.fill();
    ctx.stroke();

    const colW = (boxW - 140) / 2;
    const drawClassicCol = (rows: Array<[string, string]>, x: number) => {
      rows.forEach(([label, val], idx) => {
        const y = boxY + 66 + idx * 74;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#4b5563';
        ctx.font = '600 22px sans-serif';
        ctx.fillText(label, x, y);
        ctx.textAlign = 'right';
        ctx.fillStyle =
          label === 'Azimut Arah Kiblat' || label === 'Status Kalibrasi' ? '#065f46' : '#111827';
        ctx.font = 'bold 23px sans-serif';
        ctx.fillText(val, x + colW, y);
        if (idx < rows.length - 1) {
          ctx.strokeStyle = 'rgba(6, 78, 59, 0.14)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, y + 24);
          ctx.lineTo(x + colW, y + 24);
          ctx.stroke();
        }
      });
    };
    drawClassicCol(leftRows, boxX + 52);
    drawClassicCol(rightRows, boxX + 88 + colW);

    // Bottom section
    const bottomY = 1040;
    await drawQrBlock(ctx, qrPayload, 196, bottomY + 12, 210, '#064e3b');
    const metaX = 460;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#374151';
    ctx.font = '600 21px sans-serif';
    ctx.fillText(`Kode Verifikasi Dokumen: ${data.kodeVerifikasi || '-'}`, metaX, bottomY + 62);
    ctx.fillText(`Diterbitkan di Pohuwato: ${issuedDate}`, metaX, bottomY + 104);
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('Pengesahan Tanda Tangan Elektronik (TTE)', metaX, bottomY + 148);
    if (data.catatan) {
      ctx.fillStyle = '#6b7280';
      ctx.font = '500 18px sans-serif';
      ctx.fillText(`Catatan: ${data.catatan.slice(0, 80)}`, metaX, bottomY + 188);
    }

    drawTteBlock(ctx, W - 490, bottomY + 38, jabatanKepala, '#065f46');
  }

  // Export JPEG → pure-JS A4 Landscape PDF
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = jpegDataUrl.split(',')[1];
  const binary = atob(base64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    jpegBytes[i] = binary.charCodeAt(i);
  }
  const pdfBytes = buildPdfFromJpegBytes(jpegBytes);
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
