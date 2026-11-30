import { describe, expect, it } from 'vitest';
import { assertValidPin, hashPin, verifyPin } from '../../src/domain/pin';

describe('F11 — PIN validation & PBKDF2-SHA256 hashing', () => {
  it('accepts exactly 6 numeric digits and rejects anything else', () => {
    expect(assertValidPin('012345')).toBe('012345');
    expect(() => assertValidPin('12345')).toThrow();
    expect(() => assertValidPin('1234567')).toThrow();
    expect(() => assertValidPin('12a456')).toThrow();
    expect(() => assertValidPin('')).toThrow();
  });

  it('hashes PIN with unique 16-byte salt and never contains plaintext PIN', async () => {
    const rec1 = await hashPin('654321');
    const rec2 = await hashPin('654321');

    expect(rec1.algorithm).toBe('PBKDF2-SHA256');
    expect(rec1.iterations).toBe(600_000);
    expect(rec1.saltHex).toHaveLength(32); // 16 bytes
    expect(rec1.hashHex).toHaveLength(64); // 32 bytes SHA-256
    expect(rec1.saltHex).not.toBe(rec2.saltHex);
    expect(rec1.hashHex).not.toBe(rec2.hashHex);
    expect(JSON.stringify(rec1)).not.toContain('654321');
  });

  it('verifies correct PIN and rejects wrong or malformed PIN', async () => {
    const record = await hashPin('192837');

    expect(await verifyPin('192837', record)).toBe(true);
    expect(await verifyPin('192838', record)).toBe(false);
    expect(await verifyPin('123', record)).toBe(false);
  });
});
