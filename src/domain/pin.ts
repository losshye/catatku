export interface PinRecord {
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  saltHex: string;
  hashHex: string;
  updatedAt: number;
}

const PIN_REGEX = /^\d{6}$/;
export const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

export function assertValidPin(pin: string): string {
  if (!PIN_REGEX.test(pin)) {
    throw new Error('PIN harus terdiri dari tepat 6 digit angka');
  }
  return pin;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Format hex tidak valid');
  }
  const buffer = new ArrayBuffer(hex.length / 2);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function deriveHashBytes(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API tidak tersedia di browser ini');
  }

  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derived = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    HASH_BITS,
  );

  return new Uint8Array(derived);
}

export async function hashPin(
  pin: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<PinRecord> {
  const validPin = assertValidPin(pin);
  const safeIterations = Math.max(10_000, iterations);
  const saltBuffer = new ArrayBuffer(SALT_BYTES);
  const salt = new Uint8Array(saltBuffer);
  globalThis.crypto.getRandomValues(salt);
  const hashBytes = await deriveHashBytes(validPin, salt, safeIterations);

  return {
    algorithm: 'PBKDF2-SHA256',
    iterations: safeIterations,
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(hashBytes),
    updatedAt: Date.now(),
  };
}

export async function verifyPin(pin: string, record: PinRecord): Promise<boolean> {
  if (!PIN_REGEX.test(pin)) return false;
  if (record.algorithm !== 'PBKDF2-SHA256' || record.iterations < 10_000) return false;

  try {
    const salt = hexToBytes(record.saltHex);
    const expected = hexToBytes(record.hashHex);
    const actual = await deriveHashBytes(pin, salt, record.iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}
