import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { ENV } from "./_core/env";

function deriveKey(secret: string) {
  if (secret.length < 16) throw new Error("Room credential encryption is unavailable because the server secret is not configured.");
  return createHash("sha256").update(`dropzone-room-credentials:${secret}`).digest();
}

export function encryptRoomCredential(value: string, secret = ENV.cookieSecret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptRoomCredential(payload: string, secret = ENV.cookieSecret) {
  const [version, ivEncoded, tagEncoded, encryptedEncoded] = payload.split(":");
  if (version !== "v1" || !ivEncoded || !tagEncoded || !encryptedEncoded) throw new Error("Stored room credential format is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), Buffer.from(ivEncoded, "base64url"));
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedEncoded, "base64url")), decipher.final()]).toString("utf8");
}
