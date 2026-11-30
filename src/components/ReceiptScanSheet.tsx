import { useEffect, useState } from 'react';
import { formatDayLabel } from '../domain/date';
import { formatRupiah } from '../domain/money';
import { type ParsedReceipt, parseReceiptText } from '../domain/receipt';
import { BottomSheet } from './BottomSheet';

interface ReceiptScanSheetProps {
  open: boolean;
  onClose: () => void;
  onApply: (parsed: ParsedReceipt) => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function ReceiptScanSheet({ open, onClose, onApply }: ReceiptScanSheetProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const parsed = parseReceiptText(rawText);
  const hasAnyParsed = Boolean(parsed.amount || parsed.date || parsed.merchant);

  function handleSelectImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setImageError(null);
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Ukuran foto struk maksimal 5 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleApply() {
    onApply(parsed);
    setRawText('');
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    onClose();
  }

  return (
    <BottomSheet open={open} title="Scan Struk (Offline)" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="pressable card-surface flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-semibold text-[var(--text)]">
            <span>{previewUrl ? 'Ganti foto struk' : 'Ambil / pilih foto struk'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleSelectImage}
              className="hidden"
            />
          </label>
          {imageError && (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {imageError}
            </p>
          )}
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Pratinjau foto struk"
              className="max-h-44 w-full rounded-xl border border-[var(--border)] object-contain bg-[var(--surface-muted)]"
            />
          )}
          <p className="text-xs text-[var(--text-muted)]">
            Foto hanya tampil lokal di perangkat. Tempel teks struk (mis. dari Live Text iOS /
            Google Lens) di bawah untuk mengisi nominal dan tanggal otomatis.
          </p>
        </div>

        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={'Tempel teks struk di sini...\nContoh:\nINDOMARET\n14/04/2026\nTOTAL Rp 45.500'}
          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3 text-xs leading-relaxed"
        />

        {hasAnyParsed && (
          <div className="rounded-xl bg-[var(--accent-soft)] p-3 text-xs space-y-1">
            <p className="font-semibold text-[var(--accent)]">Hasil deteksi struk:</p>
            <p className="tabular-nums text-[var(--text)]">
              Nominal: <strong>{parsed.amount ? formatRupiah(parsed.amount) : '—'}</strong>
            </p>
            <p className="text-[var(--text)]">
              Tanggal: <strong>{parsed.date ? formatDayLabel(parsed.date) : '—'}</strong>
            </p>
            <p className="text-[var(--text)]">
              Catatan: <strong>{parsed.merchant || '—'}</strong>
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={!hasAnyParsed}
          onClick={handleApply}
          className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] disabled:opacity-40"
        >
          Gunakan ke transaksi
        </button>
      </div>
    </BottomSheet>
  );
}
