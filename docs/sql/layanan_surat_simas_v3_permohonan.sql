-- Pembaruan skema Layanan Surat Keterangan & Rekomendasi (SIMAS) v3: Tahap Permohonan & Persyaratan SP
-- Jalankan di Supabase SQL Editor setelah docs/sql/layanan_surat_simas_v2.sql

ALTER TABLE public.layanan_surat_simas
  ADD COLUMN IF NOT EXISTS nama_pemohon text,
  ADD COLUMN IF NOT EXISTS kategori_pemohon text NOT NULL DEFAULT 'MASJID_MUSHALLA',
  ADD COLUMN IF NOT EXISTS nomor_surat_permohonan text,
  ADD COLUMN IF NOT EXISTS tanggal_surat_permohonan date,
  ADD COLUMN IF NOT EXISTS tanggal_berkas_lengkap date,
  ADD COLUMN IF NOT EXISTS nomor_tiket_ptsp text,
  ADD COLUMN IF NOT EXISTS file_surat_permohonan_url text,
  ADD COLUMN IF NOT EXISTS file_surat_permohonan_name text,
  ADD COLUMN IF NOT EXISTS persyaratan_checklist jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_layanan_surat_simas_tgl_permohonan
  ON public.layanan_surat_simas (tanggal_surat_permohonan DESC);

CREATE INDEX IF NOT EXISTS idx_layanan_surat_simas_tgl_lengkap
  ON public.layanan_surat_simas (tanggal_berkas_lengkap DESC);
