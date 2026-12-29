'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  getDaftarPejabatList,
  saveDaftarPejabatItem,
  deleteDaftarPejabatItem,
  type PejabatUtamaRecord,
} from '@/app/admin/master/_actions/pejabat-kop';
import type { PegawaiRefItem, ToastData } from '../types';

interface PejabatPanelProps {
  pegawaiList: PegawaiRefItem[];
  onToast: (toast: ToastData) => void;
}

const KATEGORI_PEJABAT_OPTIONS = [
  { value: 'pimpinan_kantor', label: 'Pimpinan Kantor (Kepala Kantor)', badge: 'Pimpinan Kantor' },
  { value: 'subbag_tu', label: 'Sub Bagian Tata Usaha (Kasubbag TU)', badge: 'Subbag TU' },
  { value: 'seksi_bimas', label: 'Seksi Bimas Islam', badge: 'Seksi Bimas Islam' },
  { value: 'seksi_lain', label: 'Seksi Lainnya (Pendis, PHU, dll.)', badge: 'Seksi Lainnya' },
] as const;

function getKategoriBadge(val: string): string {
  const found = KATEGORI_PEJABAT_OPTIONS.find((k) => k.value === val);
  return found ? found.badge : 'Pejabat';
}

const PRESET_JABATAN = [
  'Kepala Kantor Kementerian Agama Kabupaten Pohuwato',
  'Kepala Sub Bagian Tata Usaha',
  'Kepala Seksi Bimas Islam',
  'Kepala Seksi Pendidikan Islam',
  'Kepala Seksi Penyelenggaraan Haji dan Umrah',
  'Kepala Seksi Bimbingan Masyarakat Kristen',
];

function resolveNama(p: PegawaiRefItem): string {
  if (p.nama_lengkap?.trim()) return p.nama_lengkap.trim();
  if (p.nama?.trim()) return p.nama.trim();
  return `${p.gelarDepan || ''} ${p.namaTanpaGelar || ''} ${p.gelarBelakang || ''}`
    .replace(/\s+/g, ' ')
    .trim();
}

export function PejabatPanel({ pegawaiList, onToast }: PejabatPanelProps) {
  const [list, setList] = useState<PejabatUtamaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [namaPegawai, setNamaPegawai] = useState('');
  const [nipPegawai, setNipPegawai] = useState('');
  const [namaJabatan, setNamaJabatan] = useState('');
  const [kategori, setKategori] = useState<string>('pimpinan_kantor');
  const [urutan, setUrutan] = useState<number>(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getDaftarPejabatList();
    if (res.error) {
      onToast({ type: 'error', title: 'Gagal Memuat Pejabat', message: res.error });
    } else {
      setList(res.data);
    }
    setLoading(false);
  }, [onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditId(null);
    setNamaPegawai('');
    setNipPegawai('');
    setNamaJabatan('');
    setKategori('pimpinan_kantor');
    setUrutan(list.length + 1);
  };

  const handlePickPegawai = (pegId: string) => {
    const found = pegawaiList.find((p) => String(p.id) === pegId);
    if (!found) return;
    setNamaPegawai(resolveNama(found));
    setNipPegawai(found.nip || '');
  };

  const handleEdit = (item: PejabatUtamaRecord) => {
    setEditId(item.id);
    setNamaPegawai(item.nama_pegawai);
    setNipPegawai(item.nip_pegawai);
    setNamaJabatan(item.nama_jabatan);
    setKategori(item.kategori || 'pimpinan_kantor');
    setUrutan(item.urutan || 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveDaftarPejabatItem({
      id: editId || undefined,
      nama_pegawai: namaPegawai,
      nip_pegawai: nipPegawai,
      nama_jabatan: namaJabatan,
      kategori,
      urutan,
    });
    setSaving(false);

    if (!res.success || !res.data) {
      onToast({
        type: 'error',
        title: 'Gagal Menyimpan Pejabat',
        message: res.error || 'Terjadi kesalahan.',
      });
      return;
    }

    onToast({
      type: 'success',
      title: editId ? 'Pejabat Diperbarui' : 'Pejabat Ditambahkan',
      message: `${res.data.nama_pegawai} (${res.data.nama_jabatan}) tersimpan di Daftar Para Pejabat.`,
    });
    resetForm();
    loadData();
  };

  const handleDelete = async (item: PejabatUtamaRecord) => {
    setDeletingId(item.id);
    const res = await deleteDaftarPejabatItem(item.id);
    setDeletingId(null);
    if (!res.success) {
      onToast({
        type: 'error',
        title: 'Gagal Menghapus',
        message: res.error || 'Terjadi kesalahan.',
      });
      return;
    }
    setList((prev) => prev.filter((p) => p.id !== item.id));
    if (editId === item.id) resetForm();
    onToast({
      type: 'success',
      title: 'Pejabat Dihapus',
      message: `${item.nama_pegawai} telah dihapus dari daftar.`,
    });
  };

  return (
    <section className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 bg-gray-50/90 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
            Sub-Menu 07 • Referensi Tanda Tangan
          </span>
          <h2 className="text-lg font-bold text-gray-900 mt-0.5">
            Daftar Para Pejabat (Kepala Kantor, Kasubbag, Kepala Seksi)
          </h2>
        </div>
        <span className="text-xs text-gray-500 font-medium">{list.length} Pejabat</span>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
              {editId ? 'Edit Data Pejabat' : 'Tambah Pejabat Baru'}
            </h3>
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-bold text-gray-500 hover:text-gray-800"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              Kategori Unit / Struktur *
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white font-semibold text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              {KATEGORI_PEJABAT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              Ambil Cepat dari Daftar Pegawai (Opsional)
            </label>
            <select
              defaultValue=""
              onChange={(e) => handlePickPegawai(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs bg-white text-gray-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              <option value="">— Pilih Pegawai / Ketik Manual —</option>
              {pegawaiList.map((peg) => {
                const nm = resolveNama(peg);
                return (
                  <option key={peg.id} value={peg.id}>
                    {nm} {peg.nip ? `(${peg.nip})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              1. Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={namaPegawai}
              onChange={(e) => setNamaPegawai(e.target.value)}
              placeholder="Contoh: H. Ahmad Fauzi, S.Ag., M.HI"
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              2. NIP
            </label>
            <input
              type="text"
              value={nipPegawai}
              onChange={(e) => setNipPegawai(e.target.value)}
              placeholder="Contoh: 197501012000031001"
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              3. Nama Jabatan *
            </label>
            <input
              type="text"
              required
              value={namaJabatan}
              onChange={(e) => setNamaJabatan(e.target.value)}
              placeholder="Ketik jabatan resmi..."
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {PRESET_JABATAN.slice(0, 4).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNamaJabatan(preset)}
                  className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-semibold"
                >
                  {preset.replace('Kementerian Agama Kabupaten Pohuwato', 'Kemenag')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
              Urutan Tampil
            </label>
            <input
              type="number"
              min={1}
              value={urutan}
              onChange={(e) => setUrutan(Number(e.target.value) || 1)}
              className="w-24 border border-gray-300 rounded-xl px-3 py-1.5 text-sm bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : editId ? '💾 Simpan Perubahan' : '+ Tambahkan Pejabat'}
          </button>
        </form>

        {/* List */}
        <div className="lg:col-span-7 border border-gray-200 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-gray-500">Memuat daftar pejabat...</div>
          ) : list.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              Belum ada data pejabat. Tambahkan Kepala Kantor, Kasubbag, dan Para Kepala Seksi di form sebelah kiri.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {list.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/30 transition"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold mb-1">
                      {getKategoriBadge(item.kategori)}
                    </span>
                    <p className="text-sm font-bold text-gray-900">
                      {item.nama_pegawai || '(Belum diisi nama)'}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700">{item.nama_jabatan}</p>
                    <p className="text-[11px] font-mono text-gray-500">
                      NIP: {item.nip_pegawai || '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold"
                    >
                      {deletingId === item.id ? '...' : 'Hapus'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
