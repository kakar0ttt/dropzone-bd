export const ENV = {
  isProduction: process.env.NODE_ENV === "production",
  port: process.env.PORT ?? "3000",
  appBaseUrl: (process.env.APP_BASE_URL ?? "").trim().replace(/\/+$/, ""),
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  ownerEmail: (process.env.OWNER_EMAIL ?? "").trim().toLowerCase(),
  cronSecret: process.env.CRON_SECRET ?? "",
  s3Endpoint: process.env.S3_ENDPOINT ?? "",
  s3Region: process.env.S3_REGION ?? "",
  s3Bucket: process.env.S3_BUCKET ?? "",
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  s3PublicBaseUrl: (process.env.S3_PUBLIC_BASE_URL ?? "").trim().replace(/\/+$/, ""),
  facebookAppId: process.env.FACEBOOK_APP_ID ?? "",
  facebookAppSecret: process.env.FACEBOOK_APP_SECRET ?? "",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL ?? "",
};

export function isOwnerEmail(email: string | null | undefined): boolean {
  const configured = (process.env.OWNER_EMAIL ?? ENV.ownerEmail).trim().toLowerCase();
  if (!configured || !email) return false;
  return email.trim().toLowerCase() === configured;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(ENV.googleClientId && ENV.googleClientSecret);
}

/**
 * Fail early in production when required secrets are missing or optional
 * integrations are only partially configured.
 */
export function assertProductionConfiguration() {
  if (!ENV.isProduction) return;

  const missing = [
    ["DATABASE_URL", ENV.databaseUrl],
    ["JWT_SECRET", ENV.cookieSecret],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(", ")}`
    );
  }

  if (ENV.cookieSecret.length < 16) {
    throw new Error(
      "JWT_SECRET must be at least 16 characters long in production (32+ random characters recommended)."
    );
  }

  const usesExternalStorage = Boolean(
    ENV.s3Endpoint ||
      ENV.s3Region ||
      ENV.s3Bucket ||
      ENV.s3AccessKeyId ||
      ENV.s3SecretAccessKey
  );
  if (
    usesExternalStorage &&
    (!ENV.s3Endpoint ||
      !ENV.s3Region ||
      !ENV.s3Bucket ||
      !ENV.s3AccessKeyId ||
      !ENV.s3SecretAccessKey)
  ) {
    throw new Error(
      "S3 storage is partially configured. Set S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY together."
    );
  }

  if (Boolean(ENV.googleClientId) !== Boolean(ENV.googleClientSecret)) {
    throw new Error(
      "Google OAuth is partially configured. Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or leave both unset."
    );
  }

  if (Boolean(ENV.facebookAppId) !== Boolean(ENV.facebookAppSecret)) {
    throw new Error(
      "Facebook Login is partially configured. Set both FACEBOOK_APP_ID and FACEBOOK_APP_SECRET, or leave both unset."
    );
  }

  if (!ENV.ownerEmail) {
    console.warn(
      "[Config] OWNER_EMAIL is not set. Set OWNER_EMAIL to bootstrap and access the Project Owner Command Center."
    );
  }

  if (!usesExternalStorage) {
    console.warn(
      "[Config] S3_* variables are not set. Evidence uploads will fail until S3-compatible storage (e.g., Cloudflare R2) is configured."
    );
  }
}
