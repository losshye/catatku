import type { Category } from '../domain/types';
import { type CatatkuDB, db } from './database';

export interface CreateCategoryInput {
  name: string;
  icon: string;
  type: 'expense' | 'income';
}

export async function listCategories(database: CatatkuDB = db): Promise<Category[]> {
  return database.categories.orderBy('createdAt').toArray();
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
