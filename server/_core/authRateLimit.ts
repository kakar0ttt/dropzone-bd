import { TRPCError } from "@trpc/server";
import type { Request } from "express";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_MAX_ATTEMPTS = 10;

export const REGISTER_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const REGISTER_MAX_ATTEMPTS = 5;

const MAX_TRACKED_BUCKETS = 10_000;

class SlidingWindowLimiter {
  private readonly buckets = new Map<string, number[]>();

  private prune(key: string, windowMs: number, now: number): number[] {
    const cutoff = now - windowMs;
    const existing = this.buckets.get(key);
    if (!existing) return [];
    const active = existing.filter(timestamp => timestamp > cutoff);
    if (active.length === 0) {
      this.buckets.delete(key);
    } else if (active.length !== existing.length) {
      this.buckets.set(key, active);
    }
    return active;
  }

  private evictIfOversized(now: number, maxWindowMs: number) {
    if (this.buckets.size < MAX_TRACKED_BUCKETS) return;
    const cutoff = now - maxWindowMs;
    for (const [key, timestamps] of Array.from(this.buckets.entries())) {
      const active = timestamps.filter(ts => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, active);
      }
    }
    while (this.buckets.size >= MAX_TRACKED_BUCKETS) {
      const oldestKey = this.buckets.keys().next().value;
      if (!oldestKey) break;
      this.buckets.delete(oldestKey);
    }
  }

  isLimited(key: string, maxAttempts: number, windowMs: number, now: number): boolean {
    const active = this.prune(key, windowMs, now);
    return active.length >= maxAttempts;
  }

  record(key: string, windowMs: number, now: number): number {
    this.evictIfOversized(now, Math.max(LOGIN_WINDOW_MS, REGISTER_WINDOW_MS));
    const active = this.prune(key, windowMs, now);
    active.push(now);
    this.buckets.set(key, active);
    return active.length;
  }

  clear(key: string) {
    this.buckets.delete(key);
  }

  resetAll() {
    this.buckets.clear();
  }
}

const limiter = new SlidingWindowLimiter();

export function getClientIp(req: Partial<Request> | undefined): string {
  if (!req) return "unknown";

  if (typeof req.ip === "string" && req.ip.trim()) {
    return req.ip.trim();
  }

  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  } else if (Array.isArray(forwarded) && forwarded[0]) {
    const first = forwarded[0].split(",")[0]?.trim();
    if (first) return first;
  }

  const remoteAddress = req.socket?.remoteAddress;
  if (typeof remoteAddress === "string" && remoteAddress.trim()) {
    return remoteAddress.trim();
  }

  return "unknown";
}

function loginIpKey(ip: string): string {
  return `login:ip:${ip}`;
}

function loginEmailKey(normalizedEmail: string): string {
  return `login:email:${normalizedEmail}`;
}

function registerIpKey(ip: string): string {
  return `register:ip:${ip}`;
}

export function consumeLoginAttempt(
  ip: string,
  normalizedEmail: string,
  now: number = Date.now()
): void {
  const ipKey = loginIpKey(ip);
  const emailKey = loginEmailKey(normalizedEmail);

  if (
    limiter.isLimited(ipKey, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, now) ||
    limiter.isLimited(emailKey, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, now)
  ) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many sign-in attempts. Please wait and try again.",
    });
  }

  limiter.record(ipKey, LOGIN_WINDOW_MS, now);
  limiter.record(emailKey, LOGIN_WINDOW_MS, now);
}

export function clearLoginEmailLimit(normalizedEmail: string): void {
  limiter.clear(loginEmailKey(normalizedEmail));
}

export function consumeRegisterAttempt(
  ip: string,
  now: number = Date.now()
): void {
  const ipKey = registerIpKey(ip);

  if (limiter.isLimited(ipKey, REGISTER_MAX_ATTEMPTS, REGISTER_WINDOW_MS, now)) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many account registration attempts. Please try again later.",
    });
  }

  limiter.record(ipKey, REGISTER_WINDOW_MS, now);
}

export function resetAuthRateLimits(): void {
  limiter.resetAll();
}
