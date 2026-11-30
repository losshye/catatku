import type { Category } from './types';

export interface FilterCategoryOptions {
  includeHidden?: boolean;
}

export function filterCategoriesForTransaction(
  categories: Category[],
  txType: 'expense' | 'income',
  opts: FilterCategoryOptions = {},
): Category[] {
  const { includeHidden = false } = opts;
  return categories.filter((c) => {
    if (!includeHidden && c.isHidden) return false;
    return c.type === txType || c.type === 'both';
  });
}

export function filterExpenseCategories(
  categories: Category[],
  opts: FilterCategoryOptions = {},
): Category[] {
  return filterCategoriesForTransaction(categories, 'expense', opts);
}
