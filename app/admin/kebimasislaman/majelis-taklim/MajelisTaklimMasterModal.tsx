'use client';

import React, { useState, useEffect } from 'react';
import { X, Loader2, ExternalLink, AlertCircle } from 'lucide-react';
import { addFiveYears, getMasaBerlakuStatus, type MajelisTaklimItem } from '@/lib/majelis-taklim/types';
import { saveMajelisTaklimMaster } from '@/app/admin/kebimasislaman/_actions/majelis-taklim';
import { formatTanggalIndo } from '@/lib/rohaniwan/types';

interface MajelisTaklimMasterModalProps {
  open: boolean;
  mode: 'view' | 'create' | 'edit';
  item: MajelisTaklimItem | null;
  kecamatanOptions: string[];
  onClose: () => void;
  onSaved: (saved: MajelisTaklimItem, isEdit: boolean) => void;
}

export default function MajelisTaklimMasterModal({
  open,
  mode,
  item,
  kecamatanOptions,
  onClose,
  onSaved,
}: MajelisTaklimMasterModalProps) {
  const readOnly = mode === 'view';
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nomorSkt, setNomorSkt] = useState('');
  const [nama, setNama] = useState('');
  const [ketua, setKetua] = useState('');
  const [tahunBerdiri, setTahunBerdiri] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [kelurahan, setKelurahan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [telepon, setTelepon] = useState('');
  const [email, setEmail] = useState('');
  const [jamaahFix, setJamaahFix] = useState('');
  const [pengurus, setPengurus] = useState('');
  const [afiliasi, setAfiliasi] = useState('');
  const [tglTerbit, setTglTerbit] = useState('');
  const [tglBerakhir, setTglBerakhir] = useState('');
  const [skUrl, setSkUrl] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (item) {
      setNomorSkt(item.nomor_skt || '');
      setNama(item.nama_majelis_taklim || '');
      setKetua(item.ketua_pimpinan || '');
      setTahunBerdiri(item.tahun_berdiri ? String(item.tahun_berdiri) : '');
      setKecamatan(item.kecamatan || '');
      setKelurahan(item.kelurahan || '');
      setAlamat(item.alamat || '');
      setTelepon(item.telepon_pengurus || item.telepon_lembaga || '');
      setEmail(item.email || '');
      setJamaahFix(item.jumlah_jamaah_fix !== null ? String(item.jumlah_jamaah_fix) : '');
      setPengurus(item.jumlah_pengurus !== null ? String(item.jumlah_pengurus) : '');
      setAfiliasi(item.afiliasi || '');
      setTglTerbit(item.tanggal_terbit_skt || '');
      setTglBerakhir(item.tanggal_berakhir_skt || '');
      setSkUrl(item.sk_pengurus_url || '');
      setFotoUrl(item.foto_kegiatan_url || '');
    } else {
      setNomorSkt('');
      setNama('');
      setKetua('');
      setTahunBerdiri('');
      setKecamatan('');
      setKelurahan('');
      setAlamat('');
      setTelepon('');
      setEmail('');
      setJamaahFix('');
      setPengurus('');
      setAfiliasi('');
      setTglTerbit('');
      setTglBerakhir('');
      setSkUrl('');
      setFotoUrl('');
    }
  }, [open, item]);

  if (!open) return null;

  const masaInfo = getMasaBerlakuStatus(tglBerakhir || (tglTerbit ? addFiveYears(tglTerbit) : null));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setErrorMsg(null);
    setSaving(true);
    const res = await saveMajelisTaklimMaster({
      id: mode === 'edit' ? item?.id : undefined,
      nomor_skt: nomorSkt,
      nama_majelis_taklim: nama,
      ketua_pimpinan: ketua || null,
      tahun_berdiri: tahunBerdiri ? Number(tahunBerdiri) : null,
      kecamatan: kecamatan || null,
      kelurahan: kelurahan || null,
      alamat: alamat || null,
      telepon_pengurus: telepon || null,
      email: email || null,
      jumlah_jamaah_fix: jamaahFix ? Number(jamaahFix) : null,
      jumlah_pengurus: pengurus ? Number(pengurus) : 0,
      afiliasi: afiliasi || null,
      sk_pengurus_url: skUrl || null,
      foto_kegiatan_url: fotoUrl || null,
      tanggal_terbit_skt: tglTerbit || null,
      tanggal_berakhir_skt: tglBerakhir || (tglTerbit ? addFiveYears(tglTerbit) : null),
    });
    setSaving(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || 'Gagal menyimpan data Majelis Taklim.');
      return;
    }
    onSaved(res.data, mode === 'edit');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#065f46] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {mode === 'view'
                ? 'Detail Majelis Taklim'
                : mode === 'edit'
                  ? 'Edit Majelis Taklim'
                  : 'Tambah Majelis Taklim'}
            </h2>
            <p className="text-xs text-emerald-100">
              {nomorSkt || 'Data Master SIMPENAIS Kementerian Agama'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nomor SKT <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={readOnly}
                  value={nomorSkt}
                  onChange={(e) => setNomorSkt(e.target.value)}
                  placeholder="MT025037504032026001"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Majelis Taklim <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={readOnly}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="AL MUBAROK"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Ketua / Pimpinan</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={ketua}
                  onChange={(e) => setKetua(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tahun Berdiri</label>
                <input
                  type="number"
                  disabled={readOnly}
                  value={tahunBerdiri}
                  onChange={(e) => setTahunBerdiri(e.target.value)}
                  placeholder="2020"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kecamatan</label>
                {readOnly ? (
                  <input
                    type="text"
                    disabled
                    value={kecamatan}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-slate-50"
                  />
                ) : (
                  <input
                    type="text"
                    list="mt-kec-list"
                    value={kecamatan}
                    onChange={(e) => setKecamatan(e.target.value)}
                    placeholder="RANDANGAN"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
                <datalist id="mt-kec-list">
                  {kecamatanOptions.map((k) => (
                    <option key={k} value={k} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Desa / Kelurahan</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={kelurahan}
                  onChange={(e) => setKelurahan(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Alamat Lengkap</label>
              <input
                type="text"
                disabled={readOnly}
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jml. Jamaah</label>
                <input
                  type="number"
                  disabled={readOnly}
                  value={jamaahFix}
                  onChange={(e) => setJamaahFix(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jml. Pengurus</label>
                <input
                  type="number"
                  disabled={readOnly}
                  value={pengurus}
                  onChange={(e) => setPengurus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Afiliasi Ormas</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={afiliasi}
                  onChange={(e) => setAfiliasi(e.target.value)}
                  placeholder="Nahdlatul Ulama"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">No. HP / Telepon</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={telepon}
                  onChange={(e) => setTelepon(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Email</label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            {/* Masa Berlaku SKT 5 Tahun */}
            <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-emerald-950">Masa Berlaku SKT (5 Tahun)</p>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${masaInfo.badgeClass}`}>
                  {masaInfo.label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Tanggal Dikeluarkan SKT
                  </label>
                  <input
                    type="date"
                    disabled={readOnly}
                    value={tglTerbit}
                    onChange={(e) => {
                      const next = e.target.value;
                      setTglTerbit(next);
                      setTglBerakhir(next ? addFiveYears(next) : '');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Berlaku Sampai (Otomatis +5 Tahun)
                  </label>
                  <input
                    type="date"
                    disabled={readOnly}
                    value={tglBerakhir}
                    onChange={(e) => setTglBerakhir(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:bg-slate-50"
                  />
                  {readOnly && tglBerakhir && (
                    <p className="text-[10px] text-emerald-700 mt-1">
                      {formatTanggalIndo(tglBerakhir)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Link Dokumen SIMPENAIS */}
            {(skUrl || fotoUrl || !readOnly) && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-bold text-slate-800">Tautan Dokumen SIMPENAIS</p>
                <div className="flex flex-wrap gap-2">
                  {skUrl && (
                    <a
                      href={skUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold hover:bg-emerald-200"
                    >
                      SK Pengurus <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {fotoUrl && (
                    <a
                      href={fotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-100 text-blue-800 text-xs font-bold hover:bg-blue-200"
                    >
                      Foto Kegiatan <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {readOnly && !skUrl && !fotoUrl && (
                    <span className="text-slate-400">Tidak ada tautan dokumen.</span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
            >
              {readOnly ? 'Tutup' : 'Batal'}
            </button>
            {!readOnly && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
