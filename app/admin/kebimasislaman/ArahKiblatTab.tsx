'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useSystemSettings } from '@/components/providers/SystemSettingsProvider';
import {
  getKiblatEditPermissions,
  saveKiblatEditPermissions,
  type KiblatEditPermissions,
} from '@/app/admin/kebimasislaman/_actions/kiblat-tte';
import {
  decimalToDmsString,
  haversineDistanceMeters,
  hitungAzimutKiblatOtomatis,
  hitungPenyimpanganNormalized,
} from '@/lib/kiblat/math';
import SertifikatKiblatModal from '@/components/kiblat/SertifikatKiblatModal';
import type { SertifikatKiblatPayload } from '@/lib/kiblat/certificate-pdf';
import type {
  MasjidMushallaItem,
  KiblatDataItem,
  PejabatUtamaItem,
} from '@/app/admin/kebimasislaman/_actions/kebimasislaman';

type JenisLembagaKiblat = 'MASJID' | 'MUSHALLA';

interface ArahKiblatTabProps {
  masjidList: MasjidMushallaItem[];
  kiblatMap: Record<string, KiblatDataItem>;
  kecamatanOptions: string[];
  kuaKecamatanLock: string | null;
  activeMode: string;
  pejabatUtamaList: PejabatUtamaItem[];
  loading: boolean;
  onRefresh: () => Promise<void> | void;
  onNotify: (type: 'success' | 'error', title: string, message: string) => void;
  onOpenImportKiblat: () => void;
  onDownloadTemplateKiblat: () => void;
}

function detectJenisLembaga(m: MasjidMushallaItem): JenisLembagaKiblat {
  if (m.jenis_lembaga === 'MUSHALLA' || m.jenis_lembaga === 'MASJID') {
    return m.jenis_lembaga;
  }
  const s1 = String(m.id_masjid_simas || '').trim();
  const s2 = String(m.id_baru_simas || '').trim();
  if (s1.startsWith('02.') || s2.startsWith('02.')) return 'MUSHALLA';
  return 'MASJID';
}

function parseNumberOrNull(val: any): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(',', '.').replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function hitungPenyimpangan(
  azimutBangunan: number | null,
  azimutKiblat: number | null
): { selisih: number | null; status: string } {
  return hitungPenyimpanganNormalized(azimutBangunan, azimutKiblat);
}

function formatPenyimpangan(val: number | null): string {
  if (val === null || Number.isNaN(val)) return '-';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}°`;
}

async function compressCalibrationImage(file: File): Promise<{ blob: Blob; ext: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const MAX_WIDTH = 1280;
        const MAX_HEIGHT = 1280;
        let { width, height } = img;

        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal menyiapkan kanvas kompresi gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.72;
        const tryEncode = () => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Gagal mengompresi foto kalibrasi.'));
                return;
              }
              if (blob.size > 320 * 1024 && quality > 0.42) {
                quality = Number((quality - 0.1).toFixed(2));
                tryEncode();
              } else {
                resolve({ blob, ext: 'jpg' });
              }
            },
            'image/jpeg',
            quality
          );
        };
        tryEncode();
      };
      img.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'));
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export default function ArahKiblatTab({
  masjidList,
  kiblatMap,
  kecamatanOptions,
  kuaKecamatanLock,
  activeMode,
  pejabatUtamaList,
  loading,
  onRefresh,
  onNotify,
  onOpenImportKiblat,
  onDownloadTemplateKiblat,
}: ArahKiblatTabProps) {
  const { settings } = useSystemSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterJenis, setFilterJenis] = useState<'ALL' | JenisLembagaKiblat>('ALL');
  const [filterKecamatan, setFilterKecamatan] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedMasjidId, setSelectedMasjidId] = useState('');
  const [latitude, setLatitude] = useState('');
  const [lintangUtara, setLintangUtara] = useState('');
  const [longitude, setLongitude] = useState('');
  const [bujurTimur, setBujurTimur] = useState('');
  const [azimutBangunan, setAzimutBangunan] = useState('');
  const [elevasiTempat, setElevasiTempat] = useState('');
  const [azimutKiblat, setAzimutKiblat] = useState('');
  const [tanggalPengukuran, setTanggalPengukuran] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  const [validatingGps, setValidatingGps] = useState(false);
  const [gpsComparison, setGpsComparison] = useState<{
    lat: number;
    lng: number;
    lintangDms: string;
    bujurDms: string;
    elevasi: number | null;
    azimutKiblat: number | null;
    accuracy: number;
    distanceMeters: number | null;
    isDifferent: boolean;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleValidateGps = () => {
    setGpsError(null);
    setGpsComparison(null);
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsError('Browser/perangkat tidak mendukung layanan GPS/Geolocation.');
      return;
    }

    setValidatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValidatingGps(false);
        const gpsLat = Number(pos.coords.latitude.toFixed(7));
        const gpsLng = Number(pos.coords.longitude.toFixed(7));
        const gpsElev =
          pos.coords.altitude !== null && Number.isFinite(pos.coords.altitude)
            ? Number(pos.coords.altitude.toFixed(1))
            : null;
        const accuracy = Math.round(pos.coords.accuracy || 0);
        const lintangDms = decimalToDmsString(gpsLat, 'lat');
        const bujurDms = decimalToDmsString(gpsLng, 'lon');
        const newAzKiblat = hitungAzimutKiblatOtomatis(gpsLat, gpsLng);

        const oldLat = parseNumberOrNull(latitude);
        const oldLng = parseNumberOrNull(longitude);
        const dist =
          oldLat !== null && oldLng !== null
            ? haversineDistanceMeters(oldLat, oldLng, gpsLat, gpsLng)
            : null;

        const isDifferent = dist === null || dist > 10;

        setGpsComparison({
          lat: gpsLat,
          lng: gpsLng,
          lintangDms,
          bujurDms,
          elevasi: gpsElev,
          azimutKiblat: newAzKiblat,
          accuracy,
          distanceMeters: dist,
          isDifferent,
        });
      },
      (err) => {
        setValidatingGps(false);
        setGpsError(
          err.code === 1
            ? 'Izin akses lokasi ditolak. Aktifkan izin lokasi di browser Anda.'
            : err.code === 2
              ? 'Sinyal GPS/satelit tidak tersedia. Coba di area terbuka.'
              : 'Waktu pengambilan lokasi habis. Silakan coba lagi.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleApplyGpsData = () => {
    if (!gpsComparison) return;
    setLatitude(String(gpsComparison.lat));
    setLintangUtara(gpsComparison.lintangDms);
    setLongitude(String(gpsComparison.lng));
    setBujurTimur(gpsComparison.bujurDms);
    if (gpsComparison.elevasi !== null) {
      setElevasiTempat(String(gpsComparison.elevasi));
    }
    if (gpsComparison.azimutKiblat !== null) {
      setAzimutKiblat(String(gpsComparison.azimutKiblat));
    }
    onNotify(
      'success',
      'Data Satelit Diterapkan',
      'Latitude, Longitude, DMS, Elevasi (bila tersedia), dan Azimut Kiblat telah diperbarui. Silakan cek kembali lalu simpan kalibrasi.'
    );
    setGpsComparison(null);
  };

  const [registerModal, setRegisterModal] = useState<{
    kiblatId: string;
    namaLembaga: string;
    kecamatan: string | null;
    nomorRegister: string;
    kodeVerifikasi: string;
    tanggalTerbit: string;
  } | null>(null);
  const [savingRegister, setSavingRegister] = useState(false);

  const [sertifikatData, setSertifikatData] = useState<SertifikatKiblatPayload | null>(null);

  const canAssignRegister =
    activeMode === 'super_admin' || activeMode === 'admin_bimas';

  const [editPerms, setEditPerms] = useState<KiblatEditPermissions>({
    unlockedKecamatan: [],
    unlockedMasjidIds: [],
  });
  const [savingPerms, setSavingPerms] = useState(false);
  const [showPermPanel, setShowPermPanel] = useState(false);

  useEffect(() => {
    let active = true;
    getKiblatEditPermissions()
      .then((res) => {
        if (active && res.data) setEditPerms(res.data);
      })
      .catch(() => {
        // default locked
      });
    return () => {
      active = false;
    };
  }, []);

  const isUnlockedForKua = (m: MasjidMushallaItem): boolean => {
    if (editPerms.unlockedMasjidIds.includes(m.id)) return true;
    const kec = (m.kecamatan || '').trim().toLowerCase();
    if (!kec) return false;
    return editPerms.unlockedKecamatan.some((k) => k.trim().toLowerCase() === kec);
  };

  const canEditMasjid = (m: MasjidMushallaItem): boolean =>
    canAssignRegister || isUnlockedForKua(m);

  const toggleKecamatanUnlock = async (kecName: string) => {
    if (!canAssignRegister) return;
    const norm = kecName.trim().toLowerCase();
    const exists = editPerms.unlockedKecamatan.some((k) => k.toLowerCase() === norm);
    const next: KiblatEditPermissions = {
      ...editPerms,
      unlockedKecamatan: exists
        ? editPerms.unlockedKecamatan.filter((k) => k.toLowerCase() !== norm)
        : [...editPerms.unlockedKecamatan, kecName],
    };
    setSavingPerms(true);
    const res = await saveKiblatEditPermissions(next);
    setSavingPerms(false);
    if (!res.success) {
      onNotify('error', 'Gagal Mengubah Izin', res.error || 'Terjadi kesalahan.');
      return;
    }
    setEditPerms(next);
    onNotify(
      'success',
      exists ? 'Izin Edit Dikunci' : 'Izin Edit Dibuka',
      exists
        ? `Edit kalibrasi untuk Kecamatan ${kecName} dikunci dari Admin KUA.`
        : `Admin KUA Kecamatan ${kecName} sekarang dapat mengedit kalibrasi.`
    );
  };

  const toggleMasjidUnlock = async (m: MasjidMushallaItem) => {
    if (!canAssignRegister) return;
    const exists = editPerms.unlockedMasjidIds.includes(m.id);
    const next: KiblatEditPermissions = {
      ...editPerms,
      unlockedMasjidIds: exists
        ? editPerms.unlockedMasjidIds.filter((id) => id !== m.id)
        : [...editPerms.unlockedMasjidIds, m.id],
    };
    setSavingPerms(true);
    const res = await saveKiblatEditPermissions(next);
    setSavingPerms(false);
    if (!res.success) {
      onNotify('error', 'Gagal Mengubah Izin', res.error || 'Terjadi kesalahan.');
      return;
    }
    setEditPerms(next);
    onNotify(
      'success',
      exists ? 'Izin Edit Dikunci' : 'Izin Edit Dibuka',
      exists
        ? `Edit kalibrasi "${m.nama_masjid}" dikunci dari Admin KUA.`
        : `Admin KUA kini dapat mengedit "${m.nama_masjid}".`
    );
  };

  const getKiblatForMasjid = (m: MasjidMushallaItem): KiblatDataItem | undefined => {
    return (
      kiblatMap[m.id] ||
      (m.id_masjid_simas ? kiblatMap[m.id_masjid_simas] : undefined) ||
      kiblatMap[m.nama_masjid]
    );
  };

  const scopedMasjid = useMemo(() => {
    if (!kuaKecamatanLock) return masjidList;
    const target = kuaKecamatanLock.toLowerCase();
    return masjidList.filter((m) => (m.kecamatan || '').trim().toLowerCase() === target);
  }, [masjidList, kuaKecamatanLock]);

  const activeKecamatanFilter = kuaKecamatanLock || filterKecamatan;

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedMasjid.filter((m) => {
      const jenis = detectJenisLembaga(m);
      if (filterJenis !== 'ALL' && jenis !== filterJenis) return false;
      if (activeKecamatanFilter !== 'ALL') {
        if ((m.kecamatan || '').trim().toLowerCase() !== activeKecamatanFilter.toLowerCase()) {
          return false;
        }
      }
      const k = getKiblatForMasjid(m);
      const sudahDiukur = k?.azimut_kiblat !== null && k?.azimut_kiblat !== undefined;
      if (filterStatus === 'SUDAH' && !sudahDiukur) return false;
      if (filterStatus === 'BELUM' && sudahDiukur) return false;
      if (filterStatus === 'Sesuai / Presisi' && k?.status_penyimpangan !== 'Sesuai / Presisi') {
        return false;
      }
      if (filterStatus === 'Perlu Koreksi' && k?.status_penyimpangan !== 'Perlu Koreksi') {
        return false;
      }
      if (!q) return true;
      return (
        m.nama_masjid.toLowerCase().includes(q) ||
        (m.kecamatan || '').toLowerCase().includes(q) ||
        (m.alamat || '').toLowerCase().includes(q) ||
        (m.id_masjid_simas || '').toLowerCase().includes(q) ||
        (k?.nomor_register || '').toLowerCase().includes(q)
      );
    });
  }, [scopedMasjid, filterJenis, activeKecamatanFilter, filterStatus, searchQuery, kiblatMap]);

  const summaryStats = useMemo(() => {
    const total = scopedMasjid.length;
    let sudah = 0;
    let sertifikatSiap = 0;
    scopedMasjid.forEach((m) => {
      const k = getKiblatForMasjid(m);
      if (k?.azimut_kiblat !== null && k?.azimut_kiblat !== undefined) sudah += 1;
      if (k?.nomor_register && k.nomor_register.trim().length > 0) sertifikatSiap += 1;
    });
    return {
      total,
      sudah,
      belum: Math.max(0, total - sudah),
      sertifikatSiap,
    };
  }, [scopedMasjid, kiblatMap]);

  const liveCalc = useMemo(() => {
    return hitungPenyimpangan(parseNumberOrNull(azimutBangunan), parseNumberOrNull(azimutKiblat));
  }, [azimutBangunan, azimutKiblat]);

  const fillFormFromMasjid = (m?: MasjidMushallaItem) => {
    const target = m || filteredList[0] || scopedMasjid[0];
    const existing = target ? getKiblatForMasjid(target) : undefined;
    setSelectedMasjidId(target?.id || '');
    setLatitude(
      existing?.latitude !== null && existing?.latitude !== undefined
        ? String(existing.latitude)
        : target?.latitude_simas !== null && target?.latitude_simas !== undefined
        ? String(target.latitude_simas)
        : ''
    );
    setLintangUtara(existing?.lintang_utara || '');
    setLongitude(
      existing?.longitude !== null && existing?.longitude !== undefined
        ? String(existing.longitude)
        : target?.longitude_simas !== null && target?.longitude_simas !== undefined
        ? String(target.longitude_simas)
        : ''
    );
    setBujurTimur(existing?.bujur_timur || '');
    setAzimutBangunan(
      existing?.azimut_bangunan !== null && existing?.azimut_bangunan !== undefined
        ? String(existing.azimut_bangunan)
        : ''
    );
    setElevasiTempat(
      existing?.elevasi_tempat !== null && existing?.elevasi_tempat !== undefined
        ? String(existing.elevasi_tempat)
        : ''
    );
    setAzimutKiblat(
      existing?.azimut_kiblat !== null && existing?.azimut_kiblat !== undefined
        ? String(existing.azimut_kiblat)
        : ''
    );
    setTanggalPengukuran(existing?.tanggal_pengukuran || new Date().toISOString().slice(0, 10));
    setFotoUrl(existing?.foto_kalibrasi_url || '');
    setFotoFile(null);
    setFotoPreview(existing?.foto_kalibrasi_url || '');
    setCatatan(existing?.catatan || '');
  };

  const openCreateOrEdit = (m?: MasjidMushallaItem) => {
    fillFormFromMasjid(m);
    setShowFormModal(true);
  };

  const handleFotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Format File Tidak Sesuai', 'Pilih file gambar JPG, PNG, atau WebP.');
      return;
    }
    setFotoFile(file);
    setFotoPreview(URL.createObjectURL(file));
  };

  const handleSaveKalibrasi = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMasjid = scopedMasjid.find((m) => m.id === selectedMasjidId);
    if (!targetMasjid) {
      onNotify('error', 'Pilih Masjid / Mushalla', 'Silakan pilih masjid atau mushalla terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      let uploadedPhotoUrl = fotoUrl || null;
      if (fotoFile) {
        const { blob, ext } = await compressCalibrationImage(fotoFile);
        const safeId = (targetMasjid.id_masjid_simas || targetMasjid.id).replace(
          /[^a-zA-Z0-9_-]/g,
          '_'
        );
        const filePath = `${safeId}_${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('kalibrasi-kiblat')
          .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });
        if (uploadErr) throw new Error(`Upload foto gagal: ${uploadErr.message}`);
        const { data: pubData } = supabase.storage.from('kalibrasi-kiblat').getPublicUrl(filePath);
        uploadedPhotoUrl = pubData.publicUrl;
      }

      const latNum = parseNumberOrNull(latitude);
      const lngNum = parseNumberOrNull(longitude);
      const azB = parseNumberOrNull(azimutBangunan);
      const azK = parseNumberOrNull(azimutKiblat);
      const elevNum = parseNumberOrNull(elevasiTempat);
      const calc = hitungPenyimpangan(azB, azK);

      const payload = {
        masjid_id: targetMasjid.id,
        id_masjid_simas: targetMasjid.id_masjid_simas || null,
        nama_masjid: targetMasjid.nama_masjid,
        kecamatan: targetMasjid.kecamatan || null,
        latitude: latNum,
        lintang_utara: lintangUtara.trim() || null,
        longitude: lngNum,
        bujur_timur: bujurTimur.trim() || null,
        azimut_bangunan: azB,
        elevasi_tempat: elevNum,
        azimut_kiblat: azK,
        penyimpangan: calc.selisih,
        status_penyimpangan: calc.status,
        tanggal_pengukuran: tanggalPengukuran || new Date().toISOString().slice(0, 10),
        foto_kalibrasi_url: uploadedPhotoUrl,
        catatan: catatan.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('masjid_arah_kiblat')
        .upsert(payload, { onConflict: 'masjid_id' });
      if (error) throw new Error(error.message);

      setShowFormModal(false);
      onNotify(
        'success',
        'Kalibrasi Tersimpan',
        `Data arah kiblat "${targetMasjid.nama_masjid}" tersimpan.`
      );
      await onRefresh();
    } catch (err: any) {
      onNotify('error', 'Gagal Menyimpan Kalibrasi', err?.message || 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const openRegisterModal = (m: MasjidMushallaItem, k: KiblatDataItem | undefined) => {
    if (!k?.id) {
      onNotify(
        'error',
        'Data Kalibrasi Belum Ada',
        'Simpan data kalibrasi terlebih dahulu sebelum mengisi nomor register.'
      );
      return;
    }
    setRegisterModal({
      kiblatId: k.id,
      namaLembaga: m.nama_masjid,
      kecamatan: m.kecamatan || null,
      nomorRegister: k.nomor_register || '',
      kodeVerifikasi: k.kode_verifikasi || '',
      tanggalTerbit: k.tanggal_terbit_sertifikat || new Date().toISOString().slice(0, 10),
    });
  };

  const handleSaveRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerModal) return;
    const cleanReg = registerModal.nomorRegister.trim();
    if (!cleanReg) {
      onNotify('error', 'Nomor Register Kosong', 'Silakan isi nomor register terlebih dahulu.');
      return;
    }

    setSavingRegister(true);
    try {
      const urutMatch = cleanReg.match(/B-(\d+)/i);
      const kodeVerif =
        registerModal.kodeVerifikasi.trim() ||
        `KLB-2026-${urutMatch ? urutMatch[1].padStart(4, '0') : '0001'}`;

      const { error } = await supabase
        .from('masjid_arah_kiblat')
        .update({
          nomor_register: cleanReg,
          kode_verifikasi: kodeVerif,
          status_verifikasi: 'TERVERIFIKASI',
          tanggal_terbit_sertifikat:
            registerModal.tanggalTerbit || new Date().toISOString().slice(0, 10),
        })
        .eq('id', registerModal.kiblatId);

      if (error) throw error;
      setRegisterModal(null);
      onNotify('success', 'Nomor Register Tersimpan', 'Sertifikat kini dapat diunduh.');
      await onRefresh();
    } catch (err: any) {
      onNotify('error', 'Gagal Menyimpan No. Register', err?.message || 'Terjadi kesalahan.');
    } finally {
      setSavingRegister(false);
    }
  };

  const handleOpenSertifikat = (
    m: MasjidMushallaItem,
    k: KiblatDataItem | undefined,
    index: number
  ) => {
    const noReg = (k?.nomor_register || '').trim();
    if (!noReg) {
      onNotify(
        'error',
        'Nomor Register Belum Ada',
        'Sertifikat baru dapat diunduh setelah Nomor Register ditetapkan.'
      );
      return;
    }

    const urutMatch = noReg.match(/B-(\d+)/i);
    const urutStr = urutMatch
      ? urutMatch[1].padStart(4, '0')
      : String(index + 1).padStart(4, '0');
    const kodeVerif = (k?.kode_verifikasi || '').trim() || `KLB-2026-${urutStr}`;

    const koordParts = [
      k?.lintang_utara ? `LU: ${k.lintang_utara}` : '',
      k?.bujur_timur ? `BT: ${k.bujur_timur}` : '',
    ].filter(Boolean);
    const koordFallback =
      k?.latitude != null || k?.longitude != null
        ? `${k?.latitude ?? m.latitude_simas ?? '-'}, ${k?.longitude ?? m.longitude_simas ?? '-'}`
        : null;

    setSertifikatData({
      nomorRegister: noReg,
      kodeVerifikasi: kodeVerif,
      jenisLembaga: detectJenisLembaga(m),
      namaLembaga: m.nama_masjid,
      idSimas: m.id_masjid_simas || m.id_baru_simas || null,
      alamatLengkap: m.alamat || null,
      kecamatan: m.kecamatan || null,
      tanggalPengukuran: k?.tanggal_pengukuran || null,
      tanggalTerbit: k?.tanggal_terbit_sertifikat || null,
      koordinatText: koordParts.length > 0 ? koordParts.join(' • ') : koordFallback,
      azimutBangunanText:
        k?.azimut_bangunan !== null && k?.azimut_bangunan !== undefined
          ? `${k.azimut_bangunan}°`
          : null,
      elevasiText:
        k?.elevasi_tempat !== null && k?.elevasi_tempat !== undefined
          ? `${k.elevasi_tempat} m`
          : null,
      azimutKiblatText:
        k?.azimut_kiblat !== null && k?.azimut_kiblat !== undefined
          ? `${k.azimut_kiblat}°`
          : null,
      penyimpanganText:
        k?.penyimpangan !== null && k?.penyimpangan !== undefined
          ? formatPenyimpangan(k.penyimpangan)
          : null,
      statusPenyimpangan: k?.status_penyimpangan || null,
      catatan: k?.catatan || null,
      tteStatus: k?.tte_status || 'MENUNGGU_TTE',
      ttePejabatNama: (k as any)?.tte_pejabat_nama || null,
      ttePejabatNip: (k as any)?.tte_pejabat_nip || null,
      ttePejabatJabatan: (k as any)?.tte_pejabat_jabatan || null,
      tteApprovedAt: (k as any)?.tte_approved_at || null,
      fileFinalUrl: k?.file_sertifikat_final_url || null,
      fileFinalName: k?.file_sertifikat_final_name || null,
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar Aksi */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canAssignRegister && (
          <button
            type="button"
            onClick={() => setShowPermPanel((v) => !v)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
              showPermPanel
                ? 'bg-amber-600 text-white border-amber-700'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
            }`}
          >
            {showPermPanel ? 'Tutup Kontrol Izin KUA' : '🔐 Kontrol Izin Edit KUA'}
          </button>
        )}
        {canAssignRegister && (
          <button
            type="button"
            onClick={onDownloadTemplateKiblat}
            className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition"
          >
            Template Excel Kiblat
          </button>
        )}
        {canAssignRegister && settings.showImportExcel && (
          <button
            type="button"
            onClick={onOpenImportKiblat}
            className="px-3.5 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-semibold transition"
          >
            Import Excel Kiblat
          </button>
        )}
        {canAssignRegister && (
          <button
            type="button"
            onClick={() => openCreateOrEdit()}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
          >
            + Input Kalibrasi Kiblat
          </button>
        )}
      </div>

      {/* Panel Kontrol Izin Edit KUA per Kecamatan (Khusus Admin Bimas & Super Admin) */}
      {canAssignRegister && showPermPanel && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide">
                Buka / Kunci Tombol Edit Kalibrasi untuk Admin KUA (Per Kecamatan)
              </h4>
              <p className="text-[11px] text-amber-900/80">
                Klik kecamatan untuk membuka atau mengunci akses edit sekaligus. Anda juga bisa membuka/mengunci per masjid langsung di tabel.
              </p>
            </div>
            {savingPerms && (
              <span className="text-[11px] font-bold text-amber-800">Menyimpan...</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {kecamatanOptions.map((kec) => {
              const isOpen = editPerms.unlockedKecamatan.some(
                (k) => k.toLowerCase() === kec.toLowerCase()
              );
              return (
                <button
                  key={kec}
                  type="button"
                  disabled={savingPerms}
                  onClick={() => toggleKecamatanUnlock(kec)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                    isOpen
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-amber-400'
                  }`}
                >
                  {isOpen ? '🔓' : '🔒'} {kec}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-gray-500">Total Lembaga</div>
          <div className="text-xl font-bold text-gray-900 mt-0.5">{summaryStats.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-emerald-200 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-700">Sudah Dikalibrasi</div>
          <div className="text-xl font-bold text-emerald-800 mt-0.5">{summaryStats.sudah}</div>
        </div>
        <div className="bg-white rounded-xl border border-amber-200 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-amber-700">Belum Dikalibrasi</div>
          <div className="text-xl font-bold text-amber-800 mt-0.5">{summaryStats.belum}</div>
        </div>
        <div className="bg-white rounded-xl border border-sky-200 p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold text-sky-700">Sertifikat Siap Unduh</div>
          <div className="text-xl font-bold text-sky-800 mt-0.5">
            {summaryStats.sertifikatSiap}
          </div>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3.5 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama masjid/mushalla, no. register, kecamatan..."
              className="w-full px-3.5 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <select
              aria-label="Filter Jenis Lembaga"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as 'ALL' | JenisLembagaKiblat)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="MASJID">Masjid</option>
              <option value="MUSHALLA">Mushalla</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <select
              aria-label="Filter Kecamatan"
              value={activeKecamatanFilter}
              disabled={Boolean(kuaKecamatanLock)}
              onChange={(e) => setFilterKecamatan(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 disabled:bg-gray-100"
            >
              {!kuaKecamatanLock && <option value="ALL">Semua Kecamatan</option>}
              {kecamatanOptions.map((kec) => (
                <option key={kec} value={kec}>
                  {kec}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <select
              aria-label="Filter Status Kalibrasi"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800"
            >
              <option value="ALL">Semua Status Kalibrasi</option>
              <option value="SUDAH">Sudah Dikalibrasi</option>
              <option value="BELUM">Belum Dikalibrasi</option>
              <option value="Sesuai / Presisi">Sesuai / Presisi</option>
              <option value="Perlu Koreksi">Perlu Koreksi</option>
            </select>
          </div>
        </div>
      </div>

      {/* Daftar / Tabel */}
      <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Memuat data kalibrasi arah kiblat...
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Belum ada data kalibrasi arah kiblat yang cocok dengan filter.
          </div>
        ) : (
          <>
            {/* Tampilan HP (< md) */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredList.map((m, idx) => {
                const k = getKiblatForMasjid(m);
                const jenis = detectJenisLembaga(m);
                const hasCert = Boolean(k?.nomor_register && k.nomor_register.trim().length > 0);
                return (
                  <div key={m.id} className="p-4 space-y-2.5 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold text-emerald-800">
                          {jenis === 'MUSHALLA' ? 'Mushalla' : 'Masjid'} • {m.kecamatan || '-'}
                        </div>
                        <h3 className="font-bold text-sm text-gray-900">{m.nama_masjid}</h3>
                        <p className="text-[11px] font-mono text-gray-600 mt-0.5">
                          No. Reg: {k?.nomor_register || '-'}
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {formatPenyimpangan(k?.penyimpangan ?? null)}
                      </span>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-700 space-y-1">
                      <div>
                        <strong>Az. Bangunan:</strong>{' '}
                        {k?.azimut_bangunan != null ? `${k.azimut_bangunan}°` : '-'} •{' '}
                        <strong>Az. Kiblat:</strong>{' '}
                        {k?.azimut_kiblat != null ? `${k.azimut_kiblat}°` : '-'}
                      </div>
                      <div>
                        <strong>Elevasi:</strong>{' '}
                        {k?.elevasi_tempat != null ? `${k.elevasi_tempat} m` : '-'} •{' '}
                        <strong>Tgl Ukur:</strong> {k?.tanggal_pengukuran || '-'}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openCreateOrEdit(m)}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        {k ? 'Edit Kalibrasi' : '+ Input Kalibrasi'}
                      </button>
                      {canAssignRegister && k && (
                        <button
                          type="button"
                          onClick={() => openRegisterModal(m, k)}
                          className="py-2 px-3 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold"
                        >
                          {k.nomor_register ? 'Ubah No. Reg' : 'Isi No. Reg'}
                        </button>
                      )}
                      {hasCert && (
                        <button
                          type="button"
                          onClick={() => handleOpenSertifikat(m, k, idx)}
                          className="w-full py-2 px-3 rounded-xl bg-emerald-800 text-white text-xs font-bold"
                        >
                          Unduh Sertifikat
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabel Desktop (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider text-left">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Nama &amp; Kecamatan</th>
                    <th className="px-5 py-3.5 font-semibold">Koordinat &amp; Elevasi</th>
                    <th className="px-5 py-3.5 font-semibold">Azimut &amp; Penyimpangan</th>
                    <th className="px-5 py-3.5 font-semibold">No. Register &amp; Foto</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filteredList.map((m, idx) => {
                    const k = getKiblatForMasjid(m);
                    const jenis = detectJenisLembaga(m);
                    const hasCert = Boolean(k?.nomor_register && k.nomor_register.trim().length > 0);
                    return (
                      <tr key={m.id} className="hover:bg-gray-50 transition">
                        <td className="px-5 py-3.5">
                          <div className="font-bold text-gray-900">{m.nama_masjid}</div>
                          <div className="text-xs text-emerald-700 font-medium">
                            {jenis === 'MUSHALLA' ? 'Mushalla' : 'Masjid'} • {m.kecamatan || '-'}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-gray-700 space-y-0.5">
                          <div>
                            Lat: <strong>{k?.latitude ?? m.latitude_simas ?? '-'}</strong> • Lng:{' '}
                            <strong>{k?.longitude ?? m.longitude_simas ?? '-'}</strong>
                          </div>
                          <div>
                            LU: {k?.lintang_utara || '-'} • BT: {k?.bujur_timur || '-'}
                          </div>
                          <div>
                            Elevasi:{' '}
                            <strong>
                              {k?.elevasi_tempat != null ? `${k.elevasi_tempat} m` : '-'}
                            </strong>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-gray-700 space-y-0.5">
                          <div>
                            Az. Bangunan:{' '}
                            <strong>
                              {k?.azimut_bangunan != null ? `${k.azimut_bangunan}°` : '-'}
                            </strong>
                          </div>
                          <div>
                            Az. Kiblat:{' '}
                            <strong>
                              {k?.azimut_kiblat != null ? `${k.azimut_kiblat}°` : '-'}
                            </strong>
                          </div>
                          <div>
                            Penyimpangan:{' '}
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {formatPenyimpangan(k?.penyimpangan ?? null)}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-gray-700 space-y-1">
                          <div className="font-mono font-semibold text-gray-900">
                            {k?.nomor_register ? k.nomor_register : '-'}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Tgl Ukur: {k?.tanggal_pengukuran || '-'}
                          </div>
                          {k?.foto_kalibrasi_url ? (
                            <a
                              href={k.foto_kalibrasi_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold hover:underline text-xs"
                            >
                              <img
                                src={k.foto_kalibrasi_url}
                                alt="Foto Kalibrasi"
                                className="w-9 h-9 object-cover rounded-lg border border-gray-200"
                              />
                              <span>Lihat Foto</span>
                            </a>
                          ) : (
                            <div className="text-[11px] text-gray-400">Tanpa foto</div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end gap-1.5">
                            {canEditMasjid(m) ? (
                              <button
                                type="button"
                                onClick={() => openCreateOrEdit(m)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                              >
                                {k ? 'Edit Kalibrasi' : 'Input Kalibrasi'}
                              </button>
                            ) : (
                              <span className="px-2.5 py-1 rounded-xl bg-gray-100 text-gray-500 border border-gray-200 text-[11px] font-semibold">
                                🔒 Edit Terkunci
                              </span>
                            )}
                            {canAssignRegister && (
                              <button
                                type="button"
                                disabled={savingPerms}
                                onClick={() => toggleMasjidUnlock(m)}
                                className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition ${
                                  isUnlockedForKua(m)
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-amber-50'
                                }`}
                                title="Buka/kunci izin edit Admin KUA untuk masjid ini"
                              >
                                {isUnlockedForKua(m) ? '🔓 KUA: Dibuka' : '🔒 KUA: Terkunci'}
                              </button>
                            )}
                            {canAssignRegister && k && (
                              <button
                                type="button"
                                onClick={() => openRegisterModal(m, k)}
                                className="px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold"
                              >
                                {k.nomor_register ? 'Ubah No. Reg' : 'Isi No. Register'}
                              </button>
                            )}
                            {canAssignRegister ? (
                              hasCert && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenSertifikat(m, k, idx)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-2xs"
                                >
                                  Kelola / Unduh Sertifikat
                                </button>
                              )
                            ) : k?.file_sertifikat_final_url ? (
                              <a
                                href={k.file_sertifikat_final_url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-2xs inline-block"
                              >
                                Unduh Sertifikat
                              </a>
                            ) : k?.tte_status === 'DISETUJUI_INTERNAL' && hasCert ? (
                              <button
                                type="button"
                                onClick={() => handleOpenSertifikat(m, k, idx)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-2xs"
                              >
                                Unduh Sertifikat
                              </button>
                            ) : (
                              hasCert && (
                                <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                  Menunggu Persetujuan TTE
                                </span>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal Form Kalibrasi */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 border border-emerald-100 my-8 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900 mb-1">Form Kalibrasi Arah Kiblat</h3>
            <p className="text-xs text-gray-500 mb-4">
              Penyimpangan dihitung otomatis dari selisih Azimut Bangunan dan Azimut Kiblat (+ / -).
            </p>

            <form onSubmit={handleSaveKalibrasi} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Pilih Masjid / Mushalla *
                </label>
                <select
                  required
                  value={selectedMasjidId}
                  onChange={(e) => {
                    const found = scopedMasjid.find((item) => item.id === e.target.value);
                    fillFormFromMasjid(found);
                  }}
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-900 bg-white"
                >
                  <option value="">-- Pilih Masjid / Mushalla --</option>
                  {scopedMasjid.map((m) => (
                    <option key={m.id} value={m.id}>
                      [{detectJenisLembaga(m) === 'MUSHALLA' ? 'Mushalla' : 'Masjid'}] {m.nama_masjid}{' '}
                      {m.kecamatan ? `(${m.kecamatan})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Panel Validasi Titik Koordinat (GPS / Satelit) */}
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-950">
                      Validasi Titik Koordinat (GPS / Satelit)
                    </div>
                    <p className="text-[11px] text-emerald-800/80">
                      Bandingkan titik yang tersimpan dengan lokasi satelit aktual saat ini.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleValidateGps}
                      disabled={validatingGps}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition disabled:opacity-60"
                    >
                      {validatingGps ? 'Membaca Sinyal GPS...' : '📍 Validasi Koordinat'}
                    </button>
                    {parseNumberOrNull(latitude) !== null && parseNumberOrNull(longitude) !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${parseNumberOrNull(latitude)},${parseNumberOrNull(longitude)}&t=k`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold transition"
                      >
                        🗺️ Cek Satelit
                      </a>
                    )}
                  </div>
                </div>

                {gpsError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {gpsError}
                  </div>
                )}

                {gpsComparison && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                      gpsComparison.isDifferent
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-white border-emerald-300 text-emerald-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        {gpsComparison.distanceMeters === null
                          ? '📍 Koordinat Satelit Ditemukan (Data Lama Masih Kosong)'
                          : gpsComparison.isDifferent
                            ? `⚠️ Terdapat Perbedaan Data (Selisih ± ${gpsComparison.distanceMeters} m)`
                            : `✅ Koordinat Sesuai (Selisih hanya ${gpsComparison.distanceMeters} m)`}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/80 border border-current/20 text-[10px] font-bold">
                        Akurasi ±{gpsComparison.accuracy} m
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white/80 rounded-lg p-2.5 border border-black/5">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-gray-500">
                          Data Formulir Saat Ini
                        </div>
                        <div className="font-mono text-[11px]">
                          Lat: {latitude || '-'} ({lintangUtara || '-'})
                        </div>
                        <div className="font-mono text-[11px]">
                          Lng: {longitude || '-'} ({bujurTimur || '-'})
                        </div>
                        <div className="text-[11px]">
                          Elevasi: {elevasiTempat || '-'} m • Az. Kiblat: {azimutKiblat || '-'}°
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-emerald-700">
                          Data GPS / Satelit Terbaru
                        </div>
                        <div className="font-mono text-[11px] font-semibold">
                          Lat: {gpsComparison.lat} ({gpsComparison.lintangDms})
                        </div>
                        <div className="font-mono text-[11px] font-semibold">
                          Lng: {gpsComparison.lng} ({gpsComparison.bujurDms})
                        </div>
                        <div className="text-[11px] font-semibold">
                          Elevasi: {gpsComparison.elevasi ?? '(tidak terbaca)'} m • Az. Kiblat:{' '}
                          {gpsComparison.azimutKiblat ?? '-'}°
                        </div>
                      </div>
                    </div>

                    <p className="text-[10px] text-gray-600">
                      Catatan: Azimut Bangunan (°) tetap diisi/dipertahankan sesuai pengukuran arah mihrab di lokasi karena GPS tidak membaca orientasi dinding bangunan.
                    </p>

                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setGpsComparison(null)}
                        className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold"
                      >
                        Tetap Gunakan Data Lama
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyGpsData}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-xs"
                      >
                        Terapkan Data Satelit
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="0.507535"
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Lintang Utara
                  </label>
                  <input
                    type="text"
                    value={lintangUtara}
                    onChange={(e) => setLintangUtara(e.target.value)}
                    placeholder={`00° 30' 27.13" LU`}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="122.076154"
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Bujur Timur
                  </label>
                  <input
                    type="text"
                    value={bujurTimur}
                    onChange={(e) => setBujurTimur(e.target.value)}
                    placeholder={`122° 04' 34.15" BT`}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2 text-sm text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Azimut Bangunan (°)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={azimutBangunan}
                    onChange={(e) => setAzimutBangunan(e.target.value)}
                    placeholder="291.85"
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Elevasi Tempat (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={elevasiTempat}
                    onChange={(e) => setElevasiTempat(e.target.value)}
                    placeholder="18"
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono text-gray-900"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-gray-700 uppercase">
                      Azimut Kiblat (°)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const latNum = parseNumberOrNull(latitude);
                        const lonNum = parseNumberOrNull(longitude);
                        const hasil = hitungAzimutKiblatOtomatis(latNum, lonNum);
                        if (hasil === null) {
                          onNotify(
                            'error',
                            'Koordinat Belum Lengkap',
                            'Isi Latitude dan Longitude yang valid terlebih dahulu untuk menghitung otomatis.'
                          );
                          return;
                        }
                        setAzimutKiblat(String(hasil));
                        onNotify(
                          'success',
                          'Azimut Kiblat Dihitung',
                          `Hasil perhitungan otomatis: ${hasil}° dari Utara Sejati.`
                        );
                      }}
                      className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md transition"
                    >
                      🧭 Hitung Otomatis
                    </button>
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={azimutKiblat}
                    onChange={(e) => setAzimutKiblat(e.target.value)}
                    placeholder="292.25"
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <div className="text-[11px] font-bold text-emerald-900 uppercase">
                    Penyimpangan (Otomatis)
                  </div>
                  <div className="text-lg font-bold text-emerald-800 font-mono mt-0.5">
                    {formatPenyimpangan(liveCalc.selisih)}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    Status: <strong>{liveCalc.status}</strong>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Tanggal Pengukuran
                  </label>
                  <input
                    type="date"
                    value={tanggalPengukuran}
                    onChange={(e) => setTanggalPengukuran(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Foto Kalibrasi
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFotoFileChange}
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-800 bg-white"
                />
                {fotoPreview && (
                  <div className="mt-2">
                    <img
                      src={fotoPreview}
                      alt="Pratinjau Foto Kalibrasi"
                      className="w-full max-h-48 object-cover rounded-xl border border-gray-200"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Catatan Pengukuran
                </label>
                <textarea
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl p-2.5 text-xs text-gray-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-semibold text-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Kalibrasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input Nomor Register */}
      {registerModal && canAssignRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveRegister}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-200 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-gray-900">Nomor Register Sertifikat</h3>
              <p className="text-xs text-gray-500">
                {registerModal.namaLembaga} • {registerModal.kecamatan || '-'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nomor Register
              </label>
              <input
                type="text"
                required
                value={registerModal.nomorRegister}
                onChange={(e) =>
                  setRegisterModal({ ...registerModal, nomorRegister: e.target.value })
                }
                placeholder="Contoh: B-0177/Kk.30.03/BA.01/01/2026"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Tanggal Terbit Sertifikat
              </label>
              <input
                type="date"
                value={registerModal.tanggalTerbit}
                onChange={(e) =>
                  setRegisterModal({ ...registerModal, tanggalTerbit: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRegisterModal(null)}
                className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRegister}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold disabled:opacity-50"
              >
                {savingRegister ? 'Menyimpan...' : 'Simpan & Aktifkan Sertifikat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Sertifikat A4 Landscape */}
      <SertifikatKiblatModal
        open={Boolean(sertifikatData)}
        onClose={() => setSertifikatData(null)}
        data={sertifikatData}
        pejabatUtama={pejabatUtamaList}
        isReadOnlyKua={!canAssignRegister}
        onStatusUpdated={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}
