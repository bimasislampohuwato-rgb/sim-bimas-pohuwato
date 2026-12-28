-- Tambahan master referensi untuk Layanan Rohaniwan & Pembaca Doa
-- Jalankan di Supabase SQL Editor setelah docs/sql/layanan_rohaniwan.sql

-- 1. Tambah kolom jabatan penandatangan di tabel utama (opsional, agar jabatan custom tersimpan per laporan)
ALTER TABLE public.layanan_rohaniwan
  ADD COLUMN IF NOT EXISTS pj_jabatan text,
  ADD COLUMN IF NOT EXISTS kasi_jabatan text;

-- 2. Daftar Pejabat (Kepala Seksi) & Ketua Tim / Penanggung Jawab
CREATE TABLE IF NOT EXISTS public.rohaniwan_pejabat (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kategori text NOT NULL CHECK (kategori IN ('KEPALA_SEKSI', 'PENANGGUNG_JAWAB')),
  pegawai_id uuid,
  nama_lengkap text NOT NULL,
  nip text,
  jabatan text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rohaniwan_pejabat_kategori
  ON public.rohaniwan_pejabat (kategori, is_default DESC, nama_lengkap ASC);

ALTER TABLE public.rohaniwan_pejabat ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rohaniwan_pejabat_admin_bimas_all" ON public.rohaniwan_pejabat;
CREATE POLICY "rohaniwan_pejabat_admin_bimas_all"
  ON public.rohaniwan_pejabat
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role = 'super_admin' OR p.role = 'admin_bimas' OR p.jabatan_admin = 'admin_bimas')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role = 'super_admin' OR p.role = 'admin_bimas' OR p.jabatan_admin = 'admin_bimas')
    )
  );

-- 3. Daftar Pegawai yang ditunjuk sebagai Rohaniwan & Pembaca Doa
CREATE TABLE IF NOT EXISTS public.rohaniwan_daftar_petugas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pegawai_id uuid NOT NULL UNIQUE,
  nama_lengkap text NOT NULL,
  nip text,
  pangkat_gol text,
  jabatan text,
  peran_default text NOT NULL DEFAULT 'Rohaniwan & Pembaca Doa',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rohaniwan_daftar_petugas_nama
  ON public.rohaniwan_daftar_petugas (nama_lengkap ASC);

ALTER TABLE public.rohaniwan_daftar_petugas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rohaniwan_daftar_petugas_admin_bimas_all" ON public.rohaniwan_daftar_petugas;
CREATE POLICY "rohaniwan_daftar_petugas_admin_bimas_all"
  ON public.rohaniwan_daftar_petugas
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role = 'super_admin' OR p.role = 'admin_bimas' OR p.jabatan_admin = 'admin_bimas')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (p.role = 'super_admin' OR p.role = 'admin_bimas' OR p.jabatan_admin = 'admin_bimas')
    )
  );
