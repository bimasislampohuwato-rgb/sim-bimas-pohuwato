-- Tambahan kolom Alur Persetujuan TTE Internal & Upload PDF Final Hasil TTE BSrE
-- Tabel: public.masjid_arah_kiblat
-- Jalankan di Supabase SQL Editor

ALTER TABLE public.masjid_arah_kiblat
  ADD COLUMN IF NOT EXISTS tte_status text DEFAULT 'MENUNGGU_TTE',
  ADD COLUMN IF NOT EXISTS tte_pejabat_nama text,
  ADD COLUMN IF NOT EXISTS tte_pejabat_nip text,
  ADD COLUMN IF NOT EXISTS tte_pejabat_jabatan text,
  ADD COLUMN IF NOT EXISTS tte_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS tte_approved_by uuid,
  ADD COLUMN IF NOT EXISTS file_sertifikat_final_url text,
  ADD COLUMN IF NOT EXISTS file_sertifikat_final_name text;
