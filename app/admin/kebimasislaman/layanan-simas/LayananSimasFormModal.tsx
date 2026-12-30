'use client';

import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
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
  Sparkles,
  QrCode,
  ClipboardCheck,
} from 'lucide-react';
import {
  DEFAULT_PERUNTUKAN_REKOMENDASI,
  STATUS_SURAT_OPTIONS,
  NOMOR_SURAT_KODE_BAKU,
  buildDefaultChecklist,
  buildSimasProfileUrl,
  extractNomorUrutFromSurat,
  formatJabatanWithStatus,
  formatNomorSuratSimas,
  mergeChecklistWithDefaults,
  type JenisSuratSimas,
  type KategoriPemohonSimas,
  type LayananSuratSimasItem,
  type MasjidPickerItem,
  type PejabatTtdOption,
  type ProfilKantorSimas,
  type StatusPejabatTtd,
  type StatusSuratSimas,
  type SyaratChecklistItem,
} from '@/lib/layanan-simas/types';
import { parseSimasPdfFile } from '@/lib/layanan-simas/pdf-parser';
import { saveLayananSimasItem } from '@/app/admin/kebimasislaman/_actions/layanan-simas';

interface LayananSimasFormModalProps {
  open: boolean;
  defaultJenisSurat: JenisSuratSimas;
  editItem: LayananSuratSimasItem | null;
  masjidOptions: MasjidPickerItem[];
  pejabatOptions: PejabatTtdOption[];
  profilKantorList: ProfilKantorSimas[];
  kepalaKantor: { nama: string; nip: string; jabatan: string };
  kasiBimas: { nama: string; nip: string; jabatan: string };
  currentUser: { nama: string; nip: string };
  onClose: () => void;
  onSaved: (item: LayananSuratSimasItem, isEdit: boolean) => void;
}

async function uploadSuratFile(
  file: File,
  folder: 'permohonan' | 'persyaratan' | 'draft-simas' | 'surat-final'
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
  defaultJenisSurat,
  editItem,
  masjidOptions,
  pejabatOptions,
  profilKantorList,
  kepalaKantor,
  kasiBimas,
  currentUser,
  onClose,
  onSaved,
}: LayananSimasFormModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [parsingPdf, setParsingPdf] = useState(false);
  const [searchMasjid, setSearchMasjid] = useState('');

  // Step 1: Data Permohonan & Persyaratan SP
  const [namaPemohon, setNamaPemohon] = useState('');
  const [kategoriPemohon, setKategoriPemohon] =
    useState<KategoriPemohonSimas>('MASJID_MUSHALLA');
  const [nomorSuratPermohonan, setNomorSuratPermohonan] = useState('');
  const [tanggalSuratPermohonan, setTanggalSuratPermohonan] = useState('');
  const [tanggalBerkasLengkap, setTanggalBerkasLengkap] = useState('');
  const [nomorTiketPtsp, setNomorTiketPtsp] = useState('');
  const [filePermohonanUrl, setFilePermohonanUrl] = useState<string | null>(null);
  const [filePermohonanName, setFilePermohonanName] = useState<string | null>(null);
  const [uploadingPermohonan, setUploadingPermohonan] = useState(false);
  const [checklist, setChecklist] = useState<SyaratChecklistItem[]>(() =>
    buildDefaultChecklist(defaultJenisSurat, 'MASJID_MUSHALLA')
  );
  const [uploadingSyaratKey, setUploadingSyaratKey] = useState<string | null>(null);

  // Step 2: Jenis, File SIMAS, Data Masjid/Mushalla + QR
  const [jenisSurat, setJenisSurat] = useState<JenisSuratSimas>(defaultJenisSurat);
  const [fileSimasUrl, setFileSimasUrl] = useState<string | null>(null);
  const [fileSimasName, setFileSimasName] = useState<string | null>(null);
  const [qrSimasUrl, setQrSimasUrl] = useState<string | null>(null);
  const [uploadingSimas, setUploadingSimas] = useState(false);
  const [masjidId, setMasjidId] = useState<string>('');
  const [idMasjidSimas, setIdMasjidSimas] = useState('');
  const [namaMasjid, setNamaMasjid] = useState('');
  const [jenisLembaga, setJenisLembaga] = useState<'MASJID' | 'MUSHALLA'>('MASJID');
  const [tipologi, setTipologi] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [alamat, setAlamat] = useState('');

  // Step 2: Penomoran Otomatis & Pejabat TTD
  const [nomorUrut, setNomorUrut] = useState('');
  const [manualNomorMode, setManualNomorMode] = useState(false);
  const [nomorSuratManual, setNomorSuratManual] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState('');
  const [unitKeyPenerbit, setUnitKeyPenerbit] = useState('kantor_kemenag_pohuwato');
  const [statusPejabat, setStatusPejabat] = useState<StatusPejabatTtd>('Definitif');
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

  const computedNomorSurat = useMemo(() => {
    if (manualNomorMode) return nomorSuratManual.trim();
    return formatNomorSuratSimas(nomorUrut, tanggalSurat);
  }, [manualNomorMode, nomorSuratManual, nomorUrut, tanggalSurat]);

  const effectiveJabatan = useMemo(
    () => formatJabatanWithStatus(pejabatJabatan, statusPejabat),
    [pejabatJabatan, statusPejabat]
  );

  const selectedUnitProfil = useMemo(
    () =>
      profilKantorList.find((u) => u.unit_key === unitKeyPenerbit) ||
      profilKantorList[0] ||
      null,
    [profilKantorList, unitKeyPenerbit]
  );

  const filteredPejabatOptions = useMemo(() => {
    const isKua = selectedUnitProfil?.jenis_unit === 'kua';
    if (isKua) {
      // Utamakan pimpinan KUA tersebut, lalu tetap sertakan pejabat lain sebagai alternatif
      const kuaMatch = pejabatOptions.filter((p) => p.unit_key === unitKeyPenerbit);
      const others = pejabatOptions.filter((p) => !p.unit_key);
      return [...kuaMatch, ...others];
    }
    return pejabatOptions.filter((p) => !p.unit_key);
  }, [pejabatOptions, selectedUnitProfil, unitKeyPenerbit]);

  const simasQrTargetUrl = useMemo(
    () => buildSimasProfileUrl(idMasjidSimas, jenisLembaga),
    [idMasjidSimas, jenisLembaga]
  );

  // Otomatis generate Barcode QR dari URL profil SIMAS saat ID / Jenis Lembaga berubah
  useEffect(() => {
    if (!open || !simasQrTargetUrl) return;
    let cancelled = false;
    QRCode.toDataURL(simasQrTargetUrl, {
      width: 400,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrSimasUrl(dataUrl);
      })
      .catch(() => {
        // biarkan qrSimasUrl yang ada jika gagal generate
      });
    return () => {
      cancelled = true;
    };
  }, [open, simasQrTargetUrl]);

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
    setParseNotice(null);
    setSearchMasjid('');
    setManualNomorMode(false);
    const today = new Date().toISOString().slice(0, 10);

    if (editItem) {
      setJenisSurat(editItem.jenis_surat);
      const editKat: KategoriPemohonSimas =
        editItem.kategori_pemohon === 'LEMBAGA_ORMAS' ? 'LEMBAGA_ORMAS' : 'MASJID_MUSHALLA';
      setNamaPemohon(editItem.nama_pemohon || '');
      setKategoriPemohon(editKat);
      setNomorSuratPermohonan(editItem.nomor_surat_permohonan || '');
      setTanggalSuratPermohonan(editItem.tanggal_surat_permohonan || today);
      setTanggalBerkasLengkap(editItem.tanggal_berkas_lengkap || '');
      setNomorTiketPtsp(editItem.nomor_tiket_ptsp || '');
      setFilePermohonanUrl(editItem.file_surat_permohonan_url || null);
      setFilePermohonanName(editItem.file_surat_permohonan_name || null);
      setChecklist(
        mergeChecklistWithDefaults(editItem.jenis_surat, editKat, editItem.persyaratan_checklist)
      );
      setFileSimasUrl(editItem.file_simas_url);
      setFileSimasName(editItem.file_simas_name);
      setQrSimasUrl(editItem.qr_simas_url || null);
      setMasjidId(editItem.masjid_id || '');
      setIdMasjidSimas(editItem.id_masjid_simas || '');
      setNamaMasjid(editItem.nama_masjid);
      setJenisLembaga(editItem.jenis_lembaga);
      setTipologi(editItem.tipologi || '');
      setKecamatan(editItem.kecamatan || '');
      setAlamat(editItem.alamat || '');

      const extracted =
        editItem.nomor_urut_surat || extractNomorUrutFromSurat(editItem.nomor_surat_keluar);
      setNomorUrut(extracted);
      setNomorSuratManual(editItem.nomor_surat_keluar || '');
      if (editItem.nomor_surat_keluar && !extracted) {
        setManualNomorMode(true);
      }

      setTanggalSurat(editItem.tanggal_surat_keluar || today);
      setUnitKeyPenerbit(
        editItem.unit_key_penerbit || profilKantorList[0]?.unit_key || 'kantor_kemenag_pohuwato'
      );
      setStatusPejabat(editItem.status_pejabat || 'Definitif');
      setPejabatNama(editItem.pejabat_nama || kepalaKantor.nama || '');
      setPejabatNip(editItem.pejabat_nip || kepalaKantor.nip || '');
      setPejabatJabatan(
        (editItem.pejabat_jabatan || kepalaKantor.jabatan || 'Kepala Kantor Kementerian Agama Kabupaten Pohuwato')
          .replace(/^(Plt\.?|Plh\.?)\s+/i, '')
      );
      setPeruntukan(editItem.peruntukan_rekomendasi || DEFAULT_PERUNTUKAN_REKOMENDASI);
      setStatus(editItem.status);
      setCatatan(editItem.catatan || '');
      setFileFinalUrl(editItem.file_final_url);
      setFileFinalName(editItem.file_final_name);
    } else {
      setJenisSurat(defaultJenisSurat);
      setNamaPemohon('');
      setKategoriPemohon('MASJID_MUSHALLA');
      setNomorSuratPermohonan('');
      setTanggalSuratPermohonan(today);
      setTanggalBerkasLengkap('');
      setNomorTiketPtsp('');
      setFilePermohonanUrl(null);
      setFilePermohonanName(null);
      setChecklist(buildDefaultChecklist(defaultJenisSurat, 'MASJID_MUSHALLA'));
      setFileSimasUrl(null);
      setFileSimasName(null);
      setQrSimasUrl(null);
      setMasjidId('');
      setIdMasjidSimas('');
      setNamaMasjid('');
      setJenisLembaga('MASJID');
      setTipologi('');
      setKecamatan('');
      setAlamat('');
      setNomorUrut('');
      setNomorSuratManual('');
      setTanggalSurat(today);
      setUnitKeyPenerbit(profilKantorList[0]?.unit_key || 'kantor_kemenag_pohuwato');
      setStatusPejabat('Definitif');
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
  }, [open, defaultJenisSurat, editItem, kepalaKantor]);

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

  const handleKategoriPemohonChange = (next: KategoriPemohonSimas) => {
    setKategoriPemohon(next);
    setChecklist((prev) => mergeChecklistWithDefaults(jenisSurat, next, prev));
  };

  const handleUploadPermohonan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPermohonan(true);
    setErrorMsg(null);
    try {
      const res = await uploadSuratFile(file, 'permohonan');
      setFilePermohonanUrl(res.url);
      setFilePermohonanName(res.name);
      // Otomatis centang item surat_permohonan di checklist
      setChecklist((prev) =>
        prev.map((it) =>
          it.key === 'surat_permohonan'
            ? { ...it, terpenuhi: true, file_url: res.url, file_name: res.name }
            : it
        )
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah surat permohonan.');
    } finally {
      setUploadingPermohonan(false);
      e.target.value = '';
    }
  };

  const handleUploadSyaratFile = async (
    key: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSyaratKey(key);
    setErrorMsg(null);
    try {
      const res = await uploadSuratFile(file, 'persyaratan');
      setChecklist((prev) =>
        prev.map((it) =>
          it.key === key
            ? { ...it, terpenuhi: true, file_url: res.url, file_name: res.name }
            : it
        )
      );
      if (key === 'surat_permohonan') {
        setFilePermohonanUrl(res.url);
        setFilePermohonanName(res.name);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengunggah berkas persyaratan.');
    } finally {
      setUploadingSyaratKey(null);
      e.target.value = '';
    }
  };

  const handleToggleSyarat = (key: string) => {
    setChecklist((prev) =>
      prev.map((it) => (it.key === key ? { ...it, terpenuhi: !it.terpenuhi } : it))
    );
  };

  const handleUploadSimas = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSimas(true);
    setErrorMsg(null);
    setParseNotice(null);

    try {
      // 1. Jika PDF, otomatis parse isi surat SIMAS & ekstrak QR code
      if (file.type === 'application/pdf') {
        setParsingPdf(true);
        try {
          const parsed = await parseSimasPdfFile(file);
          if (parsed.nama_masjid) setNamaMasjid(parsed.nama_masjid);
          if (parsed.id_masjid_simas) setIdMasjidSimas(parsed.id_masjid_simas);
          if (parsed.tipologi) setTipologi(parsed.tipologi);
          if (parsed.alamat) setAlamat(parsed.alamat);
          if (parsed.kecamatan) setKecamatan(parsed.kecamatan);
          setJenisLembaga(parsed.jenis_lembaga);
          if (parsed.qr_data_url) setQrSimasUrl(parsed.qr_data_url);

          const foundFields = [
            parsed.nama_masjid && 'Nama',
            parsed.id_masjid_simas && 'ID SIMAS',
            parsed.tipologi && 'Tipologi',
            parsed.alamat && 'Alamat',
            parsed.qr_data_url && 'QR/Barcode',
          ].filter(Boolean);

          if (foundFields.length > 0) {
            setParseNotice(
              `Berhasil membaca otomatis dari PDF SIMAS: ${foundFields.join(', ')}.`
            );
          } else {
            setParseNotice(
              'PDF terunggah, namun teks tidak terbaca otomatis. Silakan pilih dari daftar Masjid atau ketik manual.'
            );
          }
        } catch {
          setParseNotice(
            'PDF terunggah, namun pembacaan otomatis gagal. Silakan lengkapi data masjid secara manual.'
          );
        } finally {
          setParsingPdf(false);
        }
      }

      // 2. Upload file asli ke Supabase Storage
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
      setStep(2);
      setErrorMsg('Nama Masjid / Mushalla wajib diisi pada Tab 2 (File SIMAS & Masjid).');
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
      nama_pemohon: namaPemohon || null,
      kategori_pemohon: kategoriPemohon,
      nomor_surat_permohonan: nomorSuratPermohonan || null,
      tanggal_surat_permohonan: tanggalSuratPermohonan || null,
      tanggal_berkas_lengkap: tanggalBerkasLengkap || null,
      nomor_tiket_ptsp: nomorTiketPtsp || null,
      file_surat_permohonan_url: filePermohonanUrl,
      file_surat_permohonan_name: filePermohonanName,
      persyaratan_checklist: checklist,
      file_simas_url: fileSimasUrl,
      file_simas_name: fileSimasName,
      qr_simas_url: qrSimasUrl,
      nomor_surat_keluar: computedNomorSurat || null,
      nomor_urut_surat: manualNomorMode ? null : nomorUrut.trim() || null,
      tanggal_surat_keluar: tanggalSurat,
      pejabat_nama: pejabatNama,
      pejabat_nip: pejabatNip,
      pejabat_jabatan: effectiveJabatan || pejabatJabatan,
      status_pejabat: statusPejabat,
      unit_key_penerbit: unitKeyPenerbit || null,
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

  const busyUploading =
    uploadingPermohonan || Boolean(uploadingSyaratKey) || uploadingSimas || uploadingFinal || parsingPdf;
  const bulanPreview = tanggalSurat ? tanggalSurat.slice(5, 7) : '--';
  const tahunPreview = tanggalSurat ? tanggalSurat.slice(0, 4) : '----';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {editItem
                ? `Edit ${jenisSurat === 'REKOMENDASI' ? 'Surat Rekomendasi' : 'Surat Keterangan Terdaftar'}`
                : `Tambah ${jenisSurat === 'REKOMENDASI' ? 'Surat Rekomendasi' : 'Surat Keterangan Terdaftar'}`}
            </h2>
            <p className="text-xs text-emerald-100/90">
              Upload PDF SIMAS untuk isi otomatis data Masjid/Mushalla & QR Code, lalu atur Nomor Surat & Pejabat TTD.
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
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5 shrink-0">
          {[
            { id: 1 as const, label: '1. Permohonan & Syarat', icon: ClipboardCheck },
            { id: 2 as const, label: '2. File SIMAS & Masjid', icon: Building2 },
            { id: 3 as const, label: '3. Nomor Surat & Pejabat TTD', icon: PenTool },
            { id: 4 as const, label: '4. Upload File Fix (TTD & Cap)', icon: FileCheck2 },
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
                {/* Identitas Permohonan */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                      Data Permohonan Masuk (Sesuai Standar Pelayanan)
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Target SLA: 1 Hari Kerja • Gratis
                    </span>
                  </div>

                  {jenisSurat === 'REKOMENDASI' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                        Kategori Pemohon Rekomendasi
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { value: 'MASJID_MUSHALLA' as const, label: 'Pengurus Masjid / Mushalla' },
                          { value: 'LEMBAGA_ORMAS' as const, label: 'Lembaga / Ormas Islam' },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleKategoriPemohonChange(opt.value)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                              kategoriPemohon === opt.value
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nama Pemohon / Pengurus / Instansi
                      </label>
                      <input
                        type="text"
                        value={namaPemohon}
                        onChange={(e) => setNamaPemohon(e.target.value)}
                        placeholder="Misal: Pengurus Takmir Masjid Al-Anshor"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nomor Tiket PTSP (Opsional)
                      </label>
                      <input
                        type="text"
                        value={nomorTiketPtsp}
                        onChange={(e) => setNomorTiketPtsp(e.target.value)}
                        placeholder="Kosongkan jika tidak lewat PTSP"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                        value={nomorSuratPermohonan}
                        onChange={(e) => setNomorSuratPermohonan(e.target.value)}
                        placeholder="Misal: 005/BKM/XII/2026"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tanggal Surat Permohonan
                      </label>
                      <input
                        type="date"
                        value={tanggalSuratPermohonan}
                        onChange={(e) => setTanggalSuratPermohonan(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tanggal Berkas Lengkap (Mulai SLA)
                      </label>
                      <input
                        type="date"
                        value={tanggalBerkasLengkap}
                        onChange={(e) => setTanggalBerkasLengkap(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Upload Surat Permohonan */}
                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-emerald-950">
                        Upload Surat Permohonan (PDF / JPG / PNG)
                      </p>
                      <p className="text-[11px] text-emerald-700/80">
                        Arsip surat permohonan dari pengurus masjid/mushalla atau lembaga/ormas.
                      </p>
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                      {uploadingPermohonan ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingPermohonan
                        ? 'Mengunggah...'
                        : filePermohonanUrl
                          ? 'Ganti Surat Permohonan'
                          : 'Upload Surat Permohonan'}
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
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {filePermohonanName || 'Surat Permohonan terunggah'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={filePermohonanUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          Lihat <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setFilePermohonanUrl(null);
                            setFilePermohonanName(null);
                          }}
                          className="text-rose-500 hover:text-rose-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Checklist Persyaratan sesuai SP */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">
                      Checklist Persyaratan Standar Pelayanan ({jenisSurat === 'REKOMENDASI' ? 'Rekomendasi Bantuan' : 'SKT ID Nasional Masjid/Mushola'})
                    </p>
                    <span className="text-[11px] font-bold text-emerald-700">
                      {checklist.filter((c) => c.terpenuhi).length} / {checklist.length} terpenuhi
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {checklist.map((syarat) => (
                      <div
                        key={syarat.key}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={syarat.terpenuhi}
                            onChange={() => handleToggleSyarat(syarat.key)}
                            className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="text-xs text-slate-700 leading-snug">
                            <span className={syarat.terpenuhi ? 'font-semibold text-emerald-900' : ''}>
                              {syarat.label}
                            </span>
                            {syarat.opsional && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                Opsional
                              </span>
                            )}
                          </span>
                        </label>
                        <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                          {syarat.file_url && (
                            <a
                              href={syarat.file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100"
                            >
                              Lihat <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer">
                            {uploadingSyaratKey === syarat.key ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Upload className="w-3 h-3" />
                            )}
                            {syarat.file_url ? 'Ganti' : 'Upload'}
                            <input
                              type="file"
                              accept=".pdf,image/jpeg,image/png,image/webp"
                              onChange={(e) => handleUploadSyaratFile(syarat.key, e)}
                              disabled={uploadingSyaratKey === syarat.key}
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
                {/* Upload PDF SIMAS + Auto-extract */}
                <div className="p-4 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        Upload PDF dari Aplikasi SIMAS (Auto-Isi Data & QR Code)
                      </p>
                      <p className="text-[11px] text-emerald-700/80">
                        Nama Masjid, ID SIMAS, Tipologi, Alamat, dan Barcode QR akan diekstrak otomatis dari PDF.
                      </p>
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition shrink-0">
                      {uploadingSimas || parsingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {parsingPdf
                        ? 'Membaca PDF...'
                        : uploadingSimas
                          ? 'Mengunggah...'
                          : fileSimasUrl
                            ? 'Ganti PDF SIMAS'
                            : 'Upload PDF SIMAS'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadSimas}
                        disabled={uploadingSimas || parsingPdf}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {parseNotice && (
                    <div className="px-3 py-2 rounded-lg bg-emerald-100/80 border border-emerald-300 text-emerald-900 text-[11px] font-semibold">
                      {parseNotice}
                    </div>
                  )}

                  {fileSimasUrl && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200">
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

                {/* Data Masjid + QR Preview */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-9 space-y-4">
                    {/* Picker */}
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-[11px] font-bold text-slate-700">
                          Alternatif: Pilih dari Database Masjid & Mushalla
                        </p>
                        <div className="relative sm:w-56">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={searchMasjid}
                            onChange={(e) => setSearchMasjid(e.target.value)}
                            placeholder="Cari nama / ID / kec..."
                            className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                        </div>
                      </div>
                      <select
                        value={masjidId}
                        onChange={(e) => handlePickMasjid(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">— Pilih Masjid / Mushalla —</option>
                        {filteredMasjid.map((m) => (
                          <option key={m.id} value={m.id}>
                            [{m.jenis_lembaga}] {m.nama_masjid} — {m.id_masjid_simas || 'No ID'} ({m.kecamatan || '-'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Jenis Lembaga
                        </label>
                        <select
                          value={jenisLembaga}
                          onChange={(e) => setJenisLembaga(e.target.value as 'MASJID' | 'MUSHALLA')}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                          <option value="MASJID">Masjid</option>
                          <option value="MUSHALLA">Mushalla</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Nama Masjid / Mushalla <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={namaMasjid}
                          onChange={(e) => setNamaMasjid(e.target.value)}
                          placeholder="Otomatis dari PDF / ketik manual"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Nomor Identitas Nasional
                        </label>
                        <input
                          type="text"
                          value={idMasjidSimas}
                          onChange={(e) => setIdMasjidSimas(e.target.value)}
                          placeholder="01.4.28.04.09.000028"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Tipologi
                        </label>
                        <input
                          type="text"
                          value={tipologi}
                          onChange={(e) => setTipologi(e.target.value)}
                          placeholder="Masjid Jami"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Kecamatan
                        </label>
                        <input
                          type="text"
                          value={kecamatan}
                          onChange={(e) => setKecamatan(e.target.value)}
                          placeholder="Buntulia"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Alamat Lengkap
                      </label>
                      <input
                        type="text"
                        value={alamat}
                        onChange={(e) => setAlamat(e.target.value)}
                        placeholder="Jl. SMA Buntulia Desa Sipatana Kec. Buntulia"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* QR / Barcode Card */}
                  <div className="md:col-span-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
                    <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wide flex items-center justify-center gap-1">
                      <QrCode className="w-3.5 h-3.5 text-emerald-700" /> Barcode SIMAS
                    </p>
                    {qrSimasUrl ? (
                      <>
                        <div className="bg-white p-2 rounded-lg border border-slate-200 inline-block shadow-2xs">
                          <img
                            src={qrSimasUrl}
                            alt="QR Code SIMAS"
                            className="w-28 h-28 object-contain"
                          />
                        </div>
                        <p className="text-[10px] font-semibold text-emerald-800">
                          Ukuran cetak: 3,3 × 3,3 cm
                        </p>
                        {simasQrTargetUrl && (
                          <a
                            href={simasQrTargetUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-[9px] text-blue-700 hover:underline break-all leading-tight"
                          >
                            {simasQrTargetUrl}
                          </a>
                        )}
                      </>
                    ) : (
                      <div className="py-6 px-2 rounded-lg border border-dashed border-slate-300 bg-white text-[10px] text-slate-400">
                        Otomatis dibuat saat memilih Masjid/Mushalla atau mengisi Nomor ID SIMAS
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                {/* Kantor Penerbit Surat */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Kantor Penerbit Surat (Menentukan KOP & Daftar Pejabat TTD)
                  </label>
                  <select
                    value={unitKeyPenerbit}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      setUnitKeyPenerbit(nextKey);
                      const nextUnit = profilKantorList.find((u) => u.unit_key === nextKey);
                      if (nextUnit) {
                        if (nextUnit.jenis_unit === 'kua') {
                          setPejabatNama(nextUnit.nama_pimpinan || '');
                          setPejabatNip(nextUnit.nip_pimpinan || '');
                          setPejabatJabatan(
                            nextUnit.pimpinan || `Kepala ${nextUnit.nama_kantor}`
                          );
                        } else {
                          setPejabatNama(kepalaKantor.nama || nextUnit.nama_pimpinan || '');
                          setPejabatNip(kepalaKantor.nip || nextUnit.nip_pimpinan || '');
                          setPejabatJabatan(
                            kepalaKantor.jabatan ||
                              nextUnit.pimpinan ||
                              'Kepala Kantor Kementerian Agama Kabupaten Pohuwato'
                          );
                        }
                      }
                    }}
                    className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2.5 text-sm font-semibold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {profilKantorList.map((u) => (
                      <option key={u.unit_key} value={u.unit_key}>
                        {u.jenis_unit === 'kua' ? `[KUA] ${u.nama_kantor}` : `[Kantor Induk] ${u.nama_kantor}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Format Nomor Surat Keluar Otomatis */}
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-emerald-950">
                      Format Nomor Surat Keluar Otomatis
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!manualNomorMode) setNomorSuratManual(computedNomorSurat);
                        setManualNomorMode(!manualNomorMode);
                      }}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      {manualNomorMode ? '← Kembali ke Format Otomatis' : 'Edit Manual'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal Surat Keluar
                      </label>
                      <input
                        type="date"
                        value={tanggalSurat}
                        onChange={(e) => setTanggalSurat(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    {manualNomorMode ? (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Nomor Surat Keluar (Manual)
                        </label>
                        <input
                          type="text"
                          value={nomorSuratManual}
                          onChange={(e) => setNomorSuratManual(e.target.value)}
                          placeholder="B-3314/Kk.30.03/5-d/BA.00/12/2026"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Nomor Urut Surat (Cukup input angka)
                        </label>
                        <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500">
                          <span className="px-3 py-2.5 bg-slate-100 text-slate-600 text-xs font-mono font-bold border-r border-slate-200">
                            B-
                          </span>
                          <input
                            type="text"
                            value={nomorUrut}
                            onChange={(e) => setNomorUrut(e.target.value)}
                            placeholder="3314"
                            className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono font-bold focus:outline-none"
                          />
                          <span className="px-2.5 py-2.5 bg-slate-100 text-slate-600 text-[11px] font-mono border-l border-slate-200 whitespace-nowrap">
                            /{NOMOR_SURAT_KODE_BAKU}/{bulanPreview}/{tahunPreview}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs flex flex-wrap items-center gap-2">
                    <span className="text-slate-500 font-medium">Preview Nomor Surat:</span>
                    <span className="font-mono font-extrabold text-emerald-900">
                      {computedNomorSurat || '(Isi nomor urut di atas)'}
                    </span>
                  </div>
                </div>

                {/* Pejabat TTD + Plt./Plh. */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">
                      Pejabat Penandatangan (TTD)
                    </p>
                    {filteredPejabatOptions.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const picked = filteredPejabatOptions.find((p) => p.id === e.target.value);
                          if (picked) {
                            setPejabatNama(picked.nama);
                            setPejabatNip(picked.nip);
                            setPejabatJabatan(
                              picked.jabatan.replace(/^(Plt\.?|Plh\.?)\s+/i, '')
                            );
                          }
                        }}
                        className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900"
                      >
                        <option value="">— Pilih dari Daftar Pejabat {selectedUnitProfil?.jenis_unit === 'kua' ? 'KUA' : 'Kantor'} —</option>
                        {filteredPejabatOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Status Penandatangan
                      </label>
                      <select
                        value={statusPejabat}
                        onChange={(e) => setStatusPejabat(e.target.value as StatusPejabatTtd)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-emerald-900"
                      >
                        <option value="Definitif">Definitif (Pejabat Tetap)</option>
                        <option value="Plt.">Plt. (Pelaksana Tugas)</option>
                        <option value="Plh.">Plh. (Pelaksana Harian)</option>
                      </select>
                    </div>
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Jabatan Induk (Otomatis digabung dengan {statusPejabat})
                    </label>
                    <input
                      type="text"
                      value={pejabatJabatan}
                      onChange={(e) => setPejabatJabatan(e.target.value)}
                      placeholder="Kepala Kantor Kementerian Agama Kabupaten Pohuwato"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <p className="text-[10px] text-emerald-700 font-semibold mt-1">
                      Akan tercetak sebagai: {effectiveJabatan || '-'}
                    </p>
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

            {step === 4 && (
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
                    <strong>Pemohon:</strong> {namaPemohon || '-'} • <strong>No. Permohonan:</strong>{' '}
                    {nomorSuratPermohonan || '-'} ({tanggalSuratPermohonan || '-'})
                  </p>
                  <p className="text-slate-600">
                    <strong>Masjid/Mushalla:</strong> {namaMasjid || '-'} ({idMasjidSimas || 'No ID'})
                  </p>
                  <p className="text-slate-600">
                    <strong>Nomor Surat Keluar:</strong> {computedNomorSurat || 'Belum diisi'}
                  </p>
                  <p className="text-slate-600">
                    <strong>Pejabat TTD:</strong> {pejabatNama || '-'} — {effectiveJabatan || '-'}
                  </p>
                  <p className="text-slate-600">
                    <strong>QR SIMAS:</strong> {qrSimasUrl ? 'Tersedia' : 'Tidak ada'} •{' '}
                    <strong>File SIMAS:</strong> {fileSimasUrl ? 'Ada' : 'Belum'} •{' '}
                    <strong>File Final:</strong> {fileFinalUrl ? 'Ada' : 'Belum'}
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
                  onClick={() => setStep((s) => (Math.max(1, s - 1) as 1 | 2 | 3 | 4))}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition"
                >
                  ← Sebelumnya
                </button>
              )}
              {step < 4 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (Math.min(4, s + 1) as 1 | 2 | 3 | 4))}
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
