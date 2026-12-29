-- Pembaruan skema Layanan Surat Keterangan & Rekomendasi (SIMAS) v2
-- Jalankan di Supabase SQL Editor setelah docs/sql/layanan_surat_simas.sql

ALTER TABLE public.layanan_surat_simas
  ADD COLUMN IF NOT EXISTS qr_simas_url text,
  ADD COLUMN IF NOT EXISTS nomor_urut_surat text,
  ADD COLUMN IF NOT EXISTS status_pejabat text NOT NULL DEFAULT 'Definitif',
  ADD COLUMN IF NOT EXISTS unit_key_penerbit text;
