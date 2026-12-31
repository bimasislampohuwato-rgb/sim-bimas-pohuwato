-- Skema Layanan Permohonan Pengukuran Arah Kiblat (Masjid / Mushalla Baru)
-- Jalankan di Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.layanan_pengukuran_kiblat (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_masjid                text NOT NULL,
  jenis_lembaga              text NOT NULL DEFAULT 'MASJID', -- 'MASJID' | 'MUSHALLA'
  kecamatan                  text,
  desa_kelurahan             text,
  alamat                     text,
  nama_pemohon               text,
  no_hp_pemohon              text,

  -- Tahap 1: Data Permohonan & 3 Syarat SP (SLA 2 Hari Kerja)
  nomor_surat_permohonan     text,
  tanggal_surat_permohonan   date,
  tanggal_berkas_lengkap     date,
  nomor_tiket_ptsp           text,
  file_surat_permohonan_url  text,
  file_surat_permohonan_name text,
  persyaratan_checklist      jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- Tahap 2: Koordinat & Hasil Pengukuran Lapangan
  latitude                   double precision,
  longitude                  double precision,
  lintang_utara              text,
  bujur_timur                text,
  elevasi_tempat             double precision,
  azimut_bangunan            double precision,
  azimut_kiblat              double precision,
  penyimpangan               double precision,
  tanggal_pengukuran         date,
  petugas_pengukur           text,
  foto_pengukuran_url        text,
  foto_pengukuran_name       text,

  -- Tahap 3: Register & Pejabat TTD
  nomor_register             text,
  tanggal_terbit_sertifikat  date,
  pejabat_nama               text,
  pejabat_nip                text,
  pejabat_jabatan            text,
  status_pejabat             text NOT NULL DEFAULT 'Definitif',

  -- Tahap 4: Sertifikat Final (TTD/TTE) & Status
  file_final_url             text,
  file_final_name            text,
  status                     text NOT NULL DEFAULT 'Menunggu Pengukuran', -- 'Menunggu Pengukuran' | 'Sudah Diukur' | 'Menunggu TTE' | 'Selesai' | 'Dibatalkan'
  catatan                    text,
  pj_nama                    text,
  pj_nip                     text,
  kasi_nama                  text,
  kasi_nip                   text,
  created_by                 uuid,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_layanan_pk_status
  ON public.layanan_pengukuran_kiblat (status);

CREATE INDEX IF NOT EXISTS idx_layanan_pk_tgl_permohonan
  ON public.layanan_pengukuran_kiblat (tanggal_surat_permohonan DESC, created_at DESC);
