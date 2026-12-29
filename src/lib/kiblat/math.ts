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

export function decimalToDmsString(value: number, axis: 'lat' | 'lon'): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = (minFloat - min) * 60;
  const dir =
    axis === 'lat' ? (value >= 0 ? 'LU' : 'LS') : value >= 0 ? 'BT' : 'BB';
  const degPad = axis === 'lat' ? String(deg).padStart(2, '0') : String(deg).padStart(3, '0');
  const minPad = String(min).padStart(2, '0');
  const secStr = sec.toFixed(2).padStart(5, '0');
  return `${degPad}° ${minPad}' ${secStr}" ${dir}`;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
