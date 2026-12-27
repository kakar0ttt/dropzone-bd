import crypto from "node:crypto";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const HASH_PREFIX = "scrypt";

// Fixed synthetic scrypt hash (16-byte salt + 64-byte derived key) used when
// an account does not exist or has no local password so `verifyPassword`
// performs identical scrypt work and avoids email-enumeration timing leaks.
const DUMMY_SCRYPT_HASH = `${HASH_PREFIX}$${"00".repeat(16)}$${"00".repeat(SCRYPT_KEY_LENGTH)}`;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(`${HASH_PREFIX}$${salt}$${derivedKey.toString("hex")}`);
      }
    );
  });
}

export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
    return false;
  }

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuffer = Buffer.from(expectedHex, "hex");
  if (expectedBuffer.length !== SCRYPT_KEY_LENGTH) {
    return false;
  }

  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(crypto.timingSafeEqual(derivedKey, expectedBuffer));
      }
    );
  });
}

/**
 * Constant-work password verification that still executes scrypt when
 * `storedHash` is missing or malformed, preventing timing side-channels that
 * distinguish existing vs. non-existing emails during login.
 */
export async function verifyPasswordConstantTime(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  const candidate =
    typeof storedHash === "string" &&
    storedHash.split("$").length === 3 &&
    storedHash.startsWith(`${HASH_PREFIX}$`)
      ? storedHash
      : null;

  if (!candidate) {
    await verifyPassword(password, DUMMY_SCRYPT_HASH);
    return false;
  }

  return verifyPassword(password, candidate);
}
