import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORY_SEED } from '../../src/db/database';
import {
  filterCategoriesForTransaction,
  filterExpenseCategories,
} from '../../src/domain/category';
import type { Category } from '../../src/domain/types';

const sampleCategories: Category[] = DEFAULT_CATEGORY_SEED.map((c, idx) => ({
  ...c,
  createdAt: idx + 1,
}));

describe('category domain', () => {
  it('filters expense categories including Lainnya and excludes Gaji', () => {
    const expenseCats = filterCategoriesForTransaction(sampleCategories, 'expense');
    expect(expenseCats.map((c) => c.name)).toEqual([
      'Makan',
      'Transportasi',
      'Belanja',
      'Tagihan',
      'Hiburan',
      'Kesehatan',
      'Pendidikan',
      'Lainnya',
    ]);
  });

  it('filters income categories including Gaji and Lainnya', () => {
    const incomeCats = filterCategoriesForTransaction(sampleCategories, 'income');
    expect(incomeCats.map((c) => c.name)).toEqual(['Gaji', 'Lainnya']);
  });

  it('excludes hidden categories by default and includes them when requested', () => {
    const withHidden = sampleCategories.map((c) =>
      c.id === 'cat-hiburan' ? { ...c, isHidden: true } : c,
    );

    expect(
      filterCategoriesForTransaction(withHidden, 'expense').some((c) => c.id === 'cat-hiburan'),
    ).toBe(false);
    expect(
      filterCategoriesForTransaction(withHidden, 'expense', { includeHidden: true }).some(
        (c) => c.id === 'cat-hiburan',
      ),
    ).toBe(true);
    expect(filterExpenseCategories(withHidden).some((c) => c.id === 'cat-hiburan')).toBe(false);
  });
});
