export interface ParsedDrhData {
  nip: string;
  nipLama: string;
  namaLengkap: string;
  gelarDepan: string;
  gelarBelakang: string;
  namaTanpaGelar: string;
  tempatLahir: string;
  tanggalLahir: string; // YYYY-MM-DD
  jenisKelamin: 'L' | 'P';
  agama: string;
  emailPribadi: string;
  emailDinas: string;
  noHp: string;
  unitKerja: string;
  jabatanUtama: string;
  pangkatGolongan: string;
  statusPerkawinan: string;
  riwayatPendidikan: Array<{
    jenjang: string;
    namaSekolah: string;
    tahunLulus: string;
  }>;
  riwayatJabatan: Array<{
    pangkatGolongan: string;
    jabatan: string;
    unitKerja: string;
    nomorSk: string;
    tanggalSk: string;
    tmt: string;
    angkaKredit: string;
  }>;
  dataKeluarga: Array<{
    hubungan: string;
    nama: string;
    tempatTanggalLahir: string;
    pekerjaan: string;
  }>;
}

const SECTION_MARKERS = [
  'DATA UTAMA',
  'PENDIDIKAN FORMAL',
  'PENDIDIKAN KURSUS/LATIHAN',
  'RIWAYAT KEPANGKATAN GOLONGAN RUANG PENGGAJIAN',
  'PENGALAMAN JABATAN / PEKERJAAN',
  'ASESMEN KOMPETENSI YANG PERNAH DIIKUTI',
  'TANDA JASA / PENGHARGAAN',
  'PENGALAMAN KUNJUNGAN KE LUAR NEGERI',
  'PENGALAMAN MENGAJAR',
  'PESERTA KONFERENSI/SEMINAR/LOKAKARYA/SIMPOSIUM',
  'KEGIATAN PROFESIONAL/PENGABDIAN KEPADA MASYARAKAT',
  'PENGALAMAN MEMBIMBING MAHASISWA',
  'TUGAS DAERAH KHUSUS',
  'PENGALAMAN PENELITIAN',
  'PENGALAMAN KARYA TULIS ILMIAH',
  'ISTRI/SUAMI',
  'ANAK',
  'BAPAK DAN IBU KANDUNG',
  'BAPAK DAN IBU MERTUA',
  'SAUDARA KANDUNG',
  'ORGANISASI SEMASA',
  'ORGANISASI SETELAH',
  'INDISIPLINER',
];

function convertDmyToIso(dmy: string): string {
  const match = dmy.replace(/\s+/g, '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return '';
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

function splitNamaDanGelar(fullName: string): {
  gelarDepan: string;
  namaTanpaGelar: string;
  gelarBelakang: string;
} {
  let remaining = fullName.trim();
  let gelarDepan = '';
  let gelarBelakang = '';

  const depanMatch = remaining.match(/^((?:(?:Prof|Dr|Drs|Dra|Ir|H|Hj|KH)\.\s*)+)/i);
  if (depanMatch) {
    gelarDepan = depanMatch[1].trim();
    remaining = remaining.slice(depanMatch[0].length).trim();
  }

  // Cek koma dulu (mis. "Nama, S.Th.I., M.H")
  const commaIdx = remaining.indexOf(',');
  if (commaIdx > 0) {
    gelarBelakang = remaining.slice(commaIdx + 1).trim();
    remaining = remaining.slice(0, commaIdx).trim();
  } else {
    // Cek format SIMPEG tanpa koma (mis. "ASRAM HUSUNA S.Th.I")
    const belakangMatch = remaining.match(/\s+([A-Z][a-zA-Z]*\.[a-zA-Z.,\s]+)$/);
    if (belakangMatch) {
      gelarBelakang = belakangMatch[1].trim();
      remaining = remaining.slice(0, remaining.length - belakangMatch[0].length).trim();
    }
  }

  return {
    gelarDepan,
    namaTanpaGelar: remaining,
    gelarBelakang,
  };
}

function extractSection(fullText: string, sectionHeader: string): string {
  const upper = fullText.toUpperCase();
  const startIdx = upper.indexOf(sectionHeader.toUpperCase());
  if (startIdx < 0) return '';

  const afterHeader = fullText.slice(startIdx + sectionHeader.length);
  const afterUpper = afterHeader.toUpperCase();

  let endIdx = afterHeader.length;
  for (const marker of SECTION_MARKERS) {
    if (marker.toUpperCase() === sectionHeader.toUpperCase()) continue;
    const found = afterUpper.indexOf(marker.toUpperCase());
    if (found > 0 && found < endIdx) {
      endIdx = found;
    }
  }

  return afterHeader.slice(0, endIdx).trim();
}

function cleanFieldValue(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function normalizeJenjang(raw: string): string {
  const up = raw.toUpperCase();
  if (up.includes('S-3') || up.includes('S3') || up.includes('DOKTOR')) return 'S3';
  if (up.includes('S-2') || up.includes('S2') || up.includes('MAGISTER')) return 'S2';
  if (up.includes('S-1') || up.includes('S1') || up.includes('SARJANA')) return 'S1';
  if (up.includes('D-IV') || up.includes('D4')) return 'D4';
  if (up.includes('D-III') || up.includes('D3')) return 'D3';
  if (up.includes('SLTA') || up.includes('SMA') || up.includes('MA')) return 'SMA/MA';
  if (up.includes('SLTP') || up.includes('SMP') || up.includes('MTS')) return 'SMP/MTs';
  if (up.includes('SD') || up.includes('MI')) return 'SD/MI';
  return raw.trim();
}

export function parseDrhText(rawText: string): ParsedDrhData {
  const text = rawText.replace(/\r/g, '');
  const dataUtama = extractSection(text, 'DATA UTAMA');
  const pendSection = extractSection(text, 'PENDIDIKAN FORMAL');
  const kepangkatanSection = extractSection(text, 'RIWAYAT KEPANGKATAN GOLONGAN RUANG PENGGAJIAN');
  const jabatanSection = extractSection(text, 'PENGALAMAN JABATAN / PEKERJAAN');
  const pasanganSection = extractSection(text, 'ISTRI/SUAMI');
  const anakSection = extractSection(text, 'ANAK');

  // Parse Data Utama
  const nipBaru =
    dataUtama.match(/NIP\s+Baru\s*:\s*([0-9]+)/i)?.[1] ||
    text.match(/\b(19|20)\d{16}\b/)?.[0] ||
    '';
  const nipLama = dataUtama.match(/NIP\s+Lama\s*:\s*([0-9]+)/i)?.[1] || '';

  const namaLengkapRaw =
    dataUtama.match(/Nama\s+Lengkap\s*:\s*(.+?)(?=\s+Tempat,\s*Tanggal\s*Lahir|$|\n)/i)?.[1] || '';
  const namaLengkap = cleanFieldValue(namaLengkapRaw);
  const { gelarDepan, namaTanpaGelar, gelarBelakang } = splitNamaDanGelar(namaLengkap);

  const ttlRaw =
    dataUtama.match(/Tempat,\s*Tanggal\s*Lahir\s*:\s*(.+?)(?=\s+Jenis\s*Kelamin|$|\n)/i)?.[1] || '';
  const ttlParts = ttlRaw.split(',');
  const tempatLahir = ttlParts.length > 1 ? cleanFieldValue(ttlParts[0]) : '';
  const tanggalLahir = convertDmyToIso(ttlRaw);

  const jkRaw = dataUtama.match(/Jenis\s+Kelamin\s*:\s*([A-Za-z-]+)/i)?.[1] || '';
  const jenisKelamin: 'L' | 'P' = jkRaw.toLowerCase().includes('perempuan') ? 'P' : 'L';

  const agama = cleanFieldValue(
    dataUtama.match(/Agama\s*:\s*([A-Za-z\s]+?)(?=\s+Email|$|\n)/i)?.[1] || 'Islam'
  );
  const emailPribadi =
    dataUtama.match(/Email\s+Pribadi\s*:\s*([^\s]+)/i)?.[1]?.trim() || '';
  const emailDinas =
    dataUtama.match(/Email\s+Dinas\s*:\s*([^\s]+)/i)?.[1]?.trim() || '';
  const noHp =
    dataUtama.match(/No\s+HP\s*:\s*([0-9+\-\s]+?)(?=\s|$|\n)/i)?.[1]?.trim() ||
    dataUtama.match(/Telepon\s*:\s*([0-9+\-\s]+?)(?=\s|$|\n)/i)?.[1]?.trim() ||
    '';

  // Unit Kerja (baris di header sebelum DATA UTAMA yang diawali "Kantor" atau "KUA")
  const headerBlock = text.slice(0, Math.max(0, text.toUpperCase().indexOf('DATA UTAMA')));
  const unitMatch = headerBlock.match(/(Kantor\s+Urusan\s+Agama[^\n]*|Kantor\s+Kementerian\s+Agama[^\n]*)/i);
  const unitKerja = unitMatch ? cleanFieldValue(unitMatch[1]) : '';

  // Parse Riwayat Kepangkatan (ambil Gol/Rua, No SK, Tgl SK, TMT SK)
  let pangkatGolongan = '';
  let latestNoSk = '';
  let latestTglSk = '';
  let latestTmtSk = '';
  if (kepangkatanSection && !/tidak ada data/i.test(kepangkatanSection)) {
    const skMatch = kepangkatanSection.match(
      /1\s+(?:SK\s+[A-Za-z]+|\S+)\s+\S+\s+([IVX]+\/?[a-e]?)\s+([0-9A-Za-z./-]+)\s+(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})/i
    );
    if (skMatch) {
      pangkatGolongan = skMatch[1].trim();
      latestNoSk = skMatch[2].trim();
      latestTglSk = convertDmyToIso(skMatch[3]);
      latestTmtSk = convertDmyToIso(skMatch[4]);
    }
  }

  // Parse Pendidikan Formal
  const riwayatPendidikan: ParsedDrhData['riwayatPendidikan'] = [];
  if (pendSection && !/tidak ada data/i.test(pendSection)) {
    const cleaned = pendSection.replace(/\s+/g, ' ');
    const pendMatches = cleaned.matchAll(
      /\b\d+\s+((?:S-[123]|D-(?:III|IV)|SLTA|SLTP|SD|Diploma|Sarjana|Magister|Doktor)[^\s]*)\s+(.+?)\s+(?:-\s+|[A-Za-z.\s]+?\s+)?(?:S-[123]|D-[IV]+|IPA|IPS|AGAMA|-)?\s*([^0-9]+?)\s+((?:19|20)\d{2})\b/gi
    );
    for (const m of pendMatches) {
      riwayatPendidikan.push({
        jenjang: normalizeJenjang(m[1]),
        namaSekolah: cleanFieldValue(m[2]),
        tahunLulus: m[4],
      });
    }
    // Fallback sederhana jika format PDF tergabung beda spasi
    if (riwayatPendidikan.length === 0) {
      const yearMatch = cleaned.match(/\b((?:19|20)\d{2})\b/);
      const levelMatch = cleaned.match(/(S-1\/Sarjana|S-2\/Magister|S-3\/Doktor|D-III|SLTA\/SMA|SLTP|SD)\s+(.+?)(?=\s+-|\s+S-[123]|\s+(?:19|20)\d{2})/i);
      if (levelMatch && yearMatch) {
        riwayatPendidikan.push({
          jenjang: normalizeJenjang(levelMatch[1]),
          namaSekolah: cleanFieldValue(levelMatch[2]),
          tahunLulus: yearMatch[1],
        });
      }
    }
  }

  // Parse Pengalaman Jabatan
  const riwayatJabatan: ParsedDrhData['riwayatJabatan'] = [];
  if (jabatanSection && !/tidak ada data/i.test(jabatanSection)) {
    const normalized = jabatanSection
      .replace(/01\/08\/20\s*\n\s*23/g, '01/08/2023')
      .replace(/(\d{2}\/\d{2}\/20)\s*\n\s*(\d{2})/g, '$1$2')
      .replace(/(\/)\s*\n\s*(\d{4})/g, '$1$2')
      .replace(/\s+/g, ' ');

    const jabMatch = normalized.match(
      /1\s+(.+?)\s+(\d{2}\/\d{2}\/\d{4})\s+([IVX]+\/?[a-e]?)\s+(?:Rp\.?\s*[0-9.,]+\s+)?([0-9A-Za-z./-]+)/i
    );
    if (jabMatch) {
      const jabatanNama = cleanFieldValue(jabMatch[1]);
      const tmt = convertDmyToIso(jabMatch[2]);
      const gol = jabMatch[3].trim();
      const noSk = jabMatch[4].trim();
      riwayatJabatan.push({
        pangkatGolongan: gol || pangkatGolongan,
        jabatan: jabatanNama,
        unitKerja,
        nomorSk: noSk || latestNoSk,
        tanggalSk: latestTglSk,
        tmt: tmt || latestTmtSk,
        angkaKredit: '0',
      });
    }
  }

  // Parse Data Keluarga (Istri/Suami + Anak)
  const dataKeluarga: ParsedDrhData['dataKeluarga'] = [];
  if (pasanganSection && !/tidak ada data/i.test(pasanganSection)) {
    const cleaned = pasanganSection.replace(/\s+/g, ' ');
    const pMatch = cleaned.match(
      /1\s+(.+)\s+([A-Za-z]+)\s+(\d{2}\/\d{2}\/\d{4})\s+(?:\d{2}\/\d{2}\/\d{4}|-)\s+([A-Za-z\s.-]+?)(?=\s+-\s*$|\s*$)/i
    );
    if (pMatch) {
      dataKeluarga.push({
        hubungan: 'Suami/Istri',
        nama: cleanFieldValue(pMatch[1]),
        tempatTanggalLahir: `${cleanFieldValue(pMatch[2])}, ${pMatch[3]}`,
        pekerjaan: cleanFieldValue(pMatch[4]).replace(/^-$/, ''),
      });
    }
  }

  if (anakSection && !/tidak ada data/i.test(anakSection)) {
    const cleaned = anakSection.replace(/\s+/g, ' ');
    const anakMatches = cleaned.matchAll(
      /\b\d+\s+([A-Za-z.'\s]+?)\s+(?:-|Laki-laki|Perempuan|L|P)\s+([A-Za-z.\s]+?)\s+(\d{2}\/\d{2}\/\d{4})\s+(Anak\s+Kandung|Anak\s+Angkat|Anak\s+Tiri)/gi
    );
    for (const a of anakMatches) {
      dataKeluarga.push({
        hubungan: a[4].toLowerCase().includes('kandung') ? 'Anak Kandung' : cleanFieldValue(a[4]),
        nama: cleanFieldValue(a[1]),
        tempatTanggalLahir: `${cleanFieldValue(a[2])}, ${a[3]}`,
        pekerjaan: '',
      });
    }
  }

  return {
    nip: nipBaru,
    nipLama,
    namaLengkap,
    gelarDepan,
    gelarBelakang,
    namaTanpaGelar,
    tempatLahir,
    tanggalLahir,
    jenisKelamin,
    agama,
    emailPribadi,
    emailDinas,
    noHp,
    unitKerja,
    jabatanUtama: riwayatJabatan[0]?.jabatan || '',
    pangkatGolongan: pangkatGolongan || riwayatJabatan[0]?.pangkatGolongan || '',
    statusPerkawinan: dataKeluarga.some((k) => k.hubungan === 'Suami/Istri')
      ? 'Menikah'
      : 'Belum Menikah',
    riwayatPendidikan,
    riwayatJabatan,
    dataKeluarga,
  };
}
