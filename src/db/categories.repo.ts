import type { Category } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export interface CreateCategoryInput {
  name: string;
  icon: string;
  type: 'expense' | 'income';
}

export async function createCategory(
  input: CreateCategoryInput,
  database: CatatkuDB = db,
): Promise<Category> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }

  const category: Category = {
    id: `cat-${crypto.randomUUID()}`,
    name,
    icon: input.icon.trim() || '🏷️',
    type: input.type,
    isDefault: false,
    isHidden: false,
    createdAt: Date.now(),
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      data.categories.push(category);
      return category;
    });
  }

  await database.categories.put(category);
  return category;
}

export async function renameCategory(
  id: string,
  newName: string,
  database: CatatkuDB = db,
): Promise<Category> {
  const name = newName.trim();
  if (!name) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.categories.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Kategori tidak ditemukan.');
      const updated: Category = { ...data.categories[idx], name };
      data.categories[idx] = updated;
      return updated;
    });
  }
  const existing = await database.categories.get(id);
  if (!existing) {
    throw new Error('Kategori tidak ditemukan.');
  }

  const updated: Category = { ...existing, name };
  await database.categories.put(updated);
  return updated;
}

export async function setCategoryHidden(
  id: string,
  isHidden: boolean,
  database: CatatkuDB = db,
): Promise<Category> {
  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.categories.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Kategori tidak ditemukan.');
      const updated: Category = { ...data.categories[idx], isHidden };
      data.categories[idx] = updated;
      return updated;
    });
  }
  const existing = await database.categories.get(id);
  if (!existing) {
    throw new Error('Kategori tidak ditemukan.');
  }

  const updated: Category = { ...existing, isHidden };
  await database.categories.put(updated);
  return updated;
}

export async function deleteCategoryIfUnused(
  id: string,
  database: CatatkuDB = db,
): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      const idx = data.categories.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Kategori tidak ditemukan.');
      const existing = data.categories[idx];
      const usedInTx = data.transactions.some((t) => t.categoryId === id);
      const usedInBudget = data.budgets.some((b) => b.categoryId === id);
      if (usedInTx || usedInBudget) {
        throw new Error('Kategori sudah dipakai sehingga tidak bisa dihapus. Sembunyikan saja.');
      }
      if (existing.isDefault) {
        throw new Error('Kategori bawaan tidak bisa dihapus. Sembunyikan saja.');
      }
      data.categories.splice(idx, 1);
    });
    return;
  }
  const existing = await database.categories.get(id);
  if (!existing) {
    throw new Error('Kategori tidak ditemukan.');
  }

  const txCount = await database.transactions.where('categoryId').equals(id).count();
  const budgetCount = await database.budgets.where('categoryId').equals(id).count();
  if (txCount > 0 || budgetCount > 0) {
    throw new Error('Kategori sudah dipakai sehingga tidak bisa dihapus. Sembunyikan saja.');
  }

  if (existing.isDefault) {
    throw new Error('Kategori bawaan tidak bisa dihapus. Sembunyikan saja.');
  }

  await database.categories.delete(id);
}
