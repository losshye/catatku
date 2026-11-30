export interface ParsedReceipt {
  amount: number | null;
  date: string | null;
  merchant: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agt: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

const TOTAL_LINE_REGEX = /\b(grand\s*total|total\s*bayar|total\s*belanja|total|jumlah|tagihan)\b/i;
const IGNORE_AMOUNT_LINE_REGEX = /\b(tunai|cash|kembali|kembalian|change|subtotal|sub\s*total|ppn|pb1|pajak|tax|diskon|discount)\b/i;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractDate(text: string): string | null {
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) {
    const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (isValidCalendarDate(y, m, d)) return formatDate(y, m, d);
  }

  const dmy = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/.exec(text);
  if (dmy) {
    const [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    if (isValidCalendarDate(y, m, d)) return formatDate(y, m, d);
  }

  const named = /\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})\b/.exec(text);
  if (named) {
    const d = Number(named[1]);
    const m = MONTH_MAP[named[2].toLowerCase()];
    const y = Number(named[3]);
    if (m && isValidCalendarDate(y, m, d)) return formatDate(y, m, d);
  }

  return null;
}

function extractAmountsFromLine(line: string): number[] {
  const matches = line.match(/(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]00)?|(?:rp\.?\s*)\d{3,}/gi);
  if (!matches) return [];

  const values: number[] = [];
  for (const raw of matches) {
    const cleaned = raw
      .replace(/rp\.?\s*/gi, '')
      .replace(/[.,]00$/, '')
      .replace(/[^\d]/g, '');
    if (!cleaned) continue;
    const value = Number.parseInt(cleaned, 10);
    if (Number.isSafeInteger(value) && value >= 100 && value <= 999_999_999_999) {
      values.push(value);
    }
  }
  return values;
}

function extractTotalAmount(lines: string[]): number | null {
  let totalCandidate: number | null = null;
  let fallbackCandidate: number | null = null;

  for (const line of lines) {
    const amounts = extractAmountsFromLine(line);
    if (amounts.length === 0) continue;
    const lineMax = Math.max(...amounts);

    if (TOTAL_LINE_REGEX.test(line) && !/\bsub\s*total\b/i.test(line)) {
      totalCandidate = lineMax;
    } else if (!IGNORE_AMOUNT_LINE_REGEX.test(line)) {
      fallbackCandidate = fallbackCandidate === null ? lineMax : Math.max(fallbackCandidate, lineMax);
    }
  }

  return totalCandidate ?? fallbackCandidate;
}

function extractMerchant(lines: string[]): string {
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 2) continue;
    if (/^[\d\s/.,:-]+$/.test(trimmed)) continue;
    if (/^(tanggal|date|nota|struk|receipt|kasir|no\.?)/i.test(trimmed)) continue;
    return trimmed.slice(0, 60);
  }
  return '';
}

export function parseReceiptText(rawText: string): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { amount: null, date: null, merchant: '' };
  }

  return {
    amount: extractTotalAmount(lines),
    date: extractDate(rawText),
    merchant: extractMerchant(lines),
  };
}
