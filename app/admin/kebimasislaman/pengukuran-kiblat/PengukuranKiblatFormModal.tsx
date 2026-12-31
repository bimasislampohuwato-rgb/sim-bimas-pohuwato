'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Upload,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Trash2,
  AlertCircle,
  ClipboardCheck,
  Compass,
  PenTool,
  FileCheck2,
  Calculator,
} from 'lucide-react';
import {
  decimalToDmsString,
  hitungAzimutKiblatOtomatis,
  hitungPenyimpanganNormalized,
} from '@/lib/kiblat/math';
import {
  formatJabatanWithStatus,
  type PejabatTtdOption,
  type StatusPejabatTtd,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';
import {
  STATUS_PENGUKURAN_KIBLAT_OPTIONS,
  buildDefaultKiblatChecklist,
  mergeKiblatChecklist,
  type PengukuranKiblatItem,
  type StatusPengukuranKiblat,
} from '@/lib/kiblat/permohonan-types';
import { savePengukuranKiblatItem } from '@/app/admin/kebimasislaman/_actions/pengukuran-kiblat';

interface PengukuranKiblatFormModalProps {
  open: boolean;
  editItem: PengukuranKiblatItem | null;
  kecamatanOptions: string[];
  pejabatOptions: PejabatTtdOption[];
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  onClose: () => void;
  onSaved: (item: PengukuranKiblatItem, isEdit: boolean) => void;
}

async function uploadKiblatFile(
  file: File,
  folder: 'permohonan' | 'persyaratan' | 'foto-ukur' | 'sertifikat-final'
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await fetch('/api/kebimasislaman/pengukuran-kiblat/upload', {
    method: 'POST',
    body: fd,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Gagal mengunggah berkas.');
  }
  return { url: json.url, name: json.name || file.name };
}

function parseNum(v: string): number | null {
  const clean = v.replace(',', '.').trim();
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export default function PengukuranKiblatFormModal({
  open,
  editItem,
  kecamatanOptions,
  pejabatOptions,
  kepalaKantor,
  kasiBimas,
  currentUser,
  onClose,
  onSaved,
}: PengukuranKiblatFormModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Permohonan & 3 Syarat SP
  const [namaMasjid, setNamaMasjid] = useState('');
  const [jenisLembaga, setJenisLembaga] = useState<'MASJID' | 'MUSHALLA'>('MASJID');
  const [kecamatan, setKecamatan] = useState('');
  const [desa, setDesa] = useState('');
  const [alamat, setAlamat] = useState('');
  const [namaPemohon, setNamaPemohon] = useState('');
  const [noHp, setNoHp] = useState('');
  const [noPermohonan, setNoPermohonan] = useState('');
  const [tglPermohonan, setTglPermohonan] = useState('');
  const [tglBerkasLengkap, setTglBerkasLengkap] = useState('');
  const [noTiketPtsp, setNoTiketPtsp] = useState('');
  const [filePermohonanUrl, setFilePermohonanUrl] = useState<string | null>(null);
  const [filePermohonanName, setFilePermohonanName] = useState<string | null>(null);
  const [uploadingPermohonan, setUploadingPermohonan] = useState(false);
  const [checklist, setChecklist] = useState<SyaratChecklistItem[]>(() =>
    buildDefaultKiblatChecklist()
  );
  const [uploadingSyaratKey, setUploadingSyaratKey] = useState<string | null>(null);

  // Step 2: Pengukuran Lapangan
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [luStr, setLuStr] = useState('');
  const [btStr, setBtStr] = useState('');
  const [elevasiStr, setElevasiStr] = useState('');
  const [azBangunanStr, setAzBangunanStr] = useState('');
  const [azKiblatStr, setAzKiblatStr] = useState('');
  const [tglUkur, setTglUkur] = useState('');
  const [petugas, setPetugas] = useState('');
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [fotoName, setFotoName] = useState<string | null>(null);
  const [uploadingFoto, setUploadingFoto] = useState(false);

  // Step 3: Register & Pejabat TTD
  const [nomorRegister, setNomorRegister] = useState('');
  const [tglTerbit, setTglTerbit] = useState('');
  const [statusPejabat, setStatusPejabat] = useState<StatusPejabatTtd>('Definitif');
  const [pejabatNama, setPejabatNama] = useState('');
  const [pejabatNip, setPejabatNip] = useState('');
  const [pejabatJabatan, setPejabatJabatan] = useState('');
  const [status, setStatus] = useState<StatusPengukuranKiblat>('Menunggu Pengukuran');
  const [catatan, setCatatan] = useState('');

  // Step 4: File Final
  const [fileFinalUrl, setFileFinalUrl] = useState<string | null>(null);
  const [fileFinalName, setFileFinalName] = useState<string | null>(null);
  const [uploadingFinal, setUploadingFinal] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setErrorMsg(null);
    const today = new Date().toISOString().slice(0, 10);

    if (editItem) {
      setNamaMasjid(editItem.nama_masjid);
      setJenisLembaga(editItem.jenis_lembaga);
      setKecamatan(editItem.kecamatan || '');
      setDesa(editItem.desa_kelurahan || '');
      setAlamat(editItem.alamat || '');
      setNamaPemohon(editItem.nama_pemohon || '');
      setNoHp(editItem.no_hp_pemohon || '');
      setNoPermohonan(editItem.nomor_surat_permohonan || '');
      setTglPermohonan(editItem.tanggal_surat_permohonan || today);
      setTglBerkasLengkap(editItem.tanggal_berkas_lengkap || '');
      setNoTiketPtsp(editItem.nomor_tiket_ptsp || '');
      setFilePermohonanUrl(editItem.file_surat_permohonan_url);
      setFilePermohonanName(editItem.file_surat_permohonan_name);
      setChecklist(mergeKiblatChecklist(editItem.persyaratan_checklist));

      setLatStr(editItem.latitude !== null ? String(editItem.latitude) : '');
      setLngStr(editItem.longitude !== null ? String(editItem.longitude) : '');
      setLuStr(editItem.lintang_utara || '');
      setBtStr(editItem.bujur_timur || '');
      setElevasiStr(editItem.elevasi_tempat !== null ? String(editItem.elevasi_tempat) : '');
      setAzBangunanStr(editItem.azimut_bangunan !== null ? String(editItem.azimut_bangunan) : '');
      setAzKiblatStr(editItem.azimut_kiblat !== null ? String(editItem.azimut_kiblat) : '');
      setTglUkur(editItem.tanggal_pengukuran || '');
      setPetugas(editItem.petugas_pengukur || '');
      setFotoUrl(editItem.foto_pengukuran_url);
      setFotoName(editItem.foto_pengukuran_name);

      setNomorRegister(editItem.nomor_register || '');
      setTglTerbit(editItem.tanggal_terbit_sertifikat || '');
      setStatusPejabat(editItem.status_pejabat || 'Definitif');
      setPejabatNama(editItem.pejabat_nama || kepalaKantor.nama || '');
      setPejabatNip(editItem.pejabat_nip || kepalaKantor.nip || '');
      setPejabatJabatan(
        (editItem.pejabat_jabatan || kepalaKantor.jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato').replace(
          /^(Plt\.?|Plh\.?)\s+/i,
          ''
        )
      );
      setStatus(editItem.status);
      setCatatan(editItem.catatan || '');
      setFileFinalUrl(editItem.file_final_url);
      setFileFinalName(editItem.file_final_name);
    } else {
      setNamaMasjid('');
      setJenisLembaga('MASJID');
      setKecamatan('');
      setDesa('');
      setAlamat('');
      setNamaPemohon('');
      setNoHp('');
      setNoPermohonan('');
      setTglPermohonan(today);
      setTglBerkasLengkap('');
      setNoTiketPtsp('');
      setFilePermohonanUrl(null);
      setFilePermohonanName(null);
      setChecklist(buildDefaultKiblatChecklist());

      setLatStr('');
      setLngStr('');
      setLuStr('');
      setBtStr('');
      setElevasiStr('');
      setAzBangunanStr('');
      setAzKiblatStr('');
      setTglUkur('');
      setPetugas('');
      setFotoUrl(null);
      setFotoName(null);

      setNomorRegister('');
      setTglTerbit('');
      setStatusPejabat('Definitif');
      setPejabatNama(kepalaKantor.nama || '');
      setPejabatNip(kepalaKantor.nip || '');
      setPejabatJabatan(
        kepalaKantor.jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
      );
      setStatus('Menunggu Pengukuran');
      setCatatan('');
      setFileFinalUrl(null);
      setFileFinalName(null);
    }
  }, [open, editItem, kepalaKantor]);

  if (!open) return null;

  const effectiveJabatan = formatJabatanWithStatus(pejabatJabatan, statusPejabat);

  const handleHitungKiblatOtomatis = () => {
    const lat = parseNum(latStr);
    const lng = parseNum(lngStr);
    if (lat === null || lng === null) {
      setErrorMsg('Isi Latitude dan Longitude terlebih dahulu untuk menghitung Azimut Kiblat.');
      return;
    }
    setErrorMsg(null);
    const az = hitungAzimutKiblatOtomatis(lat, lng);
    if (az !== null) {
      setAzKiblatStr(az.toFixed(4));
    }
    setLuStr(decimalToDmsString(lat, 'lat'));
    setBtStr(decimalToDmsString(lng, 'lon'));
  };

  const handleUploadPermohonan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPermohonan(true);
    setErrorMsg(null);
    try {
      const res = await uploadKiblatFile(file, 'permohonan');
      setFilePermohonanUrl(res.url);
      setFilePermohonanName(res.name);
      setChecklist((prev) =>
        prev.map((c) =>
          c.key === 'surat_permohonan'
            ? { ...c, terpenuhi: true, file_url: res.url, file_name: res.name }
            : c
        )
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah berkas.');
    } finally {
      setUploadingPermohonan(false);
      e.target.value = '';
    }
  };

  const handleUploadSyarat = async (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSyaratKey(key);
    setErrorMsg(null);
    try {
      const res = await uploadKiblatFile(file, 'persyaratan');
      setChecklist((prev) =>
        prev.map((c) =>
          c.key === key ? { ...c, terpenuhi: true, file_url: res.url, file_name: res.name } : c
        )
      );
      if (key === 'surat_permohonan') {
        setFilePermohonanUrl(res.url);
        setFilePermohonanName(res.name);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah berkas syarat.');
    } finally {
      setUploadingSyaratKey(null);
      e.target.value = '';
    }
  };

  const handleUploadFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFoto(true);
    setErrorMsg(null);
    try {
      const res = await uploadKiblatFile(file, 'foto-ukur');
      setFotoUrl(res.url);
      setFotoName(res.name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah foto.');
    } finally {
      setUploadingFoto(false);
      e.target.value = '';
    }
  };

  const handleUploadFinal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFinal(true);
    setErrorMsg(null);
    try {
      const res = await uploadKiblatFile(file, 'sertifikat-final');
      setFileFinalUrl(res.url);
      setFileFinalName(res.name);
      setStatus('Selesai');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah sertifikat final.');
    } finally {
      setUploadingFinal(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!namaMasjid.trim()) {
      setStep(1);
      setErrorMsg('Nama Masjid / Mushalla Baru wajib diisi pada Tab 1.');
      return;
    }

    const azBang = parseNum(azBangunanStr);
    const azKib = parseNum(azKiblatStr);
    const { selisih } = hitungPenyimpanganNormalized(azBang, azKib);

    setSaving(true);
    const res = await savePengukuranKiblatItem({
      id: editItem?.id,
      nama_masjid: namaMasjid,
      jenis_lembaga: jenisLembaga,
      kecamatan: kecamatan || null,
      desa_kelurahan: desa || null,
      alamat: alamat || null,
      nama_pemohon: namaPemohon || null,
      no_hp_pemohon: noHp || null,
      nomor_surat_permohonan: noPermohonan || null,
      tanggal_surat_permohonan: tglPermohonan || null,
      tanggal_berkas_lengkap: tglBerkasLengkap || null,
      nomor_tiket_ptsp: noTiketPtsp || null,
      file_surat_permohonan_url: filePermohonanUrl,
      file_surat_permohonan_name: filePermohonanName,
      persyaratan_checklist: checklist,
      latitude: parseNum(latStr),
      longitude: parseNum(lngStr),
      lintang_utara: luStr || null,
      bujur_timur: btStr || null,
      elevasi_tempat: parseNum(elevasiStr),
      azimut_bangunan: azBang,
      azimut_kiblat: azKib,
      penyimpangan: selisih,
      tanggal_pengukuran: tglUkur || null,
      petugas_pengukur: petugas || null,
      foto_pengukuran_url: fotoUrl,
      foto_pengukuran_name: fotoName,
      nomor_register: nomorRegister || null,
      tanggal_terbit_sertifikat: tglTerbit || null,
      pejabat_nama: pejabatNama || null,
      pejabat_nip: pejabatNip || null,
      pejabat_jabatan: effectiveJabatan || pejabatJabatan || null,
      status_pejabat: statusPejabat,
      file_final_url: fileFinalUrl,
      file_final_name: fileFinalName,
      status,
      catatan: catatan || null,
      pj_nama: editItem?.pj_nama || currentUser.nama || null,
      pj_nip: editItem?.pj_nip || currentUser.nip || null,
      kasi_nama: editItem?.kasi_nama || kasiBimas.nama || null,
      kasi_nip: editItem?.kasi_nip || kasiBimas.nip || null,
    });
    setSaving(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || 'Gagal menyimpan data pengukuran arah kiblat.');
      return;
    }
    onSaved(res.data, Boolean(editItem));
  };

  const busyUploading =
    uploadingPermohonan || Boolean(uploadingSyaratKey) || uploadingFoto || uploadingFinal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {editItem
                ? 'Edit Permohonan Pengukuran Arah Kiblat'
                : 'Tambah Permohonan Pengukuran Arah Kiblat (Masjid Baru)'}
            </h2>
            <p className="text-xs text-emerald-100">
              Layanan berdasarkan permohonan masyarakat/panitia pembangunan — Target SLA 2 Hari Kerja (Gratis).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
          {[
            { id: 1 as const, label: '1. Permohonan & 3 Syarat SP', icon: ClipboardCheck },
            { id: 2 as const, label: '2. Pengukuran Lapangan', icon: Compass },
            { id: 3 as const, label: '3. Register & Pejabat TTD', icon: PenTool },
            { id: 4 as const, label: '4. Sertifikat Final', icon: FileCheck2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStep(t.id)}
                className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
                  step === t.id
                    ? 'bg-white text-emerald-800 border-emerald-600'
                    : 'text-slate-500 border-transparent hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Jenis</label>
                    <select
                      value={jenisLembaga}
                      onChange={(e) => setJenisLembaga(e.target.value as 'MASJID' | 'MUSHALLA')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="MASJID">Masjid Baru</option>
                      <option value="MUSHALLA">Mushalla Baru</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Masjid / Mushalla Baru <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={namaMasjid}
                      onChange={(e) => setNamaMasjid(e.target.value)}
                      placeholder="Misal: Masjid Nurul Iman"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Kecamatan</label>
                    <input
                      type="text"
                      list="pk-kec-list"
                      value={kecamatan}
                      onChange={(e) => setKecamatan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <datalist id="pk-kec-list">
                      {kecamatanOptions.map((k) => (
                        <option key={k} value={k} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Desa / Kelurahan</label>
                    <input
                      type="text"
                      value={desa}
                      onChange={(e) => setDesa(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">No. HP Pemohon</label>
                    <input
                      type="text"
                      value={noHp}
                      onChange={(e) => setNoHp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Lokasi</label>
                    <input
                      type="text"
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Pemohon / Panitia</label>
                    <input
                      type="text"
                      value={namaPemohon}
                      onChange={(e) => setNamaPemohon(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">No. Surat Permohonan</label>
                    <input
                      type="text"
                      value={noPermohonan}
                      onChange={(e) => setNoPermohonan(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Tgl. Permohonan</label>
                    <input
                      type="date"
                      value={tglPermohonan}
                      onChange={(e) => setTglPermohonan(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Tgl. Berkas Lengkap</label>
                    <input
                      type="date"
                      value={tglBerkasLengkap}
                      onChange={(e) => setTglBerkasLengkap(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">No. Tiket PTSP</label>
                    <input
                      type="text"
                      value={noTiketPtsp}
                      onChange={(e) => setNoTiketPtsp(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Upload Surat Permohonan */}
                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-950">Upload Surat Permohonan</p>
                      <p className="text-[11px] text-emerald-700/80">Format PDF / JPG / PNG (maks. 10 MB)</p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      {uploadingPermohonan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {filePermohonanUrl ? 'Ganti File' : 'Upload File'}
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={handleUploadPermohonan} disabled={uploadingPermohonan} className="hidden" />
                    </label>
                  </div>
                  {filePermohonanUrl && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs">
                      <span className="truncate font-medium text-slate-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        {filePermohonanName}
                      </span>
                      <div className="flex items-center gap-2">
                        <a href={filePermohonanUrl} target="_blank" rel="noreferrer" className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1">
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                        <button type="button" onClick={() => { setFilePermohonanUrl(null); setFilePermohonanName(null); }} className="text-rose-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Checklist 3 Syarat SP */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-800">Checklist 3 Syarat Standar Pelayanan</p>
                    <span className="text-[11px] font-bold text-emerald-700">
                      {checklist.filter((c) => c.terpenuhi).length} / {checklist.length} lengkap
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {checklist.map((c) => (
                      <div key={c.key} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="flex items-start gap-2.5 cursor-pointer flex-1 text-xs">
                          <input
                            type="checkbox"
                            checked={c.terpenuhi}
                            onChange={() =>
                              setChecklist((prev) =>
                                prev.map((it) =>
                                  it.key === c.key ? { ...it, terpenuhi: !it.terpenuhi } : it
                                )
                              )
                            }
                            className="mt-0.5 rounded border-slate-300 text-emerald-600"
                          />
                          <span className={c.terpenuhi ? 'font-semibold text-emerald-900' : 'text-slate-700'}>
                            {c.label}
                          </span>
                        </label>
                        <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                          {c.file_url && (
                            <a href={c.file_url} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                              Lihat <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                          <label className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer inline-flex items-center gap-1">
                            {uploadingSyaratKey === c.key ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                            {c.file_url ? 'Ganti' : 'Upload'}
                            <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => handleUploadSyarat(c.key, e)} disabled={uploadingSyaratKey === c.key} className="hidden" />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-xs font-bold text-emerald-900">
                    Input Koordinat GPS Lokasi & Hitung Azimut Kiblat Otomatis
                  </p>
                  <button
                    type="button"
                    onClick={handleHitungKiblatOtomatis}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <Calculator className="w-3.5 h-3.5" /> Hitung Azimut Kiblat
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Latitude (Desimal)</label>
                    <input type="text" value={latStr} onChange={(e) => setLatStr(e.target.value)} placeholder="0.4803845" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Lintang Utara (DMS)</label>
                    <input type="text" value={luStr} onChange={(e) => setLuStr(e.target.value)} placeholder="00° 28' 49.38&quot; LU" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Longitude (Desimal)</label>
                    <input type="text" value={lngStr} onChange={(e) => setLngStr(e.target.value)} placeholder="121.9297993" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Bujur Timur (DMS)</label>
                    <input type="text" value={btStr} onChange={(e) => setBtStr(e.target.value)} placeholder="121° 55' 47.28&quot; BT" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Azimut Kiblat (°)</label>
                    <input type="text" value={azKiblatStr} onChange={(e) => setAzKiblatStr(e.target.value)} placeholder="291.5504" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-emerald-900" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Azimut Bangunan (° Opsional)</label>
                    <input type="text" value={azBangunanStr} onChange={(e) => setAzBangunanStr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Elevasi Tempat (m)</label>
                    <input type="text" value={elevasiStr} onChange={(e) => setElevasiStr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Pengukuran</label>
                    <input type="date" value={tglUkur} onChange={(e) => setTglUkur(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tim / Petugas Pengukur</label>
                    <input type="text" value={petugas} onChange={(e) => setPetugas(e.target.value)} placeholder="Nama petugas pengukuran lapangan" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>

                <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-800">Upload Foto Pengukuran / Tanda Shafarah</p>
                    <p className="text-[11px] text-slate-500">
                      {fotoName ? `Terunggah: ${fotoName}` : 'Format JPG / PNG / PDF'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {fotoUrl && (
                      <a href={fotoUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1">
                        Lihat <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer">
                      {uploadingFoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {fotoUrl ? 'Ganti Foto' : 'Upload Foto'}
                      <input type="file" accept="image/jpeg,image/png,image/webp,.pdf" onChange={handleUploadFoto} disabled={uploadingFoto} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nomor Register Sertifikat</label>
                    <input type="text" value={nomorRegister} onChange={(e) => setNomorRegister(e.target.value)} placeholder="B-xxxx/Kk.30.03/BA.01/xx/2026" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Terbit Sertifikat</label>
                    <input type="date" value={tglTerbit} onChange={(e) => setTglTerbit(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">Pejabat Penandatangan (TTD)</p>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const found = pejabatOptions.find((p) => p.id === e.target.value);
                        if (found) {
                          setPejabatNama(found.nama);
                          setPejabatNip(found.nip);
                          setPejabatJabatan(found.jabatan.replace(/^(Plt\.?|Plh\.?)\s+/i, ''));
                        }
                      }}
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs"
                    >
                      <option value="">— Pilih dari Daftar Pejabat —</option>
                      {pejabatOptions.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <select value={statusPejabat} onChange={(e) => setStatusPejabat(e.target.value as StatusPejabatTtd)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold">
                      <option value="Definitif">Definitif</option>
                      <option value="Plt.">Plt.</option>
                      <option value="Plh.">Plh.</option>
                    </select>
                    <input type="text" value={pejabatNama} onChange={(e) => setPejabatNama(e.target.value)} placeholder="Nama Pejabat" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
                    <input type="text" value={pejabatNip} onChange={(e) => setPejabatNip(e.target.value)} placeholder="NIP" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono" />
                  </div>
                  <input type="text" value={pejabatJabatan} onChange={(e) => setPejabatJabatan(e.target.value)} placeholder="Jabatan Induk" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
                  <p className="text-[10px] font-semibold text-emerald-700">Akan tercetak sebagai: {effectiveJabatan || '-'}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Status Layanan</label>
                    <select value={status} onChange={(e) => setStatus(e.target.value as StatusPengukuranKiblat)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                      {STATUS_PENGUKURAN_KIBLAT_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
                    <input type="text" value={catatan} onChange={(e) => setCatatan(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-blue-950">Upload Sertifikat Final (TTD / TTE BSrE)</p>
                      <p className="text-xs text-blue-800/80">Mengunggah file final otomatis mengubah status menjadi <strong>Selesai</strong>.</p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      {uploadingFinal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {fileFinalUrl ? 'Ganti Sertifikat Final' : 'Upload Sertifikat Final'}
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={handleUploadFinal} disabled={uploadingFinal} className="hidden" />
                    </label>
                  </div>
                  {fileFinalUrl && (
                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-xs">
                      <span className="truncate font-bold text-slate-700">{fileFinalName}</span>
                      <a href={fileFinalUrl} target="_blank" rel="noreferrer" className="text-blue-700 font-bold hover:underline inline-flex items-center gap-1">
                        Lihat <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <p className="font-bold text-slate-800">Ringkasan Permohonan Pengukuran</p>
                  <p><strong>Lokasi:</strong> {namaMasjid || '-'} ({kecamatan || '-'})</p>
                  <p><strong>Pemohon:</strong> {namaPemohon || '-'} • No. Surat: {noPermohonan || '-'}</p>
                  <p><strong>Azimut Kiblat:</strong> {azKiblatStr ? `${azKiblatStr}°` : '-'} • Tgl. Ukur: {tglUkur || '-'}</p>
                  <p><strong>No. Register:</strong> {nomorRegister || '-'} • Status: <strong>{status}</strong></p>
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
            <div className="flex gap-2">
              {step > 1 && (
                <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)} className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold">
                  ← Sebelumnya
                </button>
              )}
              {step < 4 && (
                <button type="button" onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)} className="px-3.5 py-2 rounded-xl border border-emerald-300 text-emerald-800 text-xs font-bold">
                  Langkah Berikutnya →
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold">
                Batal
              </button>
              <button type="submit" disabled={saving || busyUploading} className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Menyimpan...' : editItem ? 'Simpan Perubahan' : 'Simpan Permohonan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
