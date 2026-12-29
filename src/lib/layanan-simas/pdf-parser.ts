export interface ParsedSimasPdfResult {
  nama_masjid: string;
  id_masjid_simas: string;
  jenis_lembaga: 'MASJID' | 'MUSHALLA';
  tipologi: string;
  alamat: string;
  kecamatan: string;
  qr_data_url: string | null;
  detected_jenis_surat: 'SURAT_KETERANGAN' | 'REKOMENDASI' | null;
  raw_text: string;
}

function cleanValue(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/^[\s:.-]+/, '').replace(/\s+/g, ' ').trim();
}

function extractBetween(text: string, labelPattern: RegExp): string {
  const match = text.match(labelPattern);
  return match && match[1] ? cleanValue(match[1]) : '';
}

/**
 * Mencari area gelap kotak QR Code pada bagian kiri-bawah / kiri-tengah halaman PDF SIMAS
 * lalu meng-crop secara presisi ke canvas PNG data URL.
 */
function cropQrCodeFromCanvas(sourceCanvas: HTMLCanvasElement): string | null {
  try {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return null;

    // Area pencarian QR Code di PDF SIMAS: kiri (5%-42% lebar), tengah-bawah (38%-78% tinggi)
    const sx = Math.floor(w * 0.05);
    const sy = Math.floor(h * 0.38);
    const sw = Math.floor(w * 0.37);
    const sh = Math.floor(h * 0.40);

    const imgData = ctx.getImageData(sx, sy, sw, sh).data;
    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;
    let darkCount = 0;

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 90) {
          darkCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;

    // Validasi sederhana: QR code harus berbentuk hampir persegi dan cukup padat
    if (darkCount < 300 || boxW < 40 || boxH < 40) return null;
    const ratio = boxW / boxH;
    if (ratio < 0.72 || ratio > 1.38) return null;

    const pad = Math.round(Math.max(boxW, boxH) * 0.08);
    const cropX = Math.max(0, sx + minX - pad);
    const cropY = Math.max(0, sy + minY - pad);
    const cropW = Math.min(w - cropX, boxW + pad * 2);
    const cropH = Math.min(h - cropY, boxH + pad * 2);

    const out = document.createElement('canvas');
    out.width = cropW;
    out.height = cropH;
    const outCtx = out.getContext('2d');
    if (!outCtx) return null;
    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, cropW, cropH);
    outCtx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    return out.toDataURL('image/png');
  } catch {
    return null;
  }
}

export async function parseSimasPdfFile(file: File): Promise<ParsedSimasPdfResult> {
  const pdfjs = await import('pdfjs-dist');
  // Pakai worker CDN sesuai versi pdfjs-dist yang terinstall (fallback aman di browser Next.js)
  if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);

  const textContent = await page.getTextContent();
  // Susun teks per baris berdasarkan posisi Y agar parsing akurat
  const linesMap = new Map<number, Array<{ x: number; str: string }>>();
  for (const item of textContent.items as Array<any>) {
    if (!item || typeof item.str !== 'string' || !item.str.trim()) continue;
    const yKey = Math.round((item.transform?.[5] || 0) / 4) * 4;
    const xPos = Number(item.transform?.[4] || 0);
    const arr = linesMap.get(yKey) || [];
    arr.push({ x: xPos, str: item.str.trim() });
    linesMap.set(yKey, arr);
  }

  const sortedLines = Array.from(linesMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([, items]) =>
      items
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  const rawText = sortedLines.join('\n');

  // Deteksi jenis surat
  const upperText = rawText.toUpperCase();
  const detectedJenis: 'SURAT_KETERANGAN' | 'REKOMENDASI' | null = upperText.includes(
    'SURAT REKOMENDASI'
  )
    ? 'REKOMENDASI'
    : upperText.includes('SURAT KETERANGAN')
      ? 'SURAT_KETERANGAN'
      : null;

  // Ekstrak field
  const namaMasjid =
    extractBetween(rawText, /Nama\s+(?:Masjid|Mushalla|Mushola)\s*[:.]?\s*([^\n]+)/i) || '';

  const idMatch =
    rawText.match(/(?:Nomor\s+ID|Identitas\s+Nasional\s+(?:Masjid|Mushalla))\s*[:.]?\s*([0-9.]{10,})/i) ||
    rawText.match(/\b(0[12]\.\d+\.\d+\.\d+\.\d+\.\d+)\b/);
  const idSimas = idMatch ? cleanValue(idMatch[1]) : '';

  const tipologi = extractBetween(rawText, /Tipologi\s*[:.]?\s*([^\n]+)/i) || '';
  const alamat = extractBetween(rawText, /Alamat\s*[:.]?\s*([^\n]+)/i) || '';

  const kecMatch = alamat.match(/KEC(?:AMATAN|\.)?\s+([A-Z][A-Z\s'-]+)/i);
  const kecamatan = kecMatch ? cleanValue(kecMatch[1]) : '';

  const jenisLembaga: 'MASJID' | 'MUSHALLA' =
    idSimas.startsWith('02.') ||
    tipologi.toLowerCase().includes('mushalla') ||
    tipologi.toLowerCase().includes('mushola')
      ? 'MUSHALLA'
      : 'MASJID';

  // Render halaman PDF untuk mengekstrak QR Code
  let qrDataUrl: string | null = null;
  try {
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
      qrDataUrl = cropQrCodeFromCanvas(canvas);
    }
  } catch {
    qrDataUrl = null;
  }

  return {
    nama_masjid: namaMasjid,
    id_masjid_simas: idSimas,
    jenis_lembaga: jenisLembaga,
    tipologi,
    alamat,
    kecamatan,
    qr_data_url: qrDataUrl,
    detected_jenis_surat: detectedJenis,
    raw_text: rawText,
  };
}
