'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Upload,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Trash2,
  AlertCircle,
  ClipboardCheck,
  BookOpen,
  PenTool,
  FileCheck2,
  Search,
} from 'lucide-react';
import {
  formatJabatanWithStatus,
  type PejabatTtdOption,
  type ProfilKantorSimas,
  type StatusPejabatTtd,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';
import {
  STATUS_LAYANAN_MT_OPTIONS,
  addFiveYears,
  buildDefaultMtChecklist,
  getJenisMtLabel,
  mergeMtChecklist,
  type JenisLayananMt,
  type LayananMajelisTaklimItem,
  type MajelisTaklimItem,
  type StatusLayananMt,
} from '@/lib/majelis-taklim/types';
import { saveLayananMajelisTaklim } from '@/app/admin/kebimasislaman/_actions/majelis-taklim';

interface LayananMtFormModalProps {
  open: boolean;
  defaultJenis: JenisLayananMt;
  editItem: LayananMajelisTaklimItem | null;
  masterList: MajelisTaklimItem[];
  pejabatOptions: PejabatTtdOption[];
  profilKantorList: ProfilKantorSimas[];
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  onClose: () => void;
  onSaved: (item: LayananMajelisTaklimItem, isEdit: boolean) => void;
}

async function uploadMtFile(
  file: File,
  folder: 'permohonan' | 'persyaratan' | 'simpenais' | 'skt-final'
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await fetch('/api/kebimasislaman/majelis-taklim/upload', {
    method: 'POST',
    body: fd,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Gagal mengunggah berkas.');
  }
  return { url: json.url, name: json.name || file.name };
}

export default function LayananMtFormModal({
  open,
  defaultJenis,
  editItem,
  masterList,
  pejabatOptions,
  profilKantorList,
  kepalaKantor,
  kasiBimas,
  currentUser,
  onClose,
  onSaved,
}: LayananMtFormModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchMt, setSearchMt] = useState('');

  // Jenis & Master link
  const [jenisLayanan, setJenisLayanan] = useState<JenisLayananMt>(defaultJenis);
  const [majelisId, setMajelisId] = useState('');

  // Step 1: Permohonan & Checklist
  const [namaPemohon, setNamaPemohon] = useState('');
  const [noPermohonan, setNoPermohonan] = useState('');
  const [tglPermohonan, setTglPermohonan] = useState('');
  const [tglBerkasLengkap, setTglBerkasLengkap] = useState('');
  const [noTiketPtsp, setNoTiketPtsp] = useState('');
  const [filePermohonanUrl, setFilePermohonanUrl] = useState<string | null>(null);
  const [filePermohonanName, setFilePermohonanName] = useState<string | null>(null);
  const [uploadingPermohonan, setUploadingPermohonan] = useState(false);
  const [checklist, setChecklist] = useState<SyaratChecklistItem[]>(() =>
    buildDefaultMtChecklist(defaultJenis)
  );
  const [uploadingSyaratKey, setUploadingSyaratKey] = useState<string | null>(null);

  // Step 2: Data Majelis Taklim & File SIMPENAIS
  const [namaMt, setNamaMt] = useState('');
  const [ketua, setKetua] = useState('');
  const [tahunBerdiri, setTahunBerdiri] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [kelurahan, setKelurahan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [jamaahFix, setJamaahFix] = useState('');
  const [nomorSktLama, setNomorSktLama] = useState('');
  const [tglBerakhirLama, setTglBerakhirLama] = useState('');
  const [fileSimpenaisUrl, setFileSimpenaisUrl] = useState<string | null>(null);
  const [fileSimpenaisName, setFileSimpenaisName] = useState<string | null>(null);
  const [uploadingSimpenais, setUploadingSimpenais] = useState(false);

  // Step 3: Nomor SKT, Masa Berlaku & Pejabat TTD
  const [nomorSktBaru, setNomorSktBaru] = useState('');
  const [nomorSuratKeluar, setNomorSuratKeluar] = useState('');
  const [tglTerbit, setTglTerbit] = useState('');
  const [tglBerakhir, setTglBerakhir] = useState('');
  const [unitKeyPenerbit, setUnitKeyPenerbit] = useState('kantor_kemenag_pohuwato');
  const [statusPejabat, setStatusPejabat] = useState<StatusPejabatTtd>('Definitif');
  const [pejabatNama, setPejabatNama] = useState('');
  const [pejabatNip, setPejabatNip] = useState('');
  const [pejabatJabatan, setPejabatJabatan] = useState('');
  const [status, setStatus] = useState<StatusLayananMt>('Draft');
  const [catatan, setCatatan] = useState('');

  // Step 4: File Final
  const [fileFinalUrl, setFileFinalUrl] = useState<string | null>(null);
  const [fileFinalName, setFileFinalName] = useState<string | null>(null);
  const [uploadingFinal, setUploadingFinal] = useState(false);

  const filteredMaster = useMemo(() => {
    const q = searchMt.trim().toLowerCase();
    if (!q) return masterList.slice(0, 80);
    return masterList
      .filter((m) =>
        `${m.nama_majelis_taklim} ${m.nomor_skt} ${m.ketua_pimpinan || ''} ${m.kecamatan || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 80);
  }, [masterList, searchMt]);

  const selectedUnit = useMemo(
    () =>
      profilKantorList.find((u) => u.unit_key === unitKeyPenerbit) ||
      profilKantorList[0] ||
      null,
    [profilKantorList, unitKeyPenerbit]
  );

  const filteredPejabat = useMemo(() => {
    if (selectedUnit?.jenis_unit === 'kua') {
      return [
        ...pejabatOptions.filter((p) => p.unit_key === unitKeyPenerbit),
        ...pejabatOptions.filter((p) => !p.unit_key),
      ];
    }
    return pejabatOptions.filter((p) => !p.unit_key);
  }, [pejabatOptions, selectedUnit, unitKeyPenerbit]);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setErrorMsg(null);
    setSearchMt('');
    const today = new Date().toISOString().slice(0, 10);

    if (editItem) {
      setJenisLayanan(editItem.jenis_layanan);
      setMajelisId(editItem.majelis_id || '');
      setNamaPemohon(editItem.nama_pemohon || '');
      setNoPermohonan(editItem.nomor_surat_permohonan || '');
      setTglPermohonan(editItem.tanggal_surat_permohonan || today);
      setTglBerkasLengkap(editItem.tanggal_berkas_lengkap || '');
      setNoTiketPtsp(editItem.nomor_tiket_ptsp || '');
      setFilePermohonanUrl(editItem.file_surat_permohonan_url);
      setFilePermohonanName(editItem.file_surat_permohonan_name);
      setChecklist(mergeMtChecklist(editItem.jenis_layanan, editItem.persyaratan_checklist));

      setNamaMt(editItem.nama_majelis_taklim);
      setKetua(editItem.ketua_pimpinan || '');
      setTahunBerdiri(editItem.tahun_berdiri ? String(editItem.tahun_berdiri) : '');
      setKecamatan(editItem.kecamatan || '');
      setKelurahan(editItem.kelurahan || '');
      setAlamat(editItem.alamat || '');
      setJamaahFix(editItem.jumlah_jamaah_fix !== null ? String(editItem.jumlah_jamaah_fix) : '');
      setNomorSktLama(editItem.nomor_skt_lama || '');
      setTglBerakhirLama(editItem.tanggal_berakhir_lama || '');
      setFileSimpenaisUrl(editItem.file_simpenais_url);
      setFileSimpenaisName(editItem.file_simpenais_name);

      setNomorSktBaru(editItem.nomor_skt_baru || '');
      setNomorSuratKeluar(editItem.nomor_surat_keluar || '');
      setTglTerbit(editItem.tanggal_terbit_skt || today);
      setTglBerakhir(editItem.tanggal_berakhir_skt || addFiveYears(editItem.tanggal_terbit_skt || today));
      setUnitKeyPenerbit(
        editItem.unit_key_penerbit || profilKantorList[0]?.unit_key || 'kantor_kemenag_pohuwato'
      );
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
      setJenisLayanan(defaultJenis);
      setMajelisId('');
      setNamaPemohon('');
      setNoPermohonan('');
      setTglPermohonan(today);
      setTglBerkasLengkap('');
      setNoTiketPtsp('');
      setFilePermohonanUrl(null);
      setFilePermohonanName(null);
      setChecklist(buildDefaultMtChecklist(defaultJenis));

      setNamaMt('');
      setKetua('');
      setTahunBerdiri('');
      setKecamatan('');
      setKelurahan('');
      setAlamat('');
      setJamaahFix('');
      setNomorSktLama('');
      setTglBerakhirLama('');
      setFileSimpenaisUrl(null);
      setFileSimpenaisName(null);

      setNomorSktBaru('');
      setNomorSuratKeluar('');
      setTglTerbit(today);
      setTglBerakhir(addFiveYears(today));
      setUnitKeyPenerbit(profilKantorList[0]?.unit_key || 'kantor_kemenag_pohuwato');
      setStatusPejabat('Definitif');
      setPejabatNama(kepalaKantor.nama || '');
      setPejabatNip(kepalaKantor.nip || '');
      setPejabatJabatan(
        kepalaKantor.jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
      );
      setStatus('Draft');
      setCatatan('');
      setFileFinalUrl(null);
      setFileFinalName(null);
    }
  }, [open, defaultJenis, editItem, profilKantorList, kepalaKantor]);

  if (!open) return null;

  const isPerpanjangan = jenisLayanan === 'PERPANJANGAN';
  const effectiveJabatan = formatJabatanWithStatus(pejabatJabatan, statusPejabat);

  const handlePickMaster = (id: string) => {
    setMajelisId(id);
    const found = masterList.find((m) => m.id === id);
    if (!found) return;
    setNamaMt(found.nama_majelis_taklim);
    setKetua(found.ketua_pimpinan || '');
    setTahunBerdiri(found.tahun_berdiri ? String(found.tahun_berdiri) : '');
    setKecamatan(found.kecamatan || '');
    setKelurahan(found.kelurahan || '');
    setAlamat(found.alamat || '');
    setJamaahFix(found.jumlah_jamaah_fix !== null ? String(found.jumlah_jamaah_fix) : '');
    if (isPerpanjangan) {
      setNomorSktLama(found.nomor_skt || '');
      setTglBerakhirLama(found.tanggal_berakhir_skt || '');
    } else if (!nomorSktBaru) {
      setNomorSktBaru(found.nomor_skt || '');
    }
  };

  const handleUploadPermohonan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPermohonan(true);
    setErrorMsg(null);
    try {
      const res = await uploadMtFile(file, 'permohonan');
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
      setErrorMsg(err?.message || 'Gagal mengunggah surat permohonan.');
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
      const res = await uploadMtFile(file, 'persyaratan');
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

  const handleUploadSimpenais = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSimpenais(true);
    setErrorMsg(null);
    try {
      const res = await uploadMtFile(file, 'simpenais');
      setFileSimpenaisUrl(res.url);
      setFileSimpenaisName(res.name);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah PDF SIMPENAIS.');
    } finally {
      setUploadingSimpenais(false);
      e.target.value = '';
    }
  };

  const handleUploadFinal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFinal(true);
    setErrorMsg(null);
    try {
      const res = await uploadMtFile(file, 'skt-final');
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
    if (!namaMt.trim()) {
      setStep(2);
      setErrorMsg('Nama Majelis Taklim wajib diisi pada Tab 2.');
      return;
    }

    setSaving(true);
    const res = await saveLayananMajelisTaklim({
      id: editItem?.id,
      jenis_layanan: jenisLayanan,
      majelis_id: majelisId || null,
      nama_majelis_taklim: namaMt,
      ketua_pimpinan: ketua || null,
      tahun_berdiri: tahunBerdiri ? Number(tahunBerdiri) : null,
      kecamatan: kecamatan || null,
      kelurahan: kelurahan || null,
      alamat: alamat || null,
      jumlah_jamaah_fix: jamaahFix ? Number(jamaahFix) : null,
      nomor_skt_lama: nomorSktLama || null,
      tanggal_berakhir_lama: tglBerakhirLama || null,
      nama_pemohon: namaPemohon || null,
      nomor_surat_permohonan: noPermohonan || null,
      tanggal_surat_permohonan: tglPermohonan || null,
      tanggal_berkas_lengkap: tglBerkasLengkap || null,
      nomor_tiket_ptsp: noTiketPtsp || null,
      file_surat_permohonan_url: filePermohonanUrl,
      file_surat_permohonan_name: filePermohonanName,
      persyaratan_checklist: checklist,
      file_simpenais_url: fileSimpenaisUrl,
      file_simpenais_name: fileSimpenaisName,
      nomor_skt_baru: nomorSktBaru || null,
      nomor_surat_keluar: nomorSuratKeluar || null,
      tanggal_terbit_skt: tglTerbit || null,
      tanggal_berakhir_skt: tglBerakhir || (tglTerbit ? addFiveYears(tglTerbit) : null),
      unit_key_penerbit: unitKeyPenerbit || null,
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
      setErrorMsg(res.error || 'Gagal menyimpan data layanan.');
      return;
    }
    onSaved(res.data, Boolean(editItem));
  };

  const busyUploading =
    uploadingPermohonan || Boolean(uploadingSyaratKey) || uploadingSimpenais || uploadingFinal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {editItem ? `Edit ${getJenisMtLabel(jenisLayanan)}` : `Tambah ${getJenisMtLabel(jenisLayanan)}`}
            </h2>
            <p className="text-xs text-emerald-100">
              {isPerpanjangan
                ? 'Checklist 4 syarat perpanjangan, pilih SKT lama, atur masa berlaku +5 tahun.'
                : 'Checklist 6 syarat penerbitan SKT baru, upload PDF SIMPENAIS, atur pejabat TTD.'}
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
            { id: 1 as const, label: '1. Permohonan & Syarat', icon: ClipboardCheck },
            { id: 2 as const, label: '2. Data MT & SIMPENAIS', icon: BookOpen },
            { id: 3 as const, label: '3. Nomor SKT & Pejabat TTD', icon: PenTool },
            { id: 4 as const, label: '4. Upload File Final', icon: FileCheck2 },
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
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">
                      Data Permohonan Masuk (Standar Pelayanan)
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Target SLA: 1 Hari Kerja • Gratis
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nama Pemohon / Pengurus
                      </label>
                      <input
                        type="text"
                        value={namaPemohon}
                        onChange={(e) => setNamaPemohon(e.target.value)}
                        placeholder="Ketua / Pengurus Majelis Taklim"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        No. Tiket PTSP (Opsional)
                      </label>
                      <input
                        type="text"
                        value={noTiketPtsp}
                        onChange={(e) => setNoTiketPtsp(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nomor Surat Permohonan
                      </label>
                      <input
                        type="text"
                        value={noPermohonan}
                        onChange={(e) => setNoPermohonan(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tanggal Surat Permohonan
                      </label>
                      <input
                        type="date"
                        value={tglPermohonan}
                        onChange={(e) => setTglPermohonan(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tanggal Berkas Lengkap (Mulai SLA)
                      </label>
                      <input
                        type="date"
                        value={tglBerkasLengkap}
                        onChange={(e) => setTglBerkasLengkap(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Upload Surat Permohonan */}
                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-950">Upload Surat Permohonan</p>
                      <p className="text-[11px] text-emerald-700/80">Format PDF / JPG / PNG (maks. 10 MB)</p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      {uploadingPermohonan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {filePermohonanUrl ? 'Ganti File' : 'Upload File'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadPermohonan}
                        disabled={uploadingPermohonan}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {filePermohonanUrl && (
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs">
                      <span className="truncate flex items-center gap-1.5 font-medium text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        {filePermohonanName || 'Surat Permohonan'}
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

                {/* Checklist Persyaratan */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-800">
                      Checklist Persyaratan ({isPerpanjangan ? '4 Syarat Perpanjangan' : '6 Syarat SKT Baru'})
                    </p>
                    <span className="text-[11px] font-bold text-emerald-700">
                      {checklist.filter((c) => c.terpenuhi).length} / {checklist.length} lengkap
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {checklist.map((c) => (
                      <div key={c.key} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
                            <input
                              type="file"
                              accept=".pdf,image/jpeg,image/png,image/webp"
                              onChange={(e) => handleUploadSyarat(c.key, e)}
                              disabled={uploadingSyaratKey === c.key}
                              className="hidden"
                            />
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
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-slate-700">
                      {isPerpanjangan
                        ? 'Pilih Majelis Taklim Lama (Wajib disarankan untuk Perpanjangan)'
                        : 'Ambil Cepat dari Database Majelis Taklim (Opsional)'}
                    </p>
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchMt}
                        onChange={(e) => setSearchMt(e.target.value)}
                        placeholder="Cari nama / No. SKT..."
                        className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                  <select
                    value={majelisId}
                    onChange={(e) => handlePickMaster(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">— Pilih Majelis Taklim —</option>
                    {filteredMaster.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama_majelis_taklim} — {m.nomor_skt} ({m.kecamatan || '-'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Majelis Taklim <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={namaMt}
                      onChange={(e) => setNamaMt(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Ketua / Pimpinan
                    </label>
                    <input
                      type="text"
                      value={ketua}
                      onChange={(e) => setKetua(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Kecamatan</label>
                    <input
                      type="text"
                      value={kecamatan}
                      onChange={(e) => setKecamatan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Desa / Kelurahan</label>
                    <input
                      type="text"
                      value={kelurahan}
                      onChange={(e) => setKelurahan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Thn. Berdiri</label>
                      <input
                        type="number"
                        value={tahunBerdiri}
                        onChange={(e) => setTahunBerdiri(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Jamaah</label>
                      <input
                        type="number"
                        value={jamaahFix}
                        onChange={(e) => setJamaahFix(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Lengkap</label>
                  <input
                    type="text"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {isPerpanjangan && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">Nomor SKT Lama</label>
                      <input
                        type="text"
                        value={nomorSktLama}
                        onChange={(e) => setNomorSktLama(e.target.value)}
                        className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        Tanggal Berakhir SKT Lama
                      </label>
                      <input
                        type="date"
                        value={tglBerakhirLama}
                        onChange={(e) => setTglBerakhirLama(e.target.value)}
                        className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-950">
                        Upload PDF SKT dari Aplikasi SIMPENAIS
                      </p>
                      <p className="text-[11px] text-emerald-700/80">
                        Arsipkan PDF SKT yang diunduh dari simpenais.kemenag.go.id.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                      {uploadingSimpenais ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {fileSimpenaisUrl ? 'Ganti PDF SIMPENAIS' : 'Upload PDF SIMPENAIS'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadSimpenais}
                        disabled={uploadingSimpenais}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {fileSimpenaisUrl && (
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs">
                      <span className="truncate font-medium text-slate-700">{fileSimpenaisName}</span>
                      <a href={fileSimpenaisUrl} target="_blank" rel="noreferrer" className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1">
                        Lihat <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nomor SKT Baru / Terbit
                    </label>
                    <input
                      type="text"
                      value={nomorSktBaru}
                      onChange={(e) => setNomorSktBaru(e.target.value)}
                      placeholder="MT025037504032026001"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nomor Surat Keluar / Pengantar (Opsional)
                    </label>
                    <input
                      type="text"
                      value={nomorSuratKeluar}
                      onChange={(e) => setNomorSuratKeluar(e.target.value)}
                      placeholder="B-xxxx/Kk.30.03/5-d/BA.00/xx/2026"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tanggal Dikeluarkan SKT
                    </label>
                    <input
                      type="date"
                      value={tglTerbit}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTglTerbit(v);
                        if (v) setTglBerakhir(addFiveYears(v));
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Berlaku Sampai (Otomatis +5 Tahun)
                    </label>
                    <input
                      type="date"
                      value={tglBerakhir}
                      onChange={(e) => setTglBerakhir(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Kantor Penerbit (KOP Surat)
                      </label>
                      <select
                        value={unitKeyPenerbit}
                        onChange={(e) => setUnitKeyPenerbit(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        {profilKantorList.map((u) => (
                          <option key={u.unit_key} value={u.unit_key}>
                            {u.jenis_unit === 'kua' ? `[KUA] ${u.nama_kantor}` : `[Kantor Induk] ${u.nama_kantor}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Ambil Cepat Pejabat TTD
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const found = filteredPejabat.find((p) => p.id === e.target.value);
                          if (found) {
                            setPejabatNama(found.nama);
                            setPejabatNip(found.nip);
                            setPejabatJabatan(found.jabatan.replace(/^(Plt\.?|Plh\.?)\s+/i, ''));
                          }
                        }}
                        className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs"
                      >
                        <option value="">— Pilih dari Daftar Pejabat —</option>
                        {filteredPejabat.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Status</label>
                      <select
                        value={statusPejabat}
                        onChange={(e) => setStatusPejabat(e.target.value as StatusPejabatTtd)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                      >
                        <option value="Definitif">Definitif</option>
                        <option value="Plt.">Plt.</option>
                        <option value="Plh.">Plh.</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Nama Pejabat</label>
                      <input
                        type="text"
                        value={pejabatNama}
                        onChange={(e) => setPejabatNama(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">NIP Pejabat</label>
                      <input
                        type="text"
                        value={pejabatNip}
                        onChange={(e) => setPejabatNip(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Jabatan Induk (Tercetak: {effectiveJabatan || '-'})
                    </label>
                    <input
                      type="text"
                      value={pejabatJabatan}
                      onChange={(e) => setPejabatJabatan(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Status Layanan</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as StatusLayananMt)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      {STATUS_LAYANAN_MT_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Catatan</label>
                    <input
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-blue-950">
                        Upload File Final SKT (TTD & Cap / TTE)
                      </p>
                      <p className="text-xs text-blue-800/80">
                        Mengunggah file final otomatis mengubah status menjadi <strong>Selesai</strong> dan memperbarui masa berlaku di data master Majelis Taklim.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      {uploadingFinal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {fileFinalUrl ? 'Ganti File Final' : 'Upload File Final'}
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
                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-xs">
                      <span className="truncate font-bold text-slate-700">{fileFinalName}</span>
                      <a href={fileFinalUrl} target="_blank" rel="noreferrer" className="text-blue-700 font-bold hover:underline inline-flex items-center gap-1">
                        Lihat <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <p className="font-bold text-slate-800">Ringkasan Layanan</p>
                  <p><strong>Jenis:</strong> {getJenisMtLabel(jenisLayanan)}</p>
                  <p><strong>Pemohon:</strong> {namaPemohon || '-'} ({noPermohonan || '-'})</p>
                  <p><strong>Majelis Taklim:</strong> {namaMt || '-'} — Ketua: {ketua || '-'}</p>
                  <p><strong>No. SKT Terbit:</strong> {nomorSktBaru || '-'} ({tglTerbit || '-'} s.d. {tglBerakhir || '-'})</p>
                  <p><strong>Berkas:</strong> Permohonan ({filePermohonanUrl ? 'Ada' : 'Belum'}) • SIMPENAIS ({fileSimpenaisUrl ? 'Ada' : 'Belum'}) • Final ({fileFinalUrl ? 'Ada' : 'Belum'})</p>
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
            <div className="flex gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
                >
                  ← Sebelumnya
                </button>
              )}
              {step < 4 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
                  className="px-3.5 py-2 rounded-xl border border-emerald-300 text-emerald-800 text-xs font-bold"
                >
                  Langkah Berikutnya →
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || busyUploading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Menyimpan...' : editItem ? 'Simpan Perubahan' : 'Simpan Layanan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
