-- Skema Layanan SKT Majelis Taklim Baru & Perpanjangan (SIMPENAIS)
-- Jalankan di Supabase SQL Editor

-- 1. Tambahan kolom masa berlaku SKT pada tabel master majelis_taklim (opsional/otomatis +5 tahun)
ALTER TABLE public.majelis_taklim
  ADD COLUMN IF NOT EXISTS tanggal_terbit_skt date,
  ADD COLUMN IF NOT EXISTS tanggal_berakhir_skt date;

-- 2. Tabel transaksi layanan SKT Baru & Perpanjangan Majelis Taklim
CREATE TABLE IF NOT EXISTS public.layanan_majelis_taklim (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jenis_layanan              text NOT NULL DEFAULT 'SKT_BARU', -- 'SKT_BARU' | 'PERPANJANGAN'
  majelis_id                 uuid REFERENCES public.majelis_taklim(id) ON DELETE SET NULL,
  nama_majelis_taklim        text NOT NULL,
  ketua_pimpinan             text,
  tahun_berdiri              integer,
  kecamatan                  text,
  kelurahan                  text,
  alamat                     text,
  jumlah_jamaah_fix          integer,
  nomor_skt_lama             text,
  tanggal_berakhir_lama      date,

  -- Tahap 1: Data Permohonan & Persyaratan SP
  nama_pemohon               text,
  nomor_surat_permohonan     text,
  tanggal_surat_permohonan   date,
  tanggal_berkas_lengkap     date,
  nomor_tiket_ptsp           text,
  file_surat_permohonan_url  text,
  file_surat_permohonan_name text,
  persyaratan_checklist      jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- Tahap 2: File SKT dari SIMPENAIS
  file_simpenais_url         text,
  file_simpenais_name        text,

  -- Tahap 3: Penerbitan SKT & Surat Pengantar/Keterangan
  nomor_skt_baru             text,
  nomor_surat_keluar         text,
  tanggal_terbit_skt         date,
  tanggal_berakhir_skt       date,
  unit_key_penerbit          text,
  pejabat_nama               text,
  pejabat_nip                text,
  pejabat_jabatan            text,
  status_pejabat             text NOT NULL DEFAULT 'Definitif',

  -- Tahap 4: File Final (TTD & Cap)
  file_final_url             text,
  file_final_name            text,

  status                     text NOT NULL DEFAULT 'Draft', -- 'Draft' | 'Menunggu TTD' | 'Selesai' | 'Dibatalkan'
  catatan                    text,
  pj_nama                    text,
  pj_nip                     text,
  kasi_nama                  text,
  kasi_nip                   text,
  created_by                 uuid,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_layanan_mt_jenis
  ON public.layanan_majelis_taklim (jenis_layanan);

CREATE INDEX IF NOT EXISTS idx_layanan_mt_status
  ON public.layanan_majelis_taklim (status);

CREATE INDEX IF NOT EXISTS idx_layanan_mt_tgl_permohonan
  ON public.layanan_majelis_taklim (tanggal_surat_permohonan DESC);

CREATE INDEX IF NOT EXISTS idx_layanan_mt_tgl_terbit
  ON public.layanan_majelis_taklim (tanggal_terbit_skt DESC, created_at DESC);
