import { describe, expect, it } from 'vitest';
import { assertValidRupiah, formatRupiah, parseRupiahDigits } from '../../src/domain/money';

describe('money domain', () => {
  it('formats rupiah with dot thousand separators', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(15000)).toBe('Rp 15.000');
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
  });

  it('formats signed rupiah with explicit + and - prefix', () => {
    expect(formatRupiah(50000, { signed: true })).toBe('+Rp 50.000');
    expect(formatRupiah(-50000, { signed: true })).toBe('-Rp 50.000');
    expect(formatRupiah(0, { signed: true })).toBe('Rp 0');
  });

  it('validates integer rupiah amounts and rejects floats, NaN, zero, or negatives by default', () => {
    expect(assertValidRupiah(25000)).toBe(25000);
    expect(() => assertValidRupiah(1000.5)).toThrow();
    expect(() => assertValidRupiah(Number.NaN)).toThrow();
    expect(() => assertValidRupiah(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => assertValidRupiah(Number.MAX_SAFE_INTEGER + 1)).toThrow();
    expect(() => assertValidRupiah(0)).toThrow();
    expect(() => assertValidRupiah(-5000)).toThrow();
  });

  it('allows zero or negative only when explicitly permitted', () => {
    expect(assertValidRupiah(0, { allowZero: true })).toBe(0);
    expect(assertValidRupiah(-10000, { allowNegative: true })).toBe(-10000);
    expect(() => assertValidRupiah(-1000.25, { allowNegative: true })).toThrow();
  });

  it('parses rupiah digit strings safely into integers', () => {
    expect(parseRupiahDigits('Rp 125.000')).toBe(125000);
    expect(parseRupiahDigits('')).toBe(0);
    expect(parseRupiahDigits('abc')).toBe(0);
  });
});
