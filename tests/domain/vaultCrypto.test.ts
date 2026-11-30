import { describe, expect, it } from 'vitest';
import {
  decryptVaultData,
  deriveVaultKey,
  encryptVaultData,
} from '../../src/domain/vaultCrypto';

describe('F11 — AES-256-GCM vault encryption', () => {
  it('encrypts and decrypts structured ledger data with a PIN-derived key', async () => {
    const salt = new Uint8Array(16).fill(7);
    const key = await deriveVaultKey('192837', salt, 10_000);
    const sample = {
      wallets: [{ id: 'w-1', name: 'BCA', type: 'bank', initialBalance: 5_000_000, createdAt: 1 }],
      transactions: [{ id: 'tx-1', amount: 75_000, note: 'Makan siang' }],
    };

    const encrypted = await encryptVaultData(key, sample);
    expect(encrypted).not.toContain('BCA');
    expect(encrypted).not.toContain('Makan siang');
    expect(encrypted).not.toContain('5000000');

    const decrypted = await decryptVaultData<typeof sample>(key, encrypted);
    expect(decrypted).toEqual(sample);
  });

  it('rejects decryption with wrong PIN key or tampered ciphertext', async () => {
    const salt = new Uint8Array(16).fill(3);
    const rightKey = await deriveVaultKey('123456', salt, 10_000);
    const wrongKey = await deriveVaultKey('654321', salt, 10_000);

    const encrypted = await encryptVaultData(rightKey, { secret: 'Rp 10.000.000' });

    await expect(decryptVaultData(wrongKey, encrypted)).rejects.toThrow();

    const tampered = `${encrypted.slice(0, -4)}AAAA`;
    await expect(decryptVaultData(rightKey, tampered)).rejects.toThrow();
  });
});
