import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearLoginEmailLimit,
  consumeLoginAttempt,
  consumeRegisterAttempt,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_WINDOW_MS,
  REGISTER_MAX_ATTEMPTS,
  REGISTER_WINDOW_MS,
  resetAuthRateLimits,
} from "./_core/authRateLimit";
import { isOwnerEmail } from "./_core/env";
import {
  hashPassword,
  normalizeEmail,
  verifyPassword,
  verifyPasswordConstantTime,
} from "./_core/password";
import { sdk } from "./_core/sdk";
import { verifyCronAuthorization } from "./platformHealth";
import { appRouter } from "./routers";
import { storagePut, storageReadLocal } from "./storage";

describe("independent authentication primitives", () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalOwnerEmail = process.env.OWNER_EMAIL;

  beforeEach(() => {
    resetAuthRateLimits();
  });

  afterEach(() => {
    resetAuthRateLimits();
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;

    if (originalOwnerEmail === undefined) delete process.env.OWNER_EMAIL;
    else process.env.OWNER_EMAIL = originalOwnerEmail;
  });

  it("hashes and verifies passwords with unique per-user salts using crypto.scrypt", async () => {
    const first = await hashPassword("DropZone#2026!");
    const second = await hashPassword("DropZone#2026!");

    expect(first).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword("DropZone#2026!", first)).toBe(true);
    expect(await verifyPassword("DropZone#2026!", second)).toBe(true);
    expect(await verifyPassword("wrong-password", first)).toBe(false);
    expect(await verifyPassword("DropZone#2026!", null)).toBe(false);
    expect(await verifyPassword("DropZone#2026!", "malformed-hash")).toBe(false);
    expect(await verifyPasswordConstantTime("DropZone#2026!", first)).toBe(true);
    expect(await verifyPasswordConstantTime("DropZone#2026!", null)).toBe(false);
    expect(await verifyPasswordConstantTime("DropZone#2026!", "malformed")).toBe(false);
  });

  it("normalizes and matches OWNER_EMAIL case-insensitively", () => {
    process.env.OWNER_EMAIL = "Owner@DropZone.BD";
    expect(normalizeEmail("  Owner@DropZone.BD ")).toBe("owner@dropzone.bd");
    expect(isOwnerEmail("owner@dropzone.bd")).toBe(true);
    expect(isOwnerEmail("OWNER@DROPZONE.BD")).toBe(true);
    expect(isOwnerEmail("other@dropzone.bd")).toBe(false);
    expect(isOwnerEmail(null)).toBe(false);
  });

  it("signs and verifies JWT sessions independently via jose", async () => {
    process.env.JWT_SECRET = "test-independent-jwt-secret-32-chars-minimum";
    const token = await sdk.createSessionToken("local:test-open-id", {
      name: "DhakaViper",
      expiresInMs: 60_000,
    });
    const session = await sdk.verifySession(token);
    expect(session).toEqual({
      openId: "local:test-open-id",
      name: "DhakaViper",
    });
    expect(await sdk.verifySession("invalid.jwt.token")).toBeNull();
  });

  it("exposes auth.providers without requiring authentication", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: {} as never,
      res: {} as never,
    });
    const providers = await caller.auth.providers();
    expect(providers.emailPasswordEnabled).toBe(true);
    expect(typeof providers.googleEnabled).toBe("boolean");
  });
});

describe("auth rate-limiting and password validation", () => {
  beforeEach(() => {
    resetAuthRateLimits();
  });

  afterEach(() => {
    resetAuthRateLimits();
  });

  it("limits login attempts to 10 per 15 minutes per IP and resets after the sliding window", () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      expect(() =>
        consumeLoginAttempt("203.0.113.10", `player${i}@dropzone.bd`, start + i * 1000)
      ).not.toThrow();
    }

    expect(() =>
      consumeLoginAttempt("203.0.113.10", "fresh@dropzone.bd", start + 20_000)
    ).toThrowError(/Too many sign-in attempts/);

    // Once the earliest attempt falls outside the 15-minute window, login is allowed again.
    expect(() =>
      consumeLoginAttempt(
        "203.0.113.10",
        "fresh@dropzone.bd",
        start + LOGIN_WINDOW_MS + 1
      )
    ).not.toThrow();
  });

  it("limits login attempts per normalized email across IPs and clears email counter on success", () => {
    const start = 1_700_000_000_000;
    const email = normalizeEmail("Captain@DropZone.BD");

    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      consumeLoginAttempt(`198.51.100.${i + 1}`, email, start + i * 1000);
    }

    expect(() =>
      consumeLoginAttempt("198.51.100.200", email, start + 15_000)
    ).toThrowError(/Too many sign-in attempts/);

    // Clearing the email counter on a successful login unblocks that email.
    clearLoginEmailLimit(email);
    expect(() =>
      consumeLoginAttempt("198.51.100.201", email, start + 16_000)
    ).not.toThrow();
  });

  it("limits registration attempts to 5 per hour per IP and recovers after the window", () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < REGISTER_MAX_ATTEMPTS; i++) {
      expect(() =>
        consumeRegisterAttempt("203.0.113.55", start + i * 1000)
      ).not.toThrow();
    }

    expect(() =>
      consumeRegisterAttempt("203.0.113.55", start + 10_000)
    ).toThrowError(/Too many account registration attempts/);

    // Different IP is unaffected.
    expect(() =>
      consumeRegisterAttempt("203.0.113.56", start + 10_000)
    ).not.toThrow();

    // Original IP recovers once the 1-hour window slides past the first attempt.
    expect(() =>
      consumeRegisterAttempt("203.0.113.55", start + REGISTER_WINDOW_MS + 1)
    ).not.toThrow();
  });

  it("returns TOO_MANY_REQUESTS on auth.login and auth.register tRPC procedures and enforces 8-128 char passwords", async () => {
    const caller = appRouter.createCaller({
      user: null,
      req: { ip: "198.51.100.42", headers: {} } as never,
      res: {} as never,
    });

    // Password bounds on auth.register (7 chars and 129 chars rejected before handler)
    await expect(
      caller.auth.register({
        name: "DhakaViper",
        email: "short@dropzone.bd",
        password: "short77",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      caller.auth.register({
        name: "DhakaViper",
        email: "long@dropzone.bd",
        password: "a".repeat(129),
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Exhaust register rate limit for this IP
    for (let i = 0; i < REGISTER_MAX_ATTEMPTS; i++) {
      consumeRegisterAttempt("198.51.100.42");
    }
    await expect(
      caller.auth.register({
        name: "DhakaViper",
        email: "valid@dropzone.bd",
        password: "ValidPassword#2026",
      })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });

    // Exhaust login rate limit for this IP
    for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i++) {
      consumeLoginAttempt("198.51.100.42", `user${i}@dropzone.bd`);
    }
    await expect(
      caller.auth.login({
        email: "captain@dropzone.bd",
        password: "SomePassword#2026",
      })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });
});

describe("scheduled integrity check authorization", () => {
  it("distinguishes unconfigured secret (503), invalid bearer token (403), and valid token (200)", () => {
    expect(verifyCronAuthorization("Bearer anything", "")).toBe("unconfigured");
    expect(verifyCronAuthorization(undefined, "super-secret-cron")).toBe("forbidden");
    expect(verifyCronAuthorization("Basic super-secret-cron", "super-secret-cron")).toBe("forbidden");
    expect(verifyCronAuthorization("Bearer wrong-secret", "super-secret-cron")).toBe("forbidden");
    expect(verifyCronAuthorization("Bearer super-secret-cron", "super-secret-cron")).toBe("ok");
  });
});

describe("development local storage fallback", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const createdKeys: string[] = [];

  afterEach(async () => {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;

    for (const key of createdKeys.splice(0)) {
      const target = path.resolve(process.cwd(), ".local-storage", key);
      await fs.rm(target, { force: true }).catch(() => {});
    }
  });

  it("stores and reads files locally in development mode and rejects path traversal", async () => {
    process.env.NODE_ENV = "development";
    const put = await storagePut("tests/sample.txt", "dropzone-check", "text/plain");
    createdKeys.push(put.key);

    expect(put.url).toBe(`/storage/${encodeURIComponent(put.key)}`);
    const read = await storageReadLocal(put.key);
    expect(read).not.toBeNull();
    expect(read?.data.toString("utf8")).toBe("dropzone-check");
    expect(read?.contentType).toBe("text/plain; charset=utf-8");

    await expect(storagePut("../escape.txt", "nope")).rejects.toThrow("Invalid storage key");
  });
});
