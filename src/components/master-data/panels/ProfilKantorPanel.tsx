'use client';

import React, { useState, useEffect } from 'react';
import type { ProfilKantorData, UserScope } from '../types';
import {
  DEFAULT_KOP_STYLE,
  KOP_FONT_OPTIONS,
  type KopLineStyle,
  type KopStyleConfig,
} from '@/lib/layanan-simas/types';
import {
  getKopStyleSetting,
  saveKopStyleSetting,
} from '@/app/admin/master/_actions/pejabat-kop';

interface ProfilKantorPanelProps {
  profilKantor: ProfilKantorData;
  setProfilKantor: React.Dispatch<React.SetStateAction<ProfilKantorData>>;
  profilUnits: ProfilKantorData[];
  selectedUnitKey: string;
  handleSelectUnitProfil: (unitKey: string) => void;
  pegawaiList: any[];
  handleSelectNamaPimpinan: (nama: string) => void;
  savingProfilKantor: boolean;
  handleSaveProfilKantor: (e: React.FormEvent) => Promise<void>;
  isSuperAdmin: boolean;
  userKuaScope: UserScope;
  logoUrl?: string;
  logoPreviewUrl?: string;
  selectedLogoFile?: File | null;
  handleLogoFileChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleSaveLogo?: (e: React.FormEvent) => Promise<void>;
  processingLogo?: boolean;
}

export function ProfilKantorPanel({
  profilKantor,
  setProfilKantor,
  profilUnits,
  selectedUnitKey,
  handleSelectUnitProfil,
  pegawaiList,
  handleSelectNamaPimpinan,
  savingProfilKantor,
  handleSaveProfilKantor,
  isSuperAdmin,
  userKuaScope,
  logoUrl = '',
  logoPreviewUrl = '',
  selectedLogoFile = null,
  handleLogoFileChange,
  handleSaveLogo,
  processingLogo = false,
}: ProfilKantorPanelProps) {
  const [kopStyle, setKopStyle] = useState<KopStyleConfig>(DEFAULT_KOP_STYLE);
  const [savingStyle, setSavingStyle] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getKopStyleSetting(selectedUnitKey || profilKantor.unit_key).then((res) => {
      if (!cancelled && res.data) setKopStyle(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedUnitKey, profilKantor.unit_key]);

  const updateLineStyle = (key: keyof KopStyleConfig, patch: Partial<KopLineStyle>) => {
    setKopStyle((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handleSubmitWithStyle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStyle(true);
    await saveKopStyleSetting(selectedUnitKey || profilKantor.unit_key, kopStyle);
    if (selectedLogoFile && handleSaveLogo) {
      await handleSaveLogo(e);
    }
    setSavingStyle(false);
    await handleSaveProfilKantor(e);
  };

  const activeLogo = logoPreviewUrl || logoUrl;
  return (
    <section className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 bg-gray-50/90 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
            Sub-Menu 01 • Profil Kantor, Satker & KUA
          </span>
          <h2 className="text-lg font-bold text-gray-900 mt-0.5">
            Modul Profil Kantor ({profilKantor.nama_kantor})
          </h2>
        </div>
        <span className="text-xs text-gray-500 font-medium">
          {isSuperAdmin
            ? 'Akses Super Admin: Kemenag & Seluruh KUA'
            : 'Akses Terbatas: Hanya KUA Unit Anda'}
        </span>
      </div>

      <form onSubmit={handleSubmitWithStyle} className="p-6 space-y-6">
        {/* Pemilih Satker / Unit / KUA */}
        <div className="p-4 sm:p-5 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="block text-xs font-bold text-gray-800 uppercase">
              Pilih Kantor / Satker / Unit KUA
            </label>
            <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg w-fit">
              {profilKantor.jenis_unit === 'kantor_kemenag'
                ? 'Induk: Kantor Kemenag Kab. Pohuwato'
                : 'Unit KUA'}
            </span>
          </div>

          {isSuperAdmin ? (
            <div className="space-y-3">
              <select
                aria-label="Pilih Kantor / Satker / Unit KUA"
                value={selectedUnitKey}
                onChange={(e) => handleSelectUnitProfil(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm bg-white text-gray-900 font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {profilUnits.map((unit) => (
                  <option key={unit.unit_key} value={unit.unit_key}>
                    {unit.jenis_unit === 'kantor_kemenag'
                      ? `[Kantor Induk] ${unit.nama_kantor}`
                      : `[KUA] ${unit.nama_kantor}`}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {profilUnits.map((unit) => {
                  const active = unit.unit_key === selectedUnitKey;
                  return (
                    <button
                      key={unit.unit_key}
                      type="button"
                      onClick={() => handleSelectUnitProfil(unit.unit_key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-400 hover:text-emerald-800'
                      }`}
                    >
                      {unit.nama_kantor}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <input
                type="text"
                readOnly
                value={profilKantor.nama_kantor}
                className="w-full border border-gray-300 bg-gray-100 rounded-xl px-3.5 py-2.5 text-sm font-bold text-gray-900"
              />
              <p className="text-[11px] text-gray-500">
                Profil KUA lain disembunyikan dan tidak dapat dilihat maupun diubah oleh admin KUA lain.
              </p>
            </div>
          )}
        </div>

        {/* Identitas & Kontak */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
              1. Nama Kantor / Satker / Unit *
            </label>
            <input
              type="text"
              required
              value={profilKantor.nama_kantor}
              onChange={(e) =>
                setProfilKantor({ ...profilKantor, nama_kantor: e.target.value })
              }
              placeholder="Contoh: Kantor Kementerian Agama Kabupaten Pohuwato / KUA Kecamatan..."
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
              2. Alamat
            </label>
            <textarea
              rows={2}
              value={profilKantor.alamat}
              onChange={(e) =>
                setProfilKantor({ ...profilKantor, alamat: e.target.value })
              }
              placeholder="Masukkan alamat lengkap kantor / satker / unit..."
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
              3a. Nomor Kontak
            </label>
            <input
              type="text"
              value={profilKantor.nomor_kontak}
              onChange={(e) =>
                setProfilKantor({ ...profilKantor, nomor_kontak: e.target.value })
              }
              placeholder="Contoh: (0443) 210xxx / 0812xxxxxxxx"
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
              3b. Website
            </label>
            <input
              type="text"
              value={profilKantor.website}
              onChange={(e) =>
                setProfilKantor({ ...profilKantor, website: e.target.value })
              }
              placeholder="Contoh: https://pohuwato.kemenag.go.id"
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
              3c. Email
            </label>
            <input
              type="email"
              value={profilKantor.email}
              onChange={(e) =>
                setProfilKantor({ ...profilKantor, email: e.target.value })
              }
              placeholder="Contoh: kemenag.pohuwato@kemenag.go.id"
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Pimpinan */}
        <div className="p-4 sm:p-5 bg-emerald-50/40 border border-emerald-200/80 rounded-2xl space-y-4">
          <div className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
            Data Pimpinan Kantor / Unit
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
                4. Pimpinan
              </label>
              <input
                type="text"
                value={profilKantor.pimpinan}
                onChange={(e) =>
                  setProfilKantor({ ...profilKantor, pimpinan: e.target.value })
                }
                placeholder="Contoh: Kepala Kantor / Kepala KUA"
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm bg-white text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
                5. Nama Pimpinan (Daftar Pegawai)
              </label>
              <select
                aria-label="Nama Pimpinan"
                value={profilKantor.nama_pimpinan}
                onChange={(e) => handleSelectNamaPimpinan(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm bg-white text-gray-900 font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="">-- Pilih Nama Pegawai --</option>
                {pegawaiList.map((peg) => {
                  const labelNama =
                    peg.nama_lengkap?.trim() ||
                    peg.nama?.trim() ||
                    `${peg.gelarDepan || ''} ${peg.namaTanpaGelar || ''} ${peg.gelarBelakang || ''}`.trim();
                  return (
                    <option key={peg.id} value={labelNama}>
                      {labelNama} {peg.nip ? `(${peg.nip})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
                6. NIP Pimpinan (Otomatis)
              </label>
              <input
                type="text"
                readOnly
                value={profilKantor.nip_pimpinan}
                placeholder="Otomatis terisi saat memilih nama"
                className="w-full border border-emerald-200 bg-emerald-50/90 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-emerald-950 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Kop Surat */}
        <div className="p-4 sm:p-5 bg-gray-50 border border-gray-200 rounded-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                Susunan Kop Surat / Dokumen (Baris 1 – 4)
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Atur teks, jenis font, ukuran huruf (pt), warna, dan logo resmi kop surat.
              </p>
            </div>
          </div>

          {/* Upload Logo Kop Surat */}
          {handleLogoFileChange && (
            <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3.5 rounded-xl border border-gray-200">
              <div className="w-16 h-16 rounded-xl bg-emerald-700 text-white font-bold flex items-center justify-center text-2xl overflow-hidden shrink-0 border border-emerald-500/30">
                {activeLogo ? (
                  <img src={activeLogo} alt="Logo Kop" className="w-full h-full object-contain bg-white p-1" />
                ) : (
                  <span>🕌</span>
                )}
              </div>
              <div className="flex-1 text-center sm:text-left min-w-0">
                <p className="text-xs font-bold text-gray-800">Logo Resmi Kop Surat & Aplikasi</p>
                <p className="text-[11px] text-gray-500">
                  Format PNG/JPG/WEBP (maks. 1 MB).
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-bold cursor-pointer transition">
                    📤 Upload Logo
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                  </label>
                  {selectedLogoFile && handleSaveLogo && (
                    <button
                      type="button"
                      disabled={processingLogo}
                      onClick={(e) => handleSaveLogo(e as unknown as React.FormEvent)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition disabled:opacity-50"
                    >
                      {processingLogo ? 'Mengunggah...' : 'Terapkan Logo Sekarang'}
                    </button>
                  )}
                </div>
                {selectedLogoFile && (
                  <p className="text-[10px] font-semibold text-emerald-700 mt-1 truncate">
                    File terpilih: {selectedLogoFile.name}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Per-Line Inputs + Style Controls */}
          <div className="space-y-3">
            {(
              [
                { num: 7, key: 'kop_baris_1' as const, styleKey: 'baris_1' as const, label: 'Kop Baris 1', ph: 'Baris pertama kop...' },
                { num: 8, key: 'kop_baris_2' as const, styleKey: 'baris_2' as const, label: 'Kop Baris 2', ph: 'Baris kedua kop...' },
                { num: 9, key: 'kop_baris_3' as const, styleKey: 'baris_3' as const, label: 'Kop Baris 3', ph: 'Baris ketiga kop...' },
                { num: 10, key: 'kop_baris_4' as const, styleKey: 'baris_4' as const, label: 'Kop Baris 4', ph: 'Alamat / kontak / website...' },
              ] as const
            ).map((row) => {
              const st = kopStyle[row.styleKey];
              return (
                <div key={row.key} className="bg-white border border-gray-200 rounded-xl p-3 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label className="text-[11px] font-bold text-gray-700 uppercase w-28 shrink-0">
                      {row.num}. {row.label}
                    </label>
                    <input
                      type="text"
                      value={profilKantor[row.key]}
                      onChange={(e) =>
                        setProfilKantor({ ...profilKantor, [row.key]: e.target.value })
                      }
                      placeholder={row.ph}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:pl-[7.5rem]">
                    <select
                      aria-label={`Font ${row.label}`}
                      value={st.fontFamily}
                      onChange={(e) => updateLineStyle(row.styleKey, { fontFamily: e.target.value })}
                      className="border border-gray-300 rounded-lg px-2 py-1 text-[11px] bg-gray-50"
                    >
                      {KOP_FONT_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1 border border-gray-300 rounded-lg px-2 py-1 bg-gray-50">
                      <span className="text-[10px] font-bold text-gray-500">Size</span>
                      <input
                        type="number"
                        min={7}
                        max={28}
                        step={0.5}
                        value={st.fontSize}
                        onChange={(e) =>
                          updateLineStyle(row.styleKey, { fontSize: Number(e.target.value) || 11 })
                        }
                        className="w-12 bg-transparent text-[11px] font-bold text-center focus:outline-none"
                      />
                      <span className="text-[10px] text-gray-500">pt</span>
                    </div>
                    <label className="flex items-center gap-1.5 border border-gray-300 rounded-lg px-2 py-1 bg-gray-50 cursor-pointer">
                      <input
                        type="color"
                        value={st.color}
                        onChange={(e) => updateLineStyle(row.styleKey, { color: e.target.value })}
                        className="w-5 h-4 border-0 bg-transparent cursor-pointer p-0"
                      />
                      <span className="text-[10px] font-mono text-gray-600">{st.color}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => updateLineStyle(row.styleKey, { bold: !st.bold })}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition ${
                        st.bold
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-gray-50 text-gray-600 border-gray-300'
                      }`}
                      title="Tebal (Bold)"
                    >
                      B
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pratinjau Kop */}
          <div className="mt-2 bg-white border-2 border-gray-200 rounded-xl p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 text-center mb-2">
              Pratinjau Kop Surat • {profilKantor.nama_kantor}
            </div>
            <div className="flex items-center gap-4 border-b-4 border-double border-gray-900 pb-3">
              {activeLogo && (
                <img
                  src={activeLogo}
                  alt="Logo"
                  className="w-16 h-16 object-contain shrink-0"
                />
              )}
              <div className="flex-1 text-center leading-tight space-y-0.5">
                {profilKantor.kop_baris_1 && (
                  <div
                    style={{
                      fontFamily: kopStyle.baris_1.fontFamily,
                      fontSize: `${kopStyle.baris_1.fontSize}pt`,
                      color: kopStyle.baris_1.color,
                      fontWeight: kopStyle.baris_1.bold ? 700 : 400,
                    }}
                  >
                    {profilKantor.kop_baris_1}
                  </div>
                )}
                {profilKantor.kop_baris_2 && (
                  <div
                    style={{
                      fontFamily: kopStyle.baris_2.fontFamily,
                      fontSize: `${kopStyle.baris_2.fontSize}pt`,
                      color: kopStyle.baris_2.color,
                      fontWeight: kopStyle.baris_2.bold ? 700 : 400,
                    }}
                  >
                    {profilKantor.kop_baris_2}
                  </div>
                )}
                {profilKantor.kop_baris_3 && (
                  <div
                    style={{
                      fontFamily: kopStyle.baris_3.fontFamily,
                      fontSize: `${kopStyle.baris_3.fontSize}pt`,
                      color: kopStyle.baris_3.color,
                      fontWeight: kopStyle.baris_3.bold ? 700 : 400,
                    }}
                  >
                    {profilKantor.kop_baris_3}
                  </div>
                )}
                {profilKantor.kop_baris_4 && (
                  <div
                    style={{
                      fontFamily: kopStyle.baris_4.fontFamily,
                      fontSize: `${kopStyle.baris_4.fontSize}pt`,
                      color: kopStyle.baris_4.color,
                      fontWeight: kopStyle.baris_4.bold ? 700 : 400,
                    }}
                  >
                    {profilKantor.kop_baris_4}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-gray-100">
          <button
            type="submit"
            disabled={savingProfilKantor || savingStyle}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-bold text-xs transition shadow-md shadow-emerald-600/20 disabled:opacity-50"
          >
            {savingProfilKantor || savingStyle ? 'Menyimpan Profil & Kop...' : '💾 Simpan Profil & Gaya Kop'}
          </button>
        </div>
      </form>
    </section>
  );
}