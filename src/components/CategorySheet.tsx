import { useState, type FormEvent } from 'react';
import {
  createCategory,
  renameCategory,
  setCategoryHidden,
} from '../db/categories.repo';
import type { Category } from '../domain/types';
import { CategoryIcon } from './CategoryIcon';

interface CategorySheetProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
}

const ICON_OPTIONS = ['🍽️', '☕', '🚌', '🛍️', '🧾', '🎬', '🩺', '📚', '💼', '🎁', '🏠', '🏷️'];

export function CategorySheet({ open, categories, onClose }: CategorySheetProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function resetForm() {
    setEditingId(null);
    setName('');
    setIcon('🏷️');
    setType('expense');
    setError(null);
  }

  function startRename(cat: Category) {
    setEditingId(cat.id);
    setName(cat.name);
    setIcon(cat.icon);
    setType(cat.type === 'income' ? 'income' : 'expense');
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingId) {
        await renameCategory(editingId, name);
      } else {
        await createCategory({ name, icon, type });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    }
  }

  async function toggleHidden(cat: Category) {
    setError(null);
    try {
      await setCategoryHidden(cat.id, !cat.isHidden);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status kategori.');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kelola Kategori"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          resetForm();
          onClose();
        }
      }}
      className="backdrop-enter fixed inset-0 z-30 flex items-end justify-center bg-black/40"
    >
      <div className="sheet-enter w-full max-w-md rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] p-4 pb-6 max-h-[85dvh] overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Kelola Kategori</h2>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="min-h-[44px] min-w-[44px] rounded-lg px-3 text-sm text-[var(--text-muted)]"
          >
            Tutup
          </button>
        </div>

        <ul className="mb-5 space-y-2">
          {categories.map((cat) => (
            <li
              key={cat.id}
              className={`flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 ${
                cat.isHidden ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--text)]">
                  <CategoryIcon icon={cat.icon} />
                </span>
                <div>
                  <p className="text-sm font-medium">{cat.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {cat.type === 'income'
                      ? 'Pemasukan'
                      : cat.type === 'both'
                        ? 'Pemasukan & Pengeluaran'
                        : 'Pengeluaran'}
                    {cat.isHidden ? ' · Disembunyikan' : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startRename(cat)}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium"
                >
                  Ganti nama
                </button>
                <button
                  type="button"
                  onClick={() => void toggleHidden(cat)}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--text-muted)]"
                >
                  {cat.isHidden ? 'Tampilkan' : 'Sembunyikan'}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--border)] pt-4">
          <h3 className="text-sm font-semibold">
            {editingId ? 'Ganti Nama Kategori' : 'Tambah Kategori Baru'}
          </h3>

          <div>
            <label htmlFor="category-name" className="mb-1 block text-xs text-[var(--text-muted)]">
              Nama kategori
            </label>
            <input
              id="category-name"
              type="text"
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Kopi, Parkir, Bonus"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
          </div>

          {!editingId && (
            <>
              <div>
                <label htmlFor="category-type" className="mb-1 block text-xs text-[var(--text-muted)]">
                  Jenis
                </label>
                <select
                  id="category-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as 'expense' | 'income')}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>

              <div>
                <p className="mb-1 text-xs text-[var(--text-muted)]">Ikon</p>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIcon(opt)}
                      aria-label={`Pilih ikon ${opt}`}
                      className={`pressable flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border ${
                        icon === opt
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]'
                      }`}
                    >
                      <CategoryIcon icon={opt} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] flex-1 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
            >
              {editingId ? 'Simpan Nama' : 'Tambah Kategori'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[44px] rounded-xl border border-[var(--border)] px-4 text-sm"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
