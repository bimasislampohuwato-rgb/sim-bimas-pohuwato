-- Tabel pengelolaan Layanan Surat Keterangan Terdaftar & Surat Rekomendasi (SIMAS)
-- Menu: Data Kebimasislaman -> Masjid & Mushalla -> Surat Keterangan & Rekomendasi

CREATE TABLE IF NOT EXISTS public.layanan_surat_simas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jenis_surat text NOT NULL CHECK (jenis_surat IN ('SURAT_KETERANGAN', 'REKOMENDASI')),
  masjid_id uuid,
  id_masjid_simas text,
  nama_masjid text NOT NULL,
  jenis_lembaga text NOT NULL DEFAULT 'MASJID',
  tipologi text,
  kecamatan text,
  alamat text,
  file_simas_url text,
  file_simas_name text,
  nomor_surat_keluar text,
  tanggal_surat_keluar date,
  pejabat_nama text,
  pejabat_nip text,
  pejabat_jabatan text,
  peruntukan_rekomendasi text,
  file_final_url text,
  file_final_name text,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Menunggu TTD', 'Selesai', 'Dibatalkan')),
  catatan text,
  pj_nama text,
  pj_nip text,
  kasi_nama text,
  kasi_nip text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_layanan_surat_simas_jenis
  ON public.layanan_surat_simas (jenis_surat);

CREATE INDEX IF NOT EXISTS idx_layanan_surat_simas_status
  ON public.layanan_surat_simas (status);

CREATE INDEX IF NOT EXISTS idx_layanan_surat_simas_tanggal
  ON public.layanan_surat_simas (tanggal_surat_keluar DESC NULLS LAST, created_at DESC);

ALTER TABLE public.layanan_surat_simas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "layanan_surat_simas_admin_bimas_all" ON public.layanan_surat_simas;
CREATE POLICY "layanan_surat_simas_admin_bimas_all"
  ON public.layanan_surat_simas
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
