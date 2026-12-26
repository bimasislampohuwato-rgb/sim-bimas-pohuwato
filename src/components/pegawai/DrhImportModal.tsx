'use client';

import { useState } from 'react';
import { FileUp, CheckCircle2, X, Sparkles, AlertCircle } from 'lucide-react';
import { parseDrhText, type ParsedDrhData } from '@/lib/pegawai/drh-parser';

interface DrhImportModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (data: ParsedDrhData) => void;
}

async function extractTextFromPdfFile(file: File): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageTexts: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(strings.join(' '));
  }

  return pageTexts.join('\n');
}

export default function DrhImportModal({ open, onClose, onApply }: DrhImportModalProps) {
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedDrhData | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Harap pilih file PDF DRH yang diunduh dari SIMPEG 5.');
      return;
    }

    setError('');
    setParsed(null);
    setFileName(file.name);
    setParsing(true);

    try {
      const text = await extractTextFromPdfFile(file);
      if (!text || text.trim().length < 20) {
        throw new Error(
          'Teks PDF tidak terbaca. Pastikan file adalah PDF asli dari tombol Cetak DRH di SIMPEG 5 (bukan hasil scan gambar).'
        );
      }
      const result = parseDrhText(text);
      setParsed(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file PDF DRH.');
    } finally {
      setParsing(false);
    }
  };

  const handleApply = () => {
    if (!parsed) return;
    onApply(parsed);
    setParsed(null);
    setFileName('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Impor Otomatis dari DRH PDF (SIMPEG 5)
              </h3>
              <p className="text-xs text-slate-500">
                Cukup unggah file PDF DRH dari SIMPEG 5 untuk mengisi biodata & riwayat otomatis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 transition p-6 text-center">
            <FileUp className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-emerald-900">
              {fileName ? `File dipilih: ${fileName}` : 'Pilih File PDF DRH SIMPEG 5'}
            </p>
            <p className="text-xs text-emerald-700/80 mt-1">
              Proses pembacaan dilakukan lokal di browser Anda (aman & tanpa menyimpan password SIMPEG).
            </p>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {parsing && (
            <div className="text-center text-xs font-semibold text-emerald-700 py-3">
              Membaca struktur DRH PDF...
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {parsed && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Berhasil Membaca Data DRH
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">NIP Baru</span>
                  <p className="font-mono font-bold text-slate-900">{parsed.nip || '-'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Nama Lengkap</span>
                  <p className="font-bold text-slate-900">{parsed.namaLengkap || '-'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Tempat, Tgl Lahir</span>
                  <p className="font-semibold text-slate-900">
                    {parsed.tempatLahir || '-'}, {parsed.tanggalLahir || '-'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">No. HP / WhatsApp</span>
                  <p className="font-mono font-semibold text-slate-900">{parsed.noHp || '-'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Unit Kerja</span>
                  <p className="font-semibold text-slate-900">{parsed.unitKerja || '-'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Status Kawin</span>
                  <p className="font-semibold text-slate-900">{parsed.statusPerkawinan}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <p className="text-lg font-extrabold text-emerald-700">
                    {parsed.riwayatJabatan.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Riwayat Jabatan</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <p className="text-lg font-extrabold text-sky-700">
                    {parsed.riwayatPendidikan.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Riwayat Pendidikan</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <p className="text-lg font-extrabold text-amber-700">
                    {parsed.dataKeluarga.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Data Keluarga</p>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                Setelah diterapkan, seluruh data akan mengisi formulir agar Anda dapat meninjau ulang sebelum menekan tombol <strong>Simpan</strong>.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={handleApply}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Terapkan ke Formulir
          </button>
        </div>
      </div>
    </div>
  );
}
