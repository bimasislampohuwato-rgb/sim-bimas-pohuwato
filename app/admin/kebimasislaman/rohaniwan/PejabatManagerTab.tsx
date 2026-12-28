'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Star,
  Loader2,
  AlertCircle,
  UserCog,
  X,
} from 'lucide-react';
import {
  saveRohaniwanPejabat,
  deleteRohaniwanPejabat,
} from '@/app/admin/kebimasislaman/_actions/rohaniwan';
import type {
  KategoriPejabatRohaniwan,
  PegawaiPickerItem,
  RohaniwanPejabatItem,
} from '@/lib/rohaniwan/types';

interface PejabatManagerTabProps {
  pejabatList: RohaniwanPejabatItem[];
  pegawaiOptions: PegawaiPickerItem[];
  onChange: (nextList: RohaniwanPejabatItem[]) => void;
  onToast: (type: 'success' | 'error', title: string, message: string) => void;
}

export default function PejabatManagerTab({
  pejabatList,
  pegawaiOptions,
  onChange,
  onToast,
}: PejabatManagerTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kategori, setKategori] = useState<KategoriPejabatRohaniwan>('KEPALA_SEKSI');
  const [pegawaiId, setPegawaiId] = useState<string>('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('Kepala Seksi Bimas Islam');
  const [isDefault, setIsDefault] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const kasiList = useMemo(
    () => pejabatList.filter((p) => p.kategori === 'KEPALA_SEKSI'),
    [pejabatList]
  );
  const pjList = useMemo(
    () => pejabatList.filter((p) => p.kategori === 'PENANGGUNG_JAWAB'),
    [pejabatList]
  );

  const resetForm = (nextKategori: KategoriPejabatRohaniwan = kategori) => {
    setEditingId(null);
    setKategori(nextKategori);
    setPegawaiId('');
    setNamaLengkap('');
    setNip('');
    setJabatan(
      nextKategori === 'KEPALA_SEKSI'
        ? 'Kepala Seksi Bimas Islam'
        : 'Ketua Tim / Penanggung Jawab'
    );
    setIsDefault(false);
    setErrorMsg(null);
  };

  const handlePickPegawai = (id: string) => {
    setPegawaiId(id);
    const found = pegawaiOptions.find((p) => p.id === id);
    if (found) {
      setNamaLengkap(found.nama_lengkap);
      setNip(found.nip || '');
    }
  };

  const handleEdit = (item: RohaniwanPejabatItem) => {
    setEditingId(item.id);
    setKategori(item.kategori);
    setPegawaiId(item.pegawai_id || '');
    setNamaLengkap(item.nama_lengkap);
    setNip(item.nip);
    setJabatan(item.jabatan);
    setIsDefault(item.is_default);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!namaLengkap.trim()) {
      setErrorMsg('Nama lengkap wajib diisi.');
      return;
    }
    if (!jabatan.trim()) {
      setErrorMsg('Jabatan wajib diketik.');
      return;
    }

    setSaving(true);
    const res = await saveRohaniwanPejabat({
      id: editingId || undefined,
      kategori,
      pegawai_id: pegawaiId || null,
      nama_lengkap: namaLengkap,
      nip,
      jabatan,
      is_default: isDefault,
      is_active: true,
    });
    setSaving(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || 'Gagal menyimpan data pejabat.');
      return;
    }

    const saved = res.data;
    let next = pejabatList.map((p) =>
      saved.is_default && p.kategori === saved.kategori && p.id !== saved.id
        ? { ...p, is_default: false }
        : p
    );
    if (editingId) {
      next = next.map((p) => (p.id === saved.id ? saved : p));
    } else {
      next = [saved, ...next];
    }
    next.sort((a, b) => {
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
      return a.nama_lengkap.localeCompare(b.nama_lengkap);
    });
    onChange(next);
    onToast(
      'success',
      editingId ? 'Pejabat Diperbarui' : 'Pejabat Ditambahkan',
      `${saved.nama_lengkap} (${saved.jabatan}) siap dipilih pada form & laporan.`
    );
    resetForm(saved.kategori);
  };

  const handleDelete = async (item: RohaniwanPejabatItem) => {
    setDeletingId(item.id);
    const res = await deleteRohaniwanPejabat(item.id);
    setDeletingId(null);
    if (!res.success) {
      onToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    onChange(pejabatList.filter((p) => p.id !== item.id));
    if (editingId === item.id) resetForm();
    onToast('success', 'Data Dihapus', `${item.nama_lengkap} dihapus dari daftar pejabat.`);
  };

  const handleSetDefault = async (item: RohaniwanPejabatItem) => {
    const res = await saveRohaniwanPejabat({
      id: item.id,
      kategori: item.kategori,
      pegawai_id: item.pegawai_id,
      nama_lengkap: item.nama_lengkap,
      nip: item.nip,
      jabatan: item.jabatan,
      is_default: true,
      is_active: true,
    });
    if (!res.success || !res.data) {
      onToast('error', 'Gagal Mengatur Default', res.error || 'Terjadi kesalahan.');
      return;
    }
    const next = pejabatList.map((p) =>
      p.kategori === item.kategori
        ? { ...p, is_default: p.id === item.id }
        : p
    );
    next.sort((a, b) => {
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
      return a.nama_lengkap.localeCompare(b.nama_lengkap);
    });
    onChange(next);
    onToast('success', 'Default Diperbarui', `${item.nama_lengkap} menjadi pilihan utama.`);
  };

  const renderGroup = (title: string, badge: string, rows: RohaniwanPejabatItem[]) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-sm font-bold text-slate-800">{title}</h3>
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
          {rows.length} {badge}
        </span>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          Belum ada data. Tambahkan melalui formulir di samping.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {rows.map((row) => (
            <div
              key={row.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/30 transition"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-800">{row.nama_lengkap}</p>
                  {row.is_default && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> Default
                    </span>
                  )}
                </div>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">{row.jabatan}</p>
                <p className="text-[11px] text-slate-500">
                  {row.nip ? `NIP. ${row.nip}` : 'NIP belum diisi'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {!row.is_default && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(row)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold transition"
                    title="Jadikan pilihan default"
                  >
                    Jadikan Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleEdit(row)}
                  className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={deletingId === row.id}
                  onClick={() => handleDelete(row)}
                  className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                  title="Hapus"
                >
                  {deletingId === row.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                {editingId ? 'Edit Data Pejabat' : 'Tambah Pejabat / Penanggung Jawab'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Menjadi referensi otomatis di Form & Laporan PDF.
              </p>
            </div>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              title="Batal edit"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Kategori Penandatangan
          </label>
          <select
            value={kategori}
            onChange={(e) => {
              const nextKat = e.target.value as KategoriPejabatRohaniwan;
              setKategori(nextKat);
              if (!editingId) {
                setJabatan(
                  nextKat === 'KEPALA_SEKSI'
                    ? 'Kepala Seksi Bimas Islam'
                    : 'Ketua Tim / Penanggung Jawab'
                );
              }
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="KEPALA_SEKSI">Mengetahui — Kepala Seksi</option>
            <option value="PENANGGUNG_JAWAB">Ketua Tim / Penanggung Jawab</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Ambil dari Daftar Pegawai (Opsional)
          </label>
          <select
            value={pegawaiId}
            onChange={(e) => handlePickPegawai(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">— Pilih Pegawai / Ketik Manual —</option>
            {pegawaiOptions.map((peg) => (
              <option key={peg.id} value={peg.id}>
                {peg.nama_lengkap} {peg.nip ? `(${peg.nip})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Nama Lengkap <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={namaLengkap}
            onChange={(e) => setNamaLengkap(e.target.value)}
            placeholder="Contoh: H. Ahmad Fauzi, S.Ag., M.HI"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">NIP</label>
          <input
            type="text"
            value={nip}
            onChange={(e) => setNip(e.target.value)}
            placeholder="Contoh: 197805122005011003"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Jabatan (Ketik Sesuai Jabatan Resmi) <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={jabatan}
            onChange={(e) => setJabatan(e.target.value)}
            placeholder="Contoh: Kepala Seksi Bimas Islam / Plt. Kasi / Ketua Tim Bina KUA"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Teks jabatan ini akan tercetak langsung di atas kolom tanda tangan laporan PDF.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 font-medium cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          Jadikan pilihan default untuk laporan baru
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold shadow-sm transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambahkan ke Daftar'}
        </button>
      </form>

      {/* Lists */}
      <div className="lg:col-span-7 space-y-5">
        {renderGroup('Daftar Kepala Seksi (Mengetahui)', 'Pejabat', kasiList)}
        {renderGroup('Daftar Ketua Tim / Penanggung Jawab', 'Pejabat', pjList)}
      </div>
    </div>
  );
}
