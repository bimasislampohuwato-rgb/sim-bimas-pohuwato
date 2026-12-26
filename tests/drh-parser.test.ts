import { describe, it, expect } from 'vitest';
import { parseDrhText } from '@/lib/pegawai/drh-parser';

const SAMPLE_DRH_OCR = `
ASRAM HUSUNA S.Th.I
199108212023211018
Penyuluh Agama Islam Ahli Pertama pada KUA Kec. Buntulia Kabupaten Pohuwato Provinsi Gorontalo
Kantor Urusan Agama Buntulia
DATA UTAMA
NIP Baru : 199108212023211018 NIP Lama : 230083142
Nama Lengkap : ASRAM HUSUNA S.Th.I Tempat, Tanggal Lahir : POHUWATO, 21/08/1991
Jenis Kelamin : Laki-laki Agama : Islam
Email Pribadi : asramhusunasthi@gmail.com Telepon : 08114326021
Email Dinas : 199108212023211018@kemenag.go.id No HP : 08114326021
PENDIDIKAN FORMAL
No Tingkat Nama Sekolah/PT Fakultas Jurusan Tahun Lulus Penandatangan
1 S-1/Sarjana IAIN Sultan Amai Gorontalo - S-1 TAFSIR HADITS 2014 -
PENDIDIKAN KURSUS/LATIHAN
tidak ada data
RIWAYAT KEPANGKATAN GOLONGAN RUANG PENGGAJIAN
No Jenis SK Pangkat Gol/Rua No SK Tgl SK TMT SK Gaji Pokok
1 SK PPPK - IX 4657.1/Kw.30/KP.00.3/07/2023 31/07/2023 01/08/2023 Rp. 3.203.600
PENGALAMAN JABATAN / PEKERJAAN
No Jabatan TMT Gol/Rua Tunjangan Nomor SK
1 Penyuluh Agama Islam Ahli Pertama pada KUA Kec. Buntulia Kabupaten Pohuwato Provinsi Gorontalo 01/08/20
23 IX Rp. 270.000 4657.1/Kw.30/KP.00.3/07
/2023
ASESMEN KOMPETENSI YANG PERNAH DIIKUTI
tidak ada data
ISTRI/SUAMI
No Nama Tempat Lahir Tanggal Lahir Tanggal Nikah Pekerjaan Keterangan
1 Mutiah Husain, S.Kep Marisa 23/08/1993 10/10/2014 IRT -
ANAK
No Nama Jenis Kelamin Tempat Lahir Tanggal Lahir Status Pekerjaan Keterangan
1 Abdullah Husuna - Kabupaten Pohuwato 31/01/2022 Anak Kandung - -
BAPAK DAN IBU KANDUNG
tidak ada data
`;

describe('parseDrhText (SIMPEG 5 DRH PDF)', () => {
  it('mengekstrak data utama pegawai dengan akurat', () => {
    const parsed = parseDrhText(SAMPLE_DRH_OCR);
    expect(parsed.nip).toBe('199108212023211018');
    expect(parsed.namaTanpaGelar).toBe('ASRAM HUSUNA');
    expect(parsed.gelarBelakang).toBe('S.Th.I');
    expect(parsed.tempatLahir).toBe('POHUWATO');
    expect(parsed.tanggalLahir).toBe('1991-08-21');
    expect(parsed.jenisKelamin).toBe('L');
    expect(parsed.agama).toBe('Islam');
    expect(parsed.noHp).toBe('08114326021');
    expect(parsed.unitKerja).toBe('Kantor Urusan Agama Buntulia');
    expect(parsed.statusPerkawinan).toBe('Menikah');
  });

  it('mengekstrak riwayat pendidikan, jabatan, dan keluarga dengan akurat', () => {
    const parsed = parseDrhText(SAMPLE_DRH_OCR);
    expect(parsed.riwayatPendidikan.length).toBe(1);
    expect(parsed.riwayatPendidikan[0].jenjang).toBe('S1');
    expect(parsed.riwayatPendidikan[0].tahunLulus).toBe('2014');

    expect(parsed.riwayatJabatan.length).toBe(1);
    expect(parsed.riwayatJabatan[0].pangkatGolongan).toBe('IX');
    expect(parsed.riwayatJabatan[0].tmt).toBe('2023-08-01');
    expect(parsed.riwayatJabatan[0].tanggalSk).toBe('2023-07-31');

    expect(parsed.dataKeluarga.length).toBe(2);
    expect(parsed.dataKeluarga[0].hubungan).toBe('Suami/Istri');
    expect(parsed.dataKeluarga[0].nama).toBe('Mutiah Husain, S.Kep');
    expect(parsed.dataKeluarga[1].hubungan).toBe('Anak Kandung');
    expect(parsed.dataKeluarga[1].nama).toBe('Abdullah Husuna');
  });
});
