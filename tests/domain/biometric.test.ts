import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isBiometricSupported,
  registerLocalBiometricCredential,
  verifyLocalBiometricCredential,
} from '../../src/domain/biometric';

const originalPublicKeyCredential = globalThis.PublicKeyCredential;
const originalCredentials = navigator.credentials;

afterEach(() => {
  Object.defineProperty(globalThis, 'PublicKeyCredential', {
    configurable: true,
    value: originalPublicKeyCredential,
  });
  Object.defineProperty(navigator, 'credentials', {
    configurable: true,
    value: originalCredentials,
  });
});

describe('F11 — WebAuthn local biometric unlock', () => {
  it('returns false when PublicKeyCredential platform authenticator is unavailable', async () => {
    Object.defineProperty(globalThis, 'PublicKeyCredential', {
      configurable: true,
      value: undefined,
    });
    expect(await isBiometricSupported()).toBe(false);
  });

  it('registers a platform credential and verifies it while handling NotAllowedError gracefully', async () => {
    const rawId = new Uint8Array([1, 2, 3, 4]).buffer;

    Object.defineProperty(globalThis, 'PublicKeyCredential', {
      configurable: true,
      value: {
        isUserVerifyingPlatformAuthenticatorAvailable: vi.fn().mockResolvedValue(true),
      },
    });

    const createMock = vi.fn().mockResolvedValue({ rawId });
    const getMock = vi
      .fn()
      .mockResolvedValueOnce({ rawId })
      .mockRejectedValueOnce(Object.assign(new Error('Cancelled'), { name: 'NotAllowedError' }));

    Object.defineProperty(navigator, 'credentials', {
      configurable: true,
      value: { create: createMock, get: getMock },
    });

    expect(await isBiometricSupported()).toBe(true);
    const credentialId = await registerLocalBiometricCredential();
    expect(credentialId).toBe('AQIDBA');

    expect(await verifyLocalBiometricCredential(credentialId)).toEqual({
      ok: true,
      cancelled: false,
    });
    expect(await verifyLocalBiometricCredential(credentialId)).toEqual({
      ok: false,
      cancelled: true,
    });
  });
});
