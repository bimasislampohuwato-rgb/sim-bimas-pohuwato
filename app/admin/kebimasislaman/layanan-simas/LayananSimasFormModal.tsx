'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Upload,
  FileText,
  CheckCircle2,
  ExternalLink,
  Trash2,
  Loader2,
  AlertCircle,
  Search,
  Building2,
  PenTool,
  FileCheck2,
} from 'lucide-react';
import {
  DEFAULT_PERUNTUKAN_REKOMENDASI,
  JENIS_SURAT_OPTIONS,
  STATUS_SURAT_OPTIONS,
  type JenisSuratSimas,
  type LayananSuratSimasItem,
  type MasjidPickerItem,
  type PejabatTtdOption,
  type StatusSuratSimas,
} from '@/lib/layanan-simas/types';
import { saveLayananSimasItem } from '@/app/admin/kebimasislaman/_actions/layanan-simas';

interface LayananSimasFormModalProps {
  open: boolean;
  editItem: LayananSuratSimasItem | null;
  masjidOptions: MasjidPickerItem[];
  pejabatOptions: PejabatTtdOption[];
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  onClose: () => void;
  onSaved: (item: LayananSuratSimasItem, isEdit: boolean) => void;
}

async function uploadSuratFile(
  file: File,
  folder: 'draft-simas' | 'surat-final'
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);

  const res = await fetch('/api/kebimasislaman/layanan-simas/upload', {
    method: 'POST',
    body: fd,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Gagal mengunggah berkas.');
  }
  return { url: json.url, name: json.name || file.name };
}

export default function LayananSimasFormModal({
  open,
  editItem,
  masjidOptions,
  pejabatOptions,
  kepalaKantor,
  kasiBimas,
  currentUser,
  onClose,
  onSaved,
}: LayananSimasFormModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchMasjid, setSearchMasjid] = useState('');

  // Step 1: Jenis, File SIMAS, Data Masjid/Mushalla
  const [jenisSurat, setJenisSurat] = useState<JenisSuratSimas>('SURAT_KETERANGAN');
  const [fileSimasUrl, setFileSimasUrl] = useState<string | null>(null);
  const [fileSimasName, setFileSimasName] = useState<string | null>(null);
  const [uploadingSimas, setUploadingSimas] = useState(false);
  const [masjidId, setMasjidId] = useState<string>('');
  const [idMasjidSimas, setIdMasjidSimas] = useState('');
  const [namaMasjid, setNamaMasjid] = useState('');
  const [jenisLembaga, setJenisLembaga] = useState<'MASJID' | 'MUSHALLA'>('MASJID');
  const [tipologi, setTipologi] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [alamat, setAlamat] = useState('');

  // Step 2: Penomoran & Pejabat TTD
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState('');
  const [pejabatNama, setPejabatNama] = useState('');
  const [pejabatNip, setPejabatNip] = useState('');
  const [pejabatJabatan, setPejabatJabatan] = useState(
    'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
  );
  const [peruntukan, setPeruntukan] = useState(DEFAULT_PERUNTUKAN_REKOMENDASI);
  const [status, setStatus] = useState<StatusSuratSimas>('Draft');
  const [catatan, setCatatan] = useState('');

  // Step 3: File Final (TTD & Cap)
  const [fileFinalUrl, setFileFinalUrl] = useState<string | null>(null);
  const [fileFinalName, setFileFinalName] = useState<string | null>(null);
  const [uploadingFinal, setUploadingFinal] = useState(false);

  const filteredMasjid = useMemo(() => {
    const q = searchMasjid.trim().toLowerCase();
    if (!q) return masjidOptions.slice(0, 80);
    return masjidOptions
      .filter((m) =>
        `${m.nama_masjid} ${m.id_masjid_simas} ${m.kecamatan} ${m.tipologi}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 80);
  }, [masjidOptions, searchMasjid]);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setErrorMsg(null);
    setSearchMasjid('');
    const today = new Date().toISOString().slice(0, 10);

    if (editItem) {
      setJenisSurat(editItem.jenis_surat);
      setFileSimasUrl(editItem.file_simas_url);
      setFileSimasName(editItem.file_simas_name);
      setMasjidId(editItem.masjid_id || '');
      setIdMasjidSimas(editItem.id_masjid_simas || '');
      setNamaMasjid(editItem.nama_masjid);
      setJenisLembaga(editItem.jenis_lembaga);
      setTipologi(editItem.tipologi || '');
      setKecamatan(editItem.kecamatan || '');
      setAlamat(editItem.alamat || '');
      setNomorSurat(editItem.nomor_surat_keluar || '');
      setTanggalSurat(editItem.tanggal_surat_keluar || today);
      setPejabatNama(editItem.pejabat_nama || kepalaKantor.nama || '');
      setPejabatNip(editItem.pejabat_nip || kepalaKantor.nip || '');
      setPejabatJabatan(
        editItem.pejabat_jabatan ||
          kepalaKantor.jabatan ||
          'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
      );
      setPeruntukan(editItem.peruntukan_rekomendasi || DEFAULT_PERUNTUKAN_REKOMENDASI);
      setStatus(editItem.status);
      setCatatan(editItem.catatan || '');
      setFileFinalUrl(editItem.file_final_url);
      setFileFinalName(editItem.file_final_name);
    } else {
      setJenisSurat('SURAT_KETERANGAN');
      setFileSimasUrl(null);
      setFileSimasName(null);
      setMasjidId('');
      setIdMasjidSimas('');
      setNamaMasjid('');
      setJenisLembaga('MASJID');
      setTipologi('');
      setKecamatan('');
      setAlamat('');
      setNomorSurat('');
      setTanggalSurat(today);
      setPejabatNama(kepalaKantor.nama || '');
      setPejabatNip(kepalaKantor.nip || '');
      setPejabatJabatan(
        kepalaKantor.jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
      );
      setPeruntukan(DEFAULT_PERUNTUKAN_REKOMENDASI);
      setStatus('Draft');
      setCatatan('');
      setFileFinalUrl(null);
      setFileFinalName(null);
    }
  }, [open, editItem, kepalaKantor]);

  if (!open) return null;

  const handlePickMasjid = (id: string) => {
    setMasjidId(id);
    const found = masjidOptions.find((m) => m.id === id);
    if (!found) return;
    setIdMasjidSimas(found.id_masjid_simas);
    setNamaMasjid(found.nama_masjid);
    setJenisLembaga(found.jenis_lembaga);
    setTipologi(found.tipologi);
    setKecamatan(found.kecamatan);
    setAlamat(found.alamat);
  };

  const handleUploadSimas = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSimas(true);
    setErrorMsg(null);
    try {
      const res = await uploadSuratFile(file, 'draft-simas');
      setFileSimasUrl(res.url);
      setFileSimasName(res.name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah file SIMAS.');
    } finally {
      setUploadingSimas(false);
      e.target.value = '';
    }
  };

  const handleUploadFinal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFinal(true);
    setErrorMsg(null);
    try {
      const res = await uploadSuratFile(file, 'surat-final');
      setFileFinalUrl(res.url);
      setFileFinalName(res.name);
      if (status === 'Draft' || status === 'Menunggu TTD') {
        setStatus('Selesai');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah file final.');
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
      setErrorMsg('Nama Masjid / Mushalla wajib diisi pada Langkah 1.');
      return;
    }

    setSaving(true);
    const res = await saveLayananSimasItem({
      id: editItem?.id,
      jenis_surat: jenisSurat,
      masjid_id: masjidId || null,
      id_masjid_simas: idMasjidSimas,
      nama_masjid: namaMasjid,
      jenis_lembaga: jenisLembaga,
      tipologi,
      kecamatan,
      alamat,
      file_simas_url: fileSimasUrl,
      file_simas_name: fileSimasName,
      nomor_surat_keluar: nomorSurat,
      tanggal_surat_keluar: tanggalSurat,
      pejabat_nama: pejabatNama,
      pejabat_nip: pejabatNip,
      pejabat_jabatan: pejabatJabatan,
      peruntukan_rekomendasi: jenisSurat === 'REKOMENDASI' ? peruntukan : null,
      file_final_url: fileFinalUrl,
      file_final_name: fileFinalName,
      status,
      catatan,
      pj_nama: editItem?.pj_nama || currentUser.nama || null,
      pj_nip: editItem?.pj_nip || currentUser.nip || null,
      kasi_nama: editItem?.kasi_nama || kasiBimas.nama || null,
      kasi_nip: editItem?.kasi_nip || kasiBimas.nip || null,
    });
    setSaving(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || 'Gagal menyimpan data surat.');
      return;
    }

    onSaved(res.data, Boolean(editItem));
  };

  const busyUploading = uploadingSimas || uploadingFinal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {editItem
                ? 'Kelola Surat Keterangan / Rekomendasi'
                : 'Tambah Surat Keterangan / Rekomendasi (SIMAS)'}
            </h2>
            <p className="text-xs text-emerald-100/90">
              Alur: 1. Upload file dari SIMAS → 2. Nomor Surat & Pejabat TTD → 3. Upload file fix (TTD & Cap).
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

        {/* Stepper Tabs */}
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 shrink-0">
          {[
            { id: 1 as const, label: '1. File SIMAS & Masjid', icon: Building2 },
            { id: 2 as const, label: '2. Nomor Surat & Pejabat TTD', icon: PenTool },
            { id: 3 as const, label: '3. Upload File Fix (TTD & Cap)', icon: FileCheck2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStep(t.id)}
                className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition flex items-center gap-2 ${
                  step === t.id
                    ? 'bg-white text-emerald-800 border-emerald-600 shadow-xs'
                    : 'text-slate-500 border-transparent hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Jenis Layanan Surat <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={jenisSurat}
                    onChange={(e) => setJenisSurat(e.target.value as JenisSuratSimas)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {JENIS_SURAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Upload File dari SIMAS */}
                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-emerald-900">
                        Upload File Draft dari Aplikasi SIMAS (PDF / JPG / PNG)
                      </p>
                      <p className="text-[11px] text-emerald-700/80">
                        Arsip file mentah yang diunduh dari SIMAS Kemenag RI (maks. 10 MB).
                      </p>
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                      {uploadingSimas ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingSimas ? 'Mengunggah...' : fileSimasUrl ? 'Ganti File SIMAS' : 'Upload File SIMAS'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadSimas}
                        disabled={uploadingSimas}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {fileSimasUrl && (
                    <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {fileSimasName || 'File SIMAS terunggah'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={fileSimasUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setFileSimasUrl(null);
                            setFileSimasName(null);
                          }}
                          className="text-rose-500 hover:text-rose-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Picker Data Masjid & Mushalla */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">
                      Ambil Cepat dari Data Masjid & Mushalla (SIMAS)
                    </p>
                    <div className="relative sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchMasjid}
                        onChange={(e) => setSearchMasjid(e.target.value)}
                        placeholder="Cari nama / ID SIMAS / kecamatan..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <select
                    value={masjidId}
                    onChange={(e) => handlePickMasjid(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">— Pilih Masjid / Mushalla atau Ketik Manual di Bawah —</option>
                    {filteredMasjid.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{m.jenis_lembaga}] {m.nama_masjid} — {m.id_masjid_simas || 'No ID'} ({m.kecamatan || '-'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Jenis Lembaga
                    </label>
                    <select
                      value={jenisLembaga}
                      onChange={(e) => setJenisLembaga(e.target.value as 'MASJID' | 'MUSHALLA')}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    >
                      <option value="MASJID">Masjid</option>
                      <option value="MUSHALLA">Mushalla</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nama Masjid / Mushalla <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={namaMasjid}
                      onChange={(e) => setNamaMasjid(e.target.value)}
                      placeholder="Contoh: AL-ANSHOR"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nomor ID SIMAS
                    </label>
                    <input
                      type="text"
                      value={idMasjidSimas}
                      onChange={(e) => setIdMasjidSimas(e.target.value)}
                      placeholder="01.4.28.04.09.000028"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tipologi
                    </label>
                    <input
                      type="text"
                      value={tipologi}
                      onChange={(e) => setTipologi(e.target.value)}
                      placeholder="Contoh: Masjid Jami"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Kecamatan
                    </label>
                    <input
                      type="text"
                      value={kecamatan}
                      onChange={(e) => setKecamatan(e.target.value)}
                      placeholder="Contoh: Buntulia"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Alamat Lengkap
                  </label>
                  <input
                    type="text"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    placeholder="Jl. SMA Buntulia Desa Sipatana Kec. Buntulia"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nomor Surat Keluar
                    </label>
                    <input
                      type="text"
                      value={nomorSurat}
                      onChange={(e) => setNomorSurat(e.target.value)}
                      placeholder="Contoh: B-123/Kk.30.05/BA.01.1/12/2026"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tanggal Surat Keluar
                    </label>
                    <input
                      type="date"
                      value={tanggalSurat}
                      onChange={(e) => setTanggalSurat(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Pejabat TTD */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">Pejabat Penandatangan (TTD)</p>
                    {pejabatOptions.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const picked = pejabatOptions.find((p) => p.id === e.target.value);
                          if (picked) {
                            setPejabatNama(picked.nama);
                            setPejabatNip(picked.nip);
                            setPejabatJabatan(picked.jabatan);
                          }
                        }}
                        className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900"
                      >
                        <option value="">— Pilih Cepat dari Daftar Pejabat —</option>
                        {pejabatOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Nama Pejabat
                      </label>
                      <input
                        type="text"
                        value={pejabatNama}
                        onChange={(e) => setPejabatNama(e.target.value)}
                        placeholder="Nama lengkap beserta gelar"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        NIP Pejabat
                      </label>
                      <input
                        type="text"
                        value={pejabatNip}
                        onChange={(e) => setPejabatNip(e.target.value)}
                        placeholder="197501012000031001"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Jabatan Pejabat (Diketik manual sesuai SK / Plt. / Plh.)
                    </label>
                    <input
                      type="text"
                      value={pejabatJabatan}
                      onChange={(e) => setPejabatJabatan(e.target.value)}
                      placeholder="Kepala Kantor Kementerian Agama Kabupaten Pohuwato"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {jenisSurat === 'REKOMENDASI' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Isi / Peruntukan Rekomendasi
                    </label>
                    <textarea
                      rows={3}
                      value={peruntukan}
                      onChange={(e) => setPeruntukan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Status Surat
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as StatusSuratSimas)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    >
                      {STATUS_SURAT_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Catatan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Misal: Diajukan untuk proposal bantuan rehab masjid"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-blue-950">
                        Upload File Surat Final (Sudah TTD & Cap Basah / TTE)
                      </p>
                      <p className="text-xs text-blue-800/80 mt-0.5">
                        Format PDF / JPG / PNG (maks. 10 MB). Mengunggah file final akan otomatis mengubah status menjadi <strong>Selesai</strong>.
                      </p>
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                      {uploadingFinal ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingFinal
                        ? 'Mengunggah...'
                        : fileFinalUrl
                          ? 'Ganti File Final'
                          : 'Upload File Final'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadFinal}
                        disabled={uploadingFinal}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {fileFinalUrl && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-blue-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-bold text-slate-700 truncate">
                          {fileFinalName || 'File Surat Final terunggah'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={fileFinalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setFileFinalUrl(null);
                            setFileFinalName(null);
                          }}
                          className="text-rose-500 hover:text-rose-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Ringkasan */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-emerald-600" /> Ringkasan Berkas
                  </p>
                  <p className="text-slate-600">
                    <strong>Masjid/Mushalla:</strong> {namaMasjid || '-'} ({idMasjidSimas || 'No ID'})
                  </p>
                  <p className="text-slate-600">
                    <strong>Nomor Surat Keluar:</strong> {nomorSurat || 'Belum diisi'}
                  </p>
                  <p className="text-slate-600">
                    <strong>Pejabat TTD:</strong> {pejabatNama || '-'} ({pejabatJabatan || '-'})
                  </p>
                  <p className="text-slate-600">
                    <strong>File Mentah SIMAS:</strong>{' '}
                    {fileSimasUrl ? 'Sudah diunggah' : 'Belum diunggah'} •{' '}
                    <strong>File Final (TTD & Cap):</strong>{' '}
                    {fileFinalUrl ? 'Sudah diunggah' : 'Belum diunggah'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition"
                >
                  ← Sebelumnya
                </button>
              )}
              {step < 3 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                  className="px-3.5 py-2 rounded-xl border border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold transition"
                >
                  Langkah Berikutnya →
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
                {saving ? 'Menyimpan...' : editItem ? 'Simpan Perubahan' : 'Simpan Data Surat'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
