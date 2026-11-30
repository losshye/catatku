export interface RupiahValidationOptions {
  allowZero?: boolean;
  allowNegative?: boolean;
}

export function assertValidRupiah(
  amount: number,
  opts: RupiahValidationOptions = {},
): number {
  const { allowZero = false, allowNegative = false } = opts;

  if (typeof amount !== 'number' || !Number.isSafeInteger(amount)) {
    throw new Error('Nominal harus berupa bilangan bulat rupiah yang valid.');
  }

  if (!allowNegative && amount < 0) {
    throw new Error('Nominal tidak boleh negatif.');
  }

  if (!allowZero && amount === 0) {
    throw new Error('Nominal harus lebih dari 0.');
  }

  return amount;
}

export interface FormatRupiahOptions {
  signed?: boolean;
}

export function formatRupiah(
  amount: number,
  opts: FormatRupiahOptions = {},
): string {
  const { signed = false } = opts;
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const abs = Math.abs(safe);
  const digits = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (safe < 0) {
    return `-Rp ${digits}`;
  }
  if (signed && safe > 0) {
    return `+Rp ${digits}`;
  }
  return `Rp ${digits}`;
}

export function parseRupiahDigits(raw: string): number {
  const cleaned = raw.replace(/[^\d]/g, '');
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}
