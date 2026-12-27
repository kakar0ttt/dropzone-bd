import { eq, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { mutationRateLimits, operationalAuditLogs } from "../drizzle/schema";
import { getDb } from "./db";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export async function enforceMutationRateLimit(db: Database, userId: number, action: string, limit = 8, windowMs = 60_000) {
  const now = new Date();
  const current = (await db.select().from(mutationRateLimits).where(and(eq(mutationRateLimits.userId, userId), eq(mutationRateLimits.action, action))).limit(1))[0];
  if (!current) {
    await db.insert(mutationRateLimits).values({ userId, action, windowStartedAt: now, requestCount: 1 });
    return;
  }
  const windowExpired = now.getTime() - current.windowStartedAt.getTime() >= windowMs;
  if (!windowExpired && current.requestCount >= limit) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait a moment before repeating this action." });
  await db.update(mutationRateLimits).set(windowExpired ? { windowStartedAt: now, requestCount: 1 } : { requestCount: current.requestCount + 1 }).where(eq(mutationRateLimits.id, current.id));
}

export async function writeOperationalAudit(db: Database, entry: { organizationId?: number | null; actorUserId?: number | null; entityType: string; entityId?: number | null; action: string; summary: string; details?: Record<string, unknown> }) {
  await db.insert(operationalAuditLogs).values({
    organizationId: entry.organizationId ?? null,
    actorUserId: entry.actorUserId ?? null,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    action: entry.action,
    summary: entry.summary.slice(0, 500),
    details: entry.details,
  });
}
