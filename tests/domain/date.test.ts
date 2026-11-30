import { describe, expect, it } from 'vitest';
import { getPreviousMonthKey, toLocalDateString, toMonthKey } from '../../src/domain/date';

describe('date domain', () => {
  it('formats local date without UTC midnight shift', () => {
    const earlyMorningLocal = new Date(2026, 10, 30, 1, 15, 0);
    expect(toLocalDateString(earlyMorningLocal)).toBe('2026-11-30');
  });

  it('extracts YYYY-MM month key from YYYY-MM-DD', () => {
    expect(toMonthKey('2026-11-30')).toBe('2026-11');
  });

  it('computes previous month key across year boundary', () => {
    expect(getPreviousMonthKey('2026-11')).toBe('2026-10');
    expect(getPreviousMonthKey('2026-01')).toBe('2025-12');
  });
});
