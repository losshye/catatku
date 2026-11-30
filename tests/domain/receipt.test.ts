import { describe, expect, it } from 'vitest';
import { parseReceiptText } from '../../src/domain/receipt';

describe('F13 — parseReceiptText', () => {
  it('extracts TOTAL amount, DD/MM/YYYY date, and merchant while ignoring TUNAI and KEMBALI', () => {
    const sample = `
      INDOMARET SUDIRMAN
      14/04/2026 13:20
      AIR MINERAL 600ML    5.500
      ROTI COKLAT         15.000
      KOPI BOTOL          25.000
      TOTAL : Rp 45.500
      TUNAI              50.000
      KEMBALI             4.500
    `;

    expect(parseReceiptText(sample)).toEqual({
      amount: 45500,
      date: '2026-04-14',
      merchant: 'INDOMARET SUDIRMAN',
    });
  });

  it('extracts GRAND TOTAL with comma separator and Indonesian month date', () => {
    const sample = `
      Kopi Kenangan
      Tanggal: 5 Mei 2026
      Subtotal 115,000
      PB1 10% 10,000
      GRAND TOTAL Rp125,000
    `;

    expect(parseReceiptText(sample)).toEqual({
      amount: 125000,
      date: '2026-05-05',
      merchant: 'Kopi Kenangan',
    });
  });

  it('handles ISO dates and returns nulls safely on empty text', () => {
    expect(parseReceiptText('Warung Sederhana\n2026-04-02\nRp 32.000')).toEqual({
      amount: 32000,
      date: '2026-04-02',
      merchant: 'Warung Sederhana',
    });

    expect(parseReceiptText('   ')).toEqual({
      amount: null,
      date: null,
      merchant: '',
    });
  });
});
