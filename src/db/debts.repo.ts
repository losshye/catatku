import { type DebtInput, validateDebtInput } from '../domain/debt';
import { assertValidRupiah } from '../domain/money';
import type { DebtRecord } from '../domain/types';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, mutateActiveVaultData } from './vault';

export async function createDebt(
  input: DebtInput,
  database: CatatkuDB = db,
): Promise<DebtRecord> {
  const valid = validateDebtInput(input);
  const debt: DebtRecord = {
    id: `debt-${crypto.randomUUID()}`,
    personName: valid.personName,
    direction: valid.direction,
    totalAmount: valid.totalAmount,
    paidAmount: 0,
    dueDate: valid.dueDate,
    note: valid.note,
    createdAt: Date.now(),
  };

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      data.debts.push(debt);
      return debt;
    });
  }

  await database.debts.add(debt);
  return debt;
}

export async function recordDebtPayment(
  debtId: string,
  amount: number,
  database: CatatkuDB = db,
): Promise<DebtRecord> {
  const validAmount = assertValidRupiah(amount, { allowZero: false });

  if (getActiveVaultKey(database)) {
    return mutateActiveVaultData(database, (data) => {
      const idx = data.debts.findIndex((d) => d.id === debtId);
      if (idx === -1) throw new Error('Catatan hutang/piutang tidak ditemukan.');
      const existing = data.debts[idx];
      const updated: DebtRecord = {
        ...existing,
        paidAmount: Math.min(existing.totalAmount, existing.paidAmount + validAmount),
      };
      data.debts[idx] = updated;
      return updated;
    });
  }

  const existing = await database.debts.get(debtId);
  if (!existing) {
    throw new Error('Catatan hutang/piutang tidak ditemukan.');
  }

  const updated: DebtRecord = {
    ...existing,
    paidAmount: Math.min(existing.totalAmount, existing.paidAmount + validAmount),
  };
  await database.debts.put(updated);
  return updated;
}

export async function deleteDebt(debtId: string, database: CatatkuDB = db): Promise<void> {
  if (getActiveVaultKey(database)) {
    await mutateActiveVaultData(database, (data) => {
      data.debts = data.debts.filter((d) => d.id !== debtId);
    });
    return;
  }
  await database.debts.delete(debtId);
}
