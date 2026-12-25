const KABAH_LAT_RAD = (21.422487 * Math.PI) / 180;
const KABAH_LON_RAD = (39.826206 * Math.PI) / 180;

export function hitungAzimutKiblatOtomatis(
  latitude: number | null,
  longitude: number | null
): number | null {
  if (
    latitude === null ||
    longitude === null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }

  const latRad = (latitude * Math.PI) / 180;
  const lonRad = (longitude * Math.PI) / 180;
  const deltaLon = KABAH_LON_RAD - lonRad;

  const y = Math.sin(deltaLon);
  const x =
    Math.cos(latRad) * Math.tan(KABAH_LAT_RAD) -
    Math.sin(latRad) * Math.cos(deltaLon);

  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  const normalized = (deg + 360) % 360;
  return Number(normalized.toFixed(4));
}

export function hitungPenyimpanganNormalized(
  azimutBangunan: number | null,
  azimutKiblat: number | null
): { selisih: number | null; status: string } {
  if (
    azimutBangunan === null ||
    azimutKiblat === null ||
    !Number.isFinite(azimutBangunan) ||
    !Number.isFinite(azimutKiblat)
  ) {
    return { selisih: null, status: 'Belum Dihitung' };
  }

  // Normalisasi selisih sudut ke rentang [-180, +180] agar aman di batas 0°/360°
  let diff = ((azimutBangunan - azimutKiblat + 540) % 360) - 180;
  if (diff === -180) diff = 180;
  const selisih = Number(diff.toFixed(4));
  const status = Math.abs(selisih) <= 1.0 ? 'Sesuai / Presisi' : 'Perlu Koreksi';
  return { selisih, status };
}

export function formatTanggalIndoSafe(isoOrDate?: string | null): string {
  if (!isoOrDate || !isoOrDate.trim()) return '-';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function buildKiblatVerifyUrl(kodeVerifikasi: string): string {
  const cleanKode = String(kodeVerifikasi || '').trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://bimasislampohuwato.vercel.app';
  return `${origin}/verifikasi/kiblat/${encodeURIComponent(cleanKode)}`;
}
