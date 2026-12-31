-- Skema 3 Modul Baru Kebimasislaman:
-- 1. public.ormas_islam (sesuai template export SIMPENAIS 42 kolom)
-- 2. public.deteksi_dini_konflik
-- 3. public.paham_aliran_keagamaan
-- Jalankan di Supabase SQL Editor

-- ============================================================================
-- 1. ORMAS KEAGAMAAN ISLAM
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ormas_islam (
  id                              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  no_urut                         integer,
  nomor                           text UNIQUE,
  nama_lembaga                    text NOT NULL,
  bidang                          text,
  nama_ketua                      text,
  pendidikan_ketua                text,
  afiliasi                        text,
  tahun_berdiri                   integer,
  kualifikasi_pendidikan_pengurus text,
  latar_pendidikan_pengurus       text,
  jumlah_pengurus_l               integer DEFAULT 0,
  jumlah_pengurus_p               integer DEFAULT 0,
  sumber_dana                     text,
  struktur_organisasi             text,
  izin_organisasi                 text,
  no_akte_notaris                 text,
  instansi_mengeluarkan           text,
  rekening_bank                   text,
  nama_bank                       text,
  no_rekening                     text,
  provinsi                        text DEFAULT 'GORONTALO',
  kabupaten_kota                  text DEFAULT 'KAB. POHUWATO',
  kecamatan                       text,
  alamat                          text,
  situasi                         text,
  topografi                       text,
  geografi                        text,
  transportasi                    text,
  status_tanah                    text,
  nomor_sertifikat                text,
  luas_tanah                      text,
  luas_bangunan                   text,
  papan_tulis                     text,
  lemari_arsip                    text,
  meja_kursi                      text,
  unit_komputer                   text,
  alas_tikar                      text,
  papan_nama                      text,
  latar_belakang                  text,
  tujuan_berdiri                  text,
  visi                            text,
  misi                            text,
  status_keaktifan                text NOT NULL DEFAULT 'Aktif', -- 'Aktif' | 'Pasif' | 'Dalam Pembinaan' | 'Tidak Aktif'
  sk_url                          text,
  sk_name                         text,
  foto_url                        text,
  foto_name                       text,
  created_by                      uuid,
  created_at                      timestamptz NOT NULL DEFAULT now(),
  updated_at                      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ormas_islam_kecamatan ON public.ormas_islam (kecamatan);
CREATE INDEX IF NOT EXISTS idx_ormas_islam_nama ON public.ormas_islam (nama_lembaga);

-- ============================================================================
-- 2. DETEKSI DINI KONFLIK SOSIAL KEAGAMAAN ISLAM
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.deteksi_dini_konflik (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_laporan      text UNIQUE,
  tanggal_temuan    date NOT NULL DEFAULT CURRENT_DATE,
  kecamatan         text,
  desa_kelurahan    text,
  lokasi_spesifik   text,
  sumber_informasi  text,
  kategori_isu      text,
  tingkat_risiko    text NOT NULL DEFAULT 'Rendah', -- 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis'
  judul_isu         text NOT NULL,
  kronologi         text,
  pihak_terkait     text,
  tindak_lanjut     text,
  pihak_koordinasi  text,
  status            text NOT NULL DEFAULT 'Pantauan', -- 'Pantauan' | 'Mediasi/Ditangani' | 'Eskalasi' | 'Kondusif/Selesai'
  file_bukti_url    text,
  file_bukti_name   text,
  pj_nama           text,
  pj_nip            text,
  kasi_nama         text,
  kasi_nip          text,
  created_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ddk_tanggal ON public.deteksi_dini_konflik (tanggal_temuan DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ddk_risiko ON public.deteksi_dini_konflik (tingkat_risiko);
CREATE INDEX IF NOT EXISTS idx_ddk_kecamatan ON public.deteksi_dini_konflik (kecamatan);

-- ============================================================================
-- 3. DATA PAHAM / ALIRAN KEPERCAYAAN & BERAGAMA
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.paham_aliran_keagamaan (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_aliran         text NOT NULL,
  kategori            text NOT NULL DEFAULT 'Keagamaan', -- 'Keagamaan' | 'Kepercayaan terhadap Tuhan YME' | 'Sempalan/Dalam Kajian' | 'Lainnya'
  pimpinan_tokoh      text,
  tahun_muncul        integer,
  kecamatan           text,
  desa_kelurahan      text,
  alamat_titik_kumpul text,
  jumlah_pengikut     integer DEFAULT 0,
  ciri_ajaran         text,
  afiliasi_sumber     text,
  status_pemantauan   text NOT NULL DEFAULT 'Dalam Pemantauan', -- 'Resmi/Normal' | 'Dalam Pemantauan' | 'Pembinaan' | 'Dinyatakan Sesat MUI/Bakorpakem'
  catatan_pembinaan   text,
  file_dokumen_url    text,
  file_dokumen_name   text,
  pj_nama             text,
  pj_nip              text,
  kasi_nama           text,
  kasi_nip            text,
  created_by          uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_paham_aliran_kecamatan ON public.paham_aliran_keagamaan (kecamatan);
CREATE INDEX IF NOT EXISTS idx_paham_aliran_status ON public.paham_aliran_keagamaan (status_pemantauan);
