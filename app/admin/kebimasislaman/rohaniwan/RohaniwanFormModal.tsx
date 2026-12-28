'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
  UserCheck,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  JENIS_LAYANAN_OPTIONS,
  STATUS_LAYANAN_OPTIONS,
  PERAN_PETUGAS_OPTIONS,
  createEmptyPetugas,
  type FotoKegiatanItem,
  type JenisLayananRohaniwan,
  type LayananRohaniwanItem,
  type PejabatSigner,
  type PeranPetugas,
  type PetugasRohaniwan,
  type RohaniwanDaftarPetugasItem,
  type RohaniwanPejabatItem,
  type StatusLayananRohaniwan,
} from '@/lib/rohaniwan/types';
import { saveRohaniwanItem } from '@/app/admin/kebimasislaman/_actions/rohaniwan';

interface RohaniwanFormModalProps {
  open: boolean;
  initialTab: 'permohonan' | 'pelaksanaan';
  editItem: LayananRohaniwanItem | null;
  daftarPetugasList: RohaniwanDaftarPetugasItem[];
  pejabatList: RohaniwanPejabatItem[];
  kasiBimas: PejabatSigner;
  currentUser: { nama: string; nip: string };
  onClose: () => void;
  onSaved: (item: LayananRohaniwanItem, isEdit: boolean) => void;
}

async function compressPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 450 * 1024) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          const baseName = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

async function uploadToServer(
  file: File,
  folder: 'surat-permohonan' | 'surat-tugas' | 'foto-kegiatan'
): Promise<{ url: string; name: string }> {
  const toSend = folder === 'foto-kegiatan' ? await compressPhoto(file) : file;
  const fd = new FormData();
  fd.append('file', toSend);
  fd.append('folder', folder);

  const res = await fetch('/api/kebimasislaman/rohaniwan/upload', {
    method: 'POST',
    body: fd,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Gagal mengunggah file.');
  }
  return { url: json.url, name: json.name || file.name };
}

export default function RohaniwanFormModal({
  open,
  initialTab,
  editItem,
  daftarPetugasList,
  pejabatList,
  kasiBimas,
  currentUser,
  onClose,
  onSaved,
}: RohaniwanFormModalProps) {
  const [tab, setTab] = useState<'permohonan' | 'pelaksanaan'>(initialTab);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Permohonan fields
  const [jenisLayanan, setJenisLayanan] = useState<JenisLayananRohaniwan>('ROHANIWAN_DAN_PEMBACA_DOA');
  const [instansiPemohon, setInstansiPemohon] = useState('');
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState('');
  const [namaKegiatan, setNamaKegiatan] = useState('');
  const [tanggalKegiatan, setTanggalKegiatan] = useState('');
  const [waktuKegiatan, setWaktuKegiatan] = useState('');
  const [tempatKegiatan, setTempatKegiatan] = useState('');
  const [status, setStatus] = useState<StatusLayananRohaniwan>('Menunggu');
  const [catatan, setCatatan] = useState('');
  const [spUrl, setSpUrl] = useState<string | null>(null);
  const [spName, setSpName] = useState<string | null>(null);
  const [uploadingSp, setUploadingSp] = useState(false);

  // Pelaksanaan fields
  const [petugasList, setPetugasList] = useState<PetugasRohaniwan[]>([]);
  const [stUrl, setStUrl] = useState<string | null>(null);
  const [stName, setStName] = useState<string | null>(null);
  const [uploadingSt, setUploadingSt] = useState(false);
  const [fotos, setFotos] = useState<FotoKegiatanItem[]>([]);
  const [uploadingFoto, setUploadingFoto] = useState(false);

  // TTD fields
  const [pjNama, setPjNama] = useState('');
  const [pjNip, setPjNip] = useState('');
  const [pjJabatan, setPjJabatan] = useState('Penanggung Jawab');
  const [kasiNama, setKasiNama] = useState('');
  const [kasiNip, setKasiNip] = useState('');
  const [kasiJabatan, setKasiJabatan] = useState('Kepala Seksi Bimas Islam');

  const kasiOptions = pejabatList.filter((p) => p.kategori === 'KEPALA_SEKSI' && p.is_active);
  const pjOptions = pejabatList.filter((p) => p.kategori === 'PENANGGUNG_JAWAB' && p.is_active);
  const activeRohaniwanOptions = daftarPetugasList.filter((d) => d.is_active);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setErrorMsg(null);
    const today = new Date().toISOString().slice(0, 10);

    if (editItem) {
      setJenisLayanan(editItem.jenis_layanan);
      setInstansiPemohon(editItem.instansi_pemohon);
      setNomorSurat(editItem.nomor_surat_permohonan);
      setTanggalSurat(editItem.tanggal_surat_permohonan || today);
      setNamaKegiatan(editItem.nama_kegiatan);
      setTanggalKegiatan(editItem.tanggal_kegiatan || today);
      setWaktuKegiatan(editItem.waktu_kegiatan);
      setTempatKegiatan(editItem.tempat_kegiatan);
      setStatus(editItem.status);
      setCatatan(editItem.catatan || '');
      setSpUrl(editItem.file_surat_permohonan_url);
      setSpName(editItem.file_surat_permohonan_name);
      setPetugasList(
        editItem.petugas_list.length > 0
          ? editItem.petugas_list.map((p) => ({ ...p }))
          : [createEmptyPetugas('Rohaniwan')]
      );
      setStUrl(editItem.file_surat_tugas_url);
      setStName(editItem.file_surat_tugas_name);
      setFotos(editItem.foto_kegiatan_urls.map((f) => ({ ...f })));
      const defaultPj = pjOptions.find((p) => p.is_default) || pjOptions[0];
      const defaultKasi = kasiOptions.find((p) => p.is_default) || kasiOptions[0];

      setPjNama(editItem.pj_nama || defaultPj?.nama_lengkap || currentUser.nama || '');
      setPjNip(editItem.pj_nip || defaultPj?.nip || currentUser.nip || '');
      setPjJabatan(editItem.pj_jabatan || defaultPj?.jabatan || 'Penanggung Jawab');
      setKasiNama(editItem.kasi_nama || defaultKasi?.nama_lengkap || kasiBimas.nama || '');
      setKasiNip(editItem.kasi_nip || defaultKasi?.nip || kasiBimas.nip || '');
      setKasiJabatan(
        editItem.kasi_jabatan || defaultKasi?.jabatan || kasiBimas.jabatan || 'Kepala Seksi Bimas Islam'
      );
    } else {
      const defaultPj = pjOptions.find((p) => p.is_default) || pjOptions[0];
      const defaultKasi = kasiOptions.find((p) => p.is_default) || kasiOptions[0];

      setJenisLayanan('ROHANIWAN_DAN_PEMBACA_DOA');
      setInstansiPemohon('');
      setNomorSurat('');
      setTanggalSurat(today);
      setNamaKegiatan('');
      setTanggalKegiatan(today);
      setWaktuKegiatan('09.00 WITA s.d. Selesai');
      setTempatKegiatan('');
      setStatus('Menunggu');
      setCatatan('');
      setSpUrl(null);
      setSpName(null);
      setPetugasList([createEmptyPetugas('Rohaniwan')]);
      setStUrl(null);
      setStName(null);
      setFotos([]);
      setPjNama(defaultPj?.nama_lengkap || currentUser.nama || '');
      setPjNip(defaultPj?.nip || currentUser.nip || '');
      setPjJabatan(defaultPj?.jabatan || 'Penanggung Jawab');
      setKasiNama(defaultKasi?.nama_lengkap || kasiBimas.nama || '');
      setKasiNip(defaultKasi?.nip || kasiBimas.nip || '');
      setKasiJabatan(defaultKasi?.jabatan || kasiBimas.jabatan || 'Kepala Seksi Bimas Islam');
    }
  }, [open, initialTab, editItem, currentUser, kasiBimas]);

  if (!open) return null;

  const handleUploadSp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSp(true);
    setErrorMsg(null);
    try {
      const res = await uploadToServer(file, 'surat-permohonan');
      setSpUrl(res.url);
      setSpName(res.name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal upload Surat Permohonan.');
    } finally {
      setUploadingSp(false);
      e.target.value = '';
    }
  };

  const handleUploadSt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSt(true);
    setErrorMsg(null);
    try {
      const res = await uploadToServer(file, 'surat-tugas');
      setStUrl(res.url);
      setStName(res.name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal upload Surat Tugas.');
    } finally {
      setUploadingSt(false);
      e.target.value = '';
    }
  };

  const handleUploadFotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingFoto(true);
    setErrorMsg(null);
    try {
      const uploaded: FotoKegiatanItem[] = [];
      for (const file of files) {
        const res = await uploadToServer(file, 'foto-kegiatan');
        uploaded.push({ url: res.url, name: res.name, caption: '' });
      }
      setFotos((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal upload Foto Kegiatan.');
    } finally {
      setUploadingFoto(false);
      e.target.value = '';
    }
  };

  const handleAddPetugas = () => {
    const nextDefault: PeranPetugas =
      jenisLayanan === 'PEMBACA_DOA'
        ? 'Pembaca Doa'
        : petugasList.length === 1 && jenisLayanan === 'ROHANIWAN_DAN_PEMBACA_DOA'
          ? 'Pembaca Doa'
          : 'Rohaniwan';
    setPetugasList((prev) => [...prev, createEmptyPetugas(nextDefault)]);
  };

  const handleRemovePetugas = (id: string) => {
    setPetugasList((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUpdatePetugas = (id: string, patch: Partial<PetugasRohaniwan>) => {
    setPetugasList((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handlePickPegawai = (petugasId: string, pegawaiId: string) => {
    if (!pegawaiId) {
      handleUpdatePetugas(petugasId, { pegawai_id: null });
      return;
    }
    const found = activeRohaniwanOptions.find((p) => p.pegawai_id === pegawaiId);
    if (!found) return;
    handleUpdatePetugas(petugasId, {
      pegawai_id: found.pegawai_id,
      nama_lengkap: found.nama_lengkap,
      nip: found.nip,
      pangkat_gol: found.pangkat_gol,
      jabatan: found.jabatan,
      peran: found.peran_default,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!instansiPemohon.trim() || !nomorSurat.trim() || !namaKegiatan.trim() || !tempatKegiatan.trim()) {
      setTab('permohonan');
      setErrorMsg('Lengkapi field wajib pada tab Permohonan terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveRohaniwanItem({
        id: editItem?.id,
        jenis_layanan: jenisLayanan,
        instansi_pemohon: instansiPemohon,
        nomor_surat_permohonan: nomorSurat,
        tanggal_surat_permohonan: tanggalSurat,
        nama_kegiatan: namaKegiatan,
        tanggal_kegiatan: tanggalKegiatan,
        waktu_kegiatan: waktuKegiatan,
        tempat_kegiatan: tempatKegiatan,
        file_surat_permohonan_url: spUrl,
        file_surat_permohonan_name: spName,
        petugas_list: petugasList.filter((p) => p.nama_lengkap.trim().length > 0),
        file_surat_tugas_url: stUrl,
        file_surat_tugas_name: stName,
        foto_kegiatan_urls: fotos,
        status,
        catatan,
        pj_nama: pjNama,
        pj_nip: pjNip,
        pj_jabatan: pjJabatan,
        kasi_nama: kasiNama,
        kasi_nip: kasiNip,
        kasi_jabatan: kasiJabatan,
      });

      if (!res.success || !res.data) {
        setErrorMsg(res.error || 'Gagal menyimpan data.');
        return;
      }

      onSaved(res.data, Boolean(editItem));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan saat menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const busyUploading = uploadingSp || uploadingSt || uploadingFoto;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {editItem ? 'Edit Layanan Rohaniwan & Pembaca Doa' : 'Tambah Permohonan Rohaniwan & Pembaca Doa'}
            </h2>
            <p className="text-xs text-emerald-100/90">
              Kelola data surat permohonan, penugasan petugas, dokumen, dan foto dokumentasi kegiatan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition shrink-0"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('permohonan')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
              tab === 'permohonan'
                ? 'bg-white text-emerald-800 border-emerald-600 shadow-xs'
                : 'text-slate-500 border-transparent hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            1. Data Permohonan
          </button>
          <button
            type="button"
            onClick={() => setTab('pelaksanaan')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
              tab === 'pelaksanaan'
                ? 'bg-white text-emerald-800 border-emerald-600 shadow-xs'
                : 'text-slate-500 border-transparent hover:text-slate-800'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            2. Pelaksanaan & Dokumen
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {tab === 'permohonan' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Jenis Layanan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={jenisLayanan}
                      onChange={(e) => setJenisLayanan(e.target.value as JenisLayananRohaniwan)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {JENIS_LAYANAN_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Status Permohonan
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as StatusLayananRohaniwan)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {STATUS_LAYANAN_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    1. Instansi / Lembaga Pemohon <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={instansiPemohon}
                    onChange={(e) => setInstansiPemohon(e.target.value)}
                    placeholder="Contoh: Pemerintah Kabupaten Pohuwato / BKPSDM / Pengadilan Negeri"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      2. Nomor Surat Permohonan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={nomorSurat}
                      onChange={(e) => setNomorSurat(e.target.value)}
                      placeholder="Contoh: 800/123/BKPSDM/XII/2026"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      3. Tanggal Surat Permohonan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={tanggalSurat}
                      onChange={(e) => setTanggalSurat(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    4. Nama Kegiatan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={namaKegiatan}
                    onChange={(e) => setNamaKegiatan(e.target.value)}
                    placeholder="Contoh: Pelantikan & Pengambilan Sumpah Jabatan Pejabat Administrator"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      5. Tanggal Kegiatan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={tanggalKegiatan}
                      onChange={(e) => setTanggalKegiatan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      6. Waktu Kegiatan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={waktuKegiatan}
                      onChange={(e) => setWaktuKegiatan(e.target.value)}
                      placeholder="Contoh: 09.00 WITA s.d. Selesai"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    7. Tempat Kegiatan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={tempatKegiatan}
                    onChange={(e) => setTempatKegiatan(e.target.value)}
                    placeholder="Contoh: Gedung Panua Kantor Bupati Pohuwato"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Upload Surat Permohonan */}
                <div className="p-4 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-emerald-900">
                        8. Upload File Surat Permohonan (PDF / JPG / PNG)
                      </p>
                      <p className="text-[11px] text-emerald-700/80">Maksimal 10 MB.</p>
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                      {uploadingSp ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingSp ? 'Mengunggah...' : spUrl ? 'Ganti File' : 'Pilih File'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadSp}
                        disabled={uploadingSp}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {spUrl && (
                    <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {spName || 'Surat Permohonan terunggah'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={spUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setSpUrl(null);
                            setSpName(null);
                          }}
                          className="text-rose-500 hover:text-rose-700 p-1"
                          title="Hapus file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Catatan / Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Pakaian PSL/PDH, kontak panitia, dll."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Petugas Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800">Petugas Pelaksana</h3>
                      <p className="text-[11px] text-slate-500">
                        Pilih dari daftar pegawai untuk mengisi otomatis, atau ketik manual untuk petugas non-ASN.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddPetugas}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Petugas
                    </button>
                  </div>

                  {petugasList.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                      Belum ada petugas ditambahkan. Klik tombol &ldquo;Tambah Petugas&rdquo; di atas.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {petugasList.map((ptg, idx) => (
                        <div
                          key={ptg.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-emerald-800">
                              Petugas #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePetugas(ptg.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Hapus
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Ambil Cepat dari Daftar Rohaniwan & Doa (Opsional)
                              </label>
                              <select
                                value={ptg.pegawai_id || ''}
                                onChange={(e) => handlePickPegawai(ptg.id, e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              >
                                <option value="">
                                  {activeRohaniwanOptions.length > 0
                                    ? '— Pilih dari Daftar Rohaniwan / Input Manual —'
                                    : '— Belum ada Daftar Rohaniwan (Input Manual) —'}
                                </option>
                                {activeRohaniwanOptions.map((peg) => (
                                  <option key={peg.id} value={peg.pegawai_id}>
                                    {peg.nama_lengkap} {peg.nip ? `(${peg.nip})` : ''} — {peg.peran_default}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Peran Petugas
                              </label>
                              <select
                                value={ptg.peran}
                                onChange={(e) =>
                                  handleUpdatePetugas(ptg.id, {
                                    peran: e.target.value as PeranPetugas,
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              >
                                {PERAN_PETUGAS_OPTIONS.map((pr) => (
                                  <option key={pr} value={pr}>
                                    {pr}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                1. Nama Lengkap
                              </label>
                              <input
                                type="text"
                                value={ptg.nama_lengkap}
                                onChange={(e) =>
                                  handleUpdatePetugas(ptg.id, { nama_lengkap: e.target.value })
                                }
                                placeholder="Nama lengkap beserta gelar"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                2. NIP
                              </label>
                              <input
                                type="text"
                                value={ptg.nip}
                                onChange={(e) =>
                                  handleUpdatePetugas(ptg.id, { nip: e.target.value })
                                }
                                placeholder="198501012010011001 (kosongkan jika Non-ASN)"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                3. Pangkat / Golongan
                              </label>
                              <input
                                type="text"
                                value={ptg.pangkat_gol}
                                onChange={(e) =>
                                  handleUpdatePetugas(ptg.id, { pangkat_gol: e.target.value })
                                }
                                placeholder="Contoh: Penata Muda Tk. I / III/b"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                4. Jabatan
                              </label>
                              <input
                                type="text"
                                value={ptg.jabatan}
                                onChange={(e) =>
                                  handleUpdatePetugas(ptg.id, { jabatan: e.target.value })
                                }
                                placeholder="Contoh: Penghulu / Penyuluh Agama Islam"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Dokumen Pelaksanaan */}
                <div className="space-y-4 border-t border-slate-200 pt-5">
                  <h3 className="text-sm font-bold text-slate-800">Dokumen Pelaksanaan</h3>

                  {/* Surat Tugas */}
                  <div className="p-4 rounded-xl border border-dashed border-blue-300 bg-blue-50/40">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-blue-900">
                          Upload File Surat Tugas (PDF / JPG / PNG)
                        </p>
                        <p className="text-[11px] text-blue-700/80">Maksimal 10 MB.</p>
                      </div>
                      <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                        {uploadingSt ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        {uploadingSt ? 'Mengunggah...' : stUrl ? 'Ganti File' : 'Pilih File'}
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          onChange={handleUploadSt}
                          disabled={uploadingSt}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {stUrl && (
                      <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-blue-200">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="text-xs font-medium text-slate-700 truncate">
                            {stName || 'Surat Tugas terunggah'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={stUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                          >
                            Lihat <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setStUrl(null);
                              setStName(null);
                            }}
                            className="text-rose-500 hover:text-rose-700 p-1"
                            title="Hapus file"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Foto Kegiatan */}
                  <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-amber-900">
                          Upload Foto Kegiatan (Bisa Lebih dari 1 Foto)
                        </p>
                        <p className="text-[11px] text-amber-700/80">
                          Format JPG / PNG / WEBP. Foto otomatis dikompres agar ringan di laporan PDF.
                        </p>
                      </div>
                      <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                        {uploadingFoto ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                        {uploadingFoto ? 'Mengunggah...' : 'Tambah Foto'}
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleUploadFotos}
                          disabled={uploadingFoto}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {fotos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {fotos.map((f, idx) => (
                          <div
                            key={`${f.url}_${idx}`}
                            className="bg-white rounded-xl border border-amber-200 overflow-hidden shadow-xs"
                          >
                            <div className="relative h-32 bg-slate-100">
                              <img
                                src={f.url}
                                alt={f.caption || `Foto kegiatan ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setFotos((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white flex items-center justify-center shadow"
                                title="Hapus foto"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="p-2">
                              <input
                                type="text"
                                value={f.caption || ''}
                                onChange={(e) =>
                                  setFotos((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, caption: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder={`Keterangan foto ${idx + 1} (opsional)`}
                                className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Default Penandatangan Laporan */}
                <div className="space-y-3 border-t border-slate-200 pt-5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Penandatangan Laporan (Opsional — bisa diubah saat unduh laporan)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                        Penanggung Jawab / Ketua Tim
                      </p>
                      {pjOptions.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const picked = pjOptions.find((p) => p.id === e.target.value);
                            if (picked) {
                              setPjNama(picked.nama_lengkap);
                              setPjNip(picked.nip);
                              setPjJabatan(picked.jabatan);
                            }
                          }}
                          className="w-full rounded-lg border border-emerald-300 bg-emerald-50/60 px-2.5 py-2 text-xs font-medium text-emerald-900"
                        >
                          <option value="">— Pilih dari Daftar Penanggung Jawab —</option>
                          {pjOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nama_lengkap} ({p.jabatan})
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        value={pjNama}
                        onChange={(e) => setPjNama(e.target.value)}
                        placeholder="Nama Penanggung Jawab"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={pjNip}
                        onChange={(e) => setPjNip(e.target.value)}
                        placeholder="NIP Penanggung Jawab"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={pjJabatan}
                        onChange={(e) => setPjJabatan(e.target.value)}
                        placeholder="Jabatan (Contoh: Ketua Tim / Penanggung Jawab)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                        Mengetahui: Kepala Seksi
                      </p>
                      {kasiOptions.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const picked = kasiOptions.find((p) => p.id === e.target.value);
                            if (picked) {
                              setKasiNama(picked.nama_lengkap);
                              setKasiNip(picked.nip);
                              setKasiJabatan(picked.jabatan);
                            }
                          }}
                          className="w-full rounded-lg border border-emerald-300 bg-emerald-50/60 px-2.5 py-2 text-xs font-medium text-emerald-900"
                        >
                          <option value="">— Pilih dari Daftar Kepala Seksi —</option>
                          {kasiOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nama_lengkap} ({p.jabatan})
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="text"
                        value={kasiNama}
                        onChange={(e) => setKasiNama(e.target.value)}
                        placeholder="Nama Kepala Seksi Bimas Islam"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={kasiNip}
                        onChange={(e) => setKasiNip(e.target.value)}
                        placeholder="NIP Kepala Seksi Bimas Islam"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={kasiJabatan}
                        onChange={(e) => setKasiJabatan(e.target.value)}
                        placeholder="Jabatan (Contoh: Kepala Seksi Bimas Islam)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              {tab === 'permohonan' ? (
                <button
                  type="button"
                  onClick={() => setTab('pelaksanaan')}
                  className="px-3.5 py-2 rounded-xl border border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold transition"
                >
                  Lanjut ke Pelaksanaan →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('permohonan')}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition"
                >
                  ← Kembali ke Permohonan
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || busyUploading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold shadow-sm transition"
              >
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
