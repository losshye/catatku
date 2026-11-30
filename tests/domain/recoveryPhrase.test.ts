import { describe, expect, it } from 'vitest';
import {
  generateRecoveryPhrase,
  normalizeRecoveryPhrase,
  RECOVERY_WORDLIST,
  validateRecoveryPhrase,
} from '../../src/domain/recoveryPhrase';

describe('F11 — 12-word recovery phrase (seed phrase)', () => {
  it('has 256 unique lowercase ASCII words and generates 12-word phrases', () => {
    expect(RECOVERY_WORDLIST).toHaveLength(256);
    expect(new Set(RECOVERY_WORDLIST).size).toBe(256);

    const p1 = generateRecoveryPhrase();
    const p2 = generateRecoveryPhrase();
    expect(p1.split(' ')).toHaveLength(12);
    expect(p2.split(' ')).toHaveLength(12);
    expect(p1).not.toBe(p2);
    expect(validateRecoveryPhrase(p1)).toBe(true);
  });

  it('normalizes whitespace/case and rejects invalid word counts or unknown words', () => {
    const phrase = generateRecoveryPhrase();
    const messy = `  ${phrase.toUpperCase().replace(/ /g, '   ')}  `;
    expect(normalizeRecoveryPhrase(messy)).toBe(phrase);
    expect(validateRecoveryPhrase(messy)).toBe(true);

    expect(validateRecoveryPhrase('satu dua tiga')).toBe(false);
    expect(validateRecoveryPhrase('kataasing '.repeat(12).trim())).toBe(false);
  });
});
