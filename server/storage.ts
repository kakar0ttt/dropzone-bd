// Storage adapter. Production deployments use any S3-compatible service
// (Cloudflare R2, Backblaze B2, AWS S3, etc.) via S3_* environment variables.
// In local development (NODE_ENV=development), an optional local-disk fallback
// under `.local-storage/` is used when S3_* variables are unset.

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ENV } from "./_core/env";

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), ".local-storage");

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

export function hasS3Config(): boolean {
  return Boolean(
    ENV.s3Endpoint &&
      ENV.s3Region &&
      ENV.s3Bucket &&
      ENV.s3AccessKeyId &&
      ENV.s3SecretAccessKey
  );
}

export function isLocalStorageFallbackEnabled(): boolean {
  return !hasS3Config() && process.env.NODE_ENV === "development";
}

function getS3Client(): S3Client | null {
  if (!hasS3Config()) return null;
  return new S3Client({
    endpoint: ENV.s3Endpoint,
    region: ENV.s3Region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: ENV.s3AccessKeyId,
      secretAccessKey: ENV.s3SecretAccessKey,
    },
  });
}

function normalizeKey(relKey: string): string {
  const cleaned = relKey.replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..") || cleaned.includes("\\") || cleaned.includes("\0")) {
    throw new Error("Invalid storage key");
  }
  return cleaned;
}

function resolveLocalFilePath(key: string): string {
  const normalized = normalizeKey(key);
  const targetPath = path.resolve(LOCAL_STORAGE_ROOT, normalized);
  if (
    targetPath !== LOCAL_STORAGE_ROOT &&
    !targetPath.startsWith(`${LOCAL_STORAGE_ROOT}${path.sep}`)
  ) {
    throw new Error("Invalid storage key path");
  }
  return targetPath;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

function inferContentType(key: string): string {
  const ext = path.extname(key).toLowerCase();
  return EXTENSION_CONTENT_TYPES[ext] ?? "application/octet-stream";
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));

  const s3 = getS3Client();
  if (s3) {
    await s3.send(
      new PutObjectCommand({
        Bucket: ENV.s3Bucket,
        Key: key,
        Body: data,
        ContentType: contentType,
      })
    );
    return { key, url: `/storage/${encodeURIComponent(key)}` };
  }

  if (isLocalStorageFallbackEnabled()) {
    const filePath = resolveLocalFilePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const buffer =
      typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    await fs.writeFile(filePath, buffer);
    return { key, url: `/storage/${encodeURIComponent(key)}` };
  }

  throw new Error(
    "Storage is not configured. Set S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY."
  );
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/storage/${encodeURIComponent(key)}` };
}

export async function storageGetSignedUrl(relKey: string): Promise<string> {
  const key = normalizeKey(relKey);

  const s3 = getS3Client();
  if (s3) {
    return getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: ENV.s3Bucket, Key: key }),
      { expiresIn: 60 }
    );
  }

  throw new Error(
    "Storage is not configured. Set S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY."
  );
}

export async function storageReadLocal(
  relKey: string
): Promise<{ data: Buffer; contentType: string } | null> {
  if (!isLocalStorageFallbackEnabled()) return null;

  const key = normalizeKey(relKey);
  const filePath = resolveLocalFilePath(key);

  try {
    const data = await fs.readFile(filePath);
    return { data, contentType: inferContentType(key) };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
