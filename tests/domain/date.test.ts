import { describe, expect, it } from 'vitest';
import {
  formatCycleLabel,
  getCycleMonthKey,
  getPreviousMonthKey,
  toLocalDateString,
  toMonthKey,
} from '../../src/domain/date';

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

  it('computes custom payday cycle month keys and labels accurately', () => {
    expect(getCycleMonthKey('2026-11-24', 25)).toBe('2026-10');
    expect(getCycleMonthKey('2026-11-25', 25)).toBe('2026-11');
    expect(getCycleMonthKey('2026-12-10', 25)).toBe('2026-11');
    expect(getCycleMonthKey('2026-01-05', 25)).toBe('2025-12');
    expect(getCycleMonthKey('2026-11-15', 1)).toBe('2026-11');

    expect(formatCycleLabel('2026-11', 1)).toBe('November 2026');
    expect(formatCycleLabel('2026-11', 25)).toBe('25 Nov – 24 Des 2026');
    expect(formatCycleLabel('2026-12', 25)).toBe('25 Des 2026 – 24 Jan 2027');
  });
});
