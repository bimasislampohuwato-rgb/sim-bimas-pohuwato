-- Tabel khusus pengelolaan Layanan Rohaniwan & Pembaca Doa
-- Menu: Data Kebimasislaman -> Layanan Rohaniwan & Pembaca Doa (Khusus Admin Bimas & Super Admin)

CREATE TABLE IF NOT EXISTS public.layanan_rohaniwan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jenis_layanan text NOT NULL DEFAULT 'ROHANIWAN_DAN_PEMBACA_DOA',
  instansi_pemohon text NOT NULL,
  nomor_surat_permohonan text NOT NULL,
  tanggal_surat_permohonan date NOT NULL,
  nama_kegiatan text NOT NULL,
  tanggal_kegiatan date NOT NULL,
  waktu_kegiatan text NOT NULL,
  tempat_kegiatan text NOT NULL,
  file_surat_permohonan_url text,
  file_surat_permohonan_name text,
  petugas_list jsonb NOT NULL DEFAULT '[]'::jsonb,
  file_surat_tugas_url text,
  file_surat_tugas_name text,
  foto_kegiatan_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'Menunggu',
  catatan text,
  pj_nama text,
  pj_nip text,
  kasi_nama text,
  kasi_nip text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_layanan_rohaniwan_tanggal_kegiatan
  ON public.layanan_rohaniwan (tanggal_kegiatan DESC);

CREATE INDEX IF NOT EXISTS idx_layanan_rohaniwan_status
  ON public.layanan_rohaniwan (status);

CREATE INDEX IF NOT EXISTS idx_layanan_rohaniwan_created_at
  ON public.layanan_rohaniwan (created_at DESC);

ALTER TABLE public.layanan_rohaniwan ENABLE ROW LEVEL SECURITY;

-- Policy hanya untuk user yang memiliki role admin_bimas atau super_admin
DROP POLICY IF EXISTS "layanan_rohaniwan_admin_bimas_all" ON public.layanan_rohaniwan;
CREATE POLICY "layanan_rohaniwan_admin_bimas_all"
  ON public.layanan_rohaniwan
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
