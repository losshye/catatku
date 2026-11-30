function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export async function isBiometricSupported(): Promise<boolean> {
  if (
    typeof globalThis.PublicKeyCredential === 'undefined' ||
    typeof navigator === 'undefined' ||
    !navigator.credentials
  ) {
    return false;
  }

  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    return false;
  }
  return false;
}

export async function registerLocalBiometricCredential(): Promise<string> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error('Autentikator biometrik perangkat tidak tersedia di browser ini');
  }

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'Catatku' },
      user: {
        id: randomBytes(16),
        name: 'pengguna-lokal@catatku.local',
        displayName: 'Pengguna Catatku',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;

  if (!credential?.rawId) {
    throw new Error('Pendaftaran biometrik dibatalkan');
  }

  return bufferToBase64Url(credential.rawId);
}

export interface BiometricVerifyResult {
  ok: boolean;
  cancelled: boolean;
}

export async function verifyLocalBiometricCredential(
  credentialId: string,
): Promise<BiometricVerifyResult> {
  if (!(await isBiometricSupported())) {
    return { ok: false, cancelled: false };
  }

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBuffer(credentialId),
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return { ok: Boolean(assertion), cancelled: false };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'AbortError') {
      return { ok: false, cancelled: true };
    }
    return { ok: false, cancelled: false };
  }
}
