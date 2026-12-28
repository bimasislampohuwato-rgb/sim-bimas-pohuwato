'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Loader2,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  saveDaftarPetugas,
  deleteDaftarPetugas,
} from '@/app/admin/kebimasislaman/_actions/rohaniwan';
import {
  PERAN_PETUGAS_OPTIONS,
  type PegawaiPickerItem,
  type PeranPetugas,
  type RohaniwanDaftarPetugasItem,
} from '@/lib/rohaniwan/types';

interface DaftarRohaniwanTabProps {
  daftarPetugasList: RohaniwanDaftarPetugasItem[];
  pegawaiOptions: PegawaiPickerItem[];
  onChange: (nextList: RohaniwanDaftarPetugasItem[]) => void;
  onToast: (type: 'success' | 'error', title: string, message: string) => void;
}

export default function DaftarRohaniwanTab({
  daftarPetugasList,
  pegawaiOptions,
  onChange,
  onToast,
}: DaftarRohaniwanTabProps) {
  const [searchPegawai, setSearchPegawai] = useState('');
  const [searchDaftar, setSearchDaftar] = useState('');
  const [selectedPegawaiId, setSelectedPegawaiId] = useState('');
  const [peranDefault, setPeranDefault] = useState<PeranPetugas>('Rohaniwan & Pembaca Doa');
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const existingPegawaiIds = useMemo(
    () => new Set(daftarPetugasList.map((d) => d.pegawai_id)),
    [daftarPetugasList]
  );

  const availablePegawai = useMemo(() => {
    const q = searchPegawai.trim().toLowerCase();
    return pegawaiOptions.filter((p) => {
      if (existingPegawaiIds.has(p.id)) return false;
      if (!q) return true;
      return `${p.nama_lengkap} ${p.nip} ${p.jabatan} ${p.pangkat_gol}`.toLowerCase().includes(q);
    });
  }, [pegawaiOptions, existingPegawaiIds, searchPegawai]);

  const filteredDaftar = useMemo(() => {
    const q = searchDaftar.trim().toLowerCase();
    return daftarPetugasList.filter((d) => {
      if (!q) return true;
      return `${d.nama_lengkap} ${d.nip} ${d.jabatan} ${d.pangkat_gol} ${d.peran_default}`
        .toLowerCase()
        .includes(q);
    });
  }, [daftarPetugasList, searchDaftar]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const peg = pegawaiOptions.find((p) => p.id === selectedPegawaiId);
    if (!peg) {
      setErrorMsg('Pilih pegawai dari daftar terlebih dahulu.');
      return;
    }

    setSaving(true);
    const res = await saveDaftarPetugas({
      pegawai_id: peg.id,
      nama_lengkap: peg.nama_lengkap,
      nip: peg.nip,
      pangkat_gol: peg.pangkat_gol,
      jabatan: peg.jabatan,
      peran_default: peranDefault,
      is_active: true,
    });
    setSaving(false);

    if (!res.success || !res.data) {
      setErrorMsg(res.error || 'Gagal menambahkan pegawai.');
      return;
    }

    const saved = res.data;
    const next = [...daftarPetugasList.filter((d) => d.id !== saved.id), saved].sort((a, b) =>
      a.nama_lengkap.localeCompare(b.nama_lengkap)
    );
    onChange(next);
    setSelectedPegawaiId('');
    onToast(
      'success',
      'Ditambahkan ke Daftar Rohaniwan',
      `${saved.nama_lengkap} kini tersedia pada pilihan cepat Petugas Pelaksana.`
    );
  };

  const handleUpdatePeran = async (item: RohaniwanDaftarPetugasItem, nextPeran: PeranPetugas) => {
    setUpdatingId(item.id);
    const res = await saveDaftarPetugas({
      id: item.id,
      pegawai_id: item.pegawai_id,
      nama_lengkap: item.nama_lengkap,
      nip: item.nip,
      pangkat_gol: item.pangkat_gol,
      jabatan: item.jabatan,
      peran_default: nextPeran,
      is_active: item.is_active,
    });
    setUpdatingId(null);
    if (!res.success || !res.data) {
      onToast('error', 'Gagal Memperbarui Peran', res.error || 'Terjadi kesalahan.');
      return;
    }
    onChange(daftarPetugasList.map((d) => (d.id === item.id ? res.data! : d)));
  };

  const handleDelete = async (item: RohaniwanDaftarPetugasItem) => {
    setDeletingId(item.id);
    const res = await deleteDaftarPetugas(item.id);
    setDeletingId(null);
    if (!res.success) {
      onToast('error', 'Gagal Menghapus', res.error || 'Terjadi kesalahan.');
      return;
    }
    onChange(daftarPetugasList.filter((d) => d.id !== item.id));
    onToast('success', 'Dihapus dari Daftar', `${item.nama_lengkap} dikeluarkan dari daftar.`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Add form */}
      <form
        onSubmit={handleAdd}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Tambah ke Daftar Rohaniwan & Doa</h3>
            <p className="text-[11px] text-slate-500">
              Diambil dari seluruh Daftar Pegawai ({pegawaiOptions.length} pegawai).
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Cari Pegawai
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchPegawai}
              onChange={(e) => setSearchPegawai(e.target.value)}
              placeholder="Ketik nama, NIP, atau jabatan..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Pilih Pegawai <span className="text-rose-500">*</span>
          </label>
          <select
            required
            value={selectedPegawaiId}
            onChange={(e) => setSelectedPegawaiId(e.target.value)}
            size={6}
            className="w-full rounded-xl border border-slate-300 p-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {availablePegawai.length === 0 ? (
              <option disabled value="">
                Tidak ada pegawai yang cocok / semua sudah ditambahkan
              </option>
            ) : (
              availablePegawai.map((p) => (
                <option key={p.id} value={p.id} className="px-2 py-1.5 rounded-lg">
                  {p.nama_lengkap} {p.nip ? `— ${p.nip}` : ''}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Peran Default Tugas
          </label>
          <select
            value={peranDefault}
            onChange={(e) => setPeranDefault(e.target.value as PeranPetugas)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {PERAN_PETUGAS_OPTIONS.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving || !selectedPegawaiId}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold shadow-sm transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {saving ? 'Menyimpan...' : 'Masukkan ke Daftar Rohaniwan'}
        </button>

        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Hanya pegawai yang masuk daftar ini yang akan muncul di pilihan cepat{' '}
            <strong>Petugas Pelaksana</strong> saat mengisi permohonan.
          </span>
        </div>
      </form>

      {/* Curated list */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-800">
              Daftar Pegawai Rohaniwan & Pembaca Doa ({daftarPetugasList.length})
            </h3>
          </div>
          <div className="relative sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchDaftar}
              onChange={(e) => setSearchDaftar(e.target.value)}
              placeholder="Cari di daftar..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {filteredDaftar.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {daftarPetugasList.length === 0
              ? 'Belum ada pegawai yang ditunjuk sebagai Rohaniwan / Pembaca Doa.'
              : 'Tidak ada data yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDaftar.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/30 transition"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800">{item.nama_lengkap}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.nip ? `NIP. ${item.nip}` : 'Non-ASN'}
                    {item.pangkat_gol ? ` • ${item.pangkat_gol}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-600">{item.jabatan || '-'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={item.peran_default}
                    disabled={updatingId === item.id}
                    onChange={(e) =>
                      handleUpdatePeran(item, e.target.value as PeranPetugas)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {PERAN_PETUGAS_OPTIONS.map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                    title="Hapus dari daftar"
                  >
                    {deletingId === item.id ? (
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
    </div>
  );
}
