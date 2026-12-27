import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { count, eq, gt, isNull, or } from "drizzle-orm";
import {
  platformHealthRuns,
  platformHealthSettings,
  platformNotifications,
  savedFollows,
  squads,
  tournamentRegistrations,
  tournaments,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { getDb } from "./db";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

export function verifyCronAuthorization(
  authorizationHeader: string | undefined,
  configuredSecret: string
): "ok" | "unconfigured" | "forbidden" {
  const secret = configuredSecret.trim();
  if (!secret) return "unconfigured";

  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    return "forbidden";
  }

  const token = authorizationHeader.slice("Bearer ".length).trim();
  const providedBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(secret);

  if (providedBuf.length !== expectedBuf.length) {
    return "forbidden";
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf) ? "ok" : "forbidden";
}

export async function runPlatformIntegrityCheck(
  db: Database,
  scheduleSource?: string
) {
  const [
    userTotal,
    activeSquadTotal,
    registrationTotal,
    orphanNotifications,
    orphanFollows,
    orphanRegistrations,
    duplicateActiveTags,
  ] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(squads).where(eq(squads.isActive, true)),
    db.select({ total: count() }).from(tournamentRegistrations),
    db
      .select({ total: count() })
      .from(platformNotifications)
      .leftJoin(users, eq(platformNotifications.userId, users.id))
      .where(isNull(users.id)),
    db
      .select({ total: count() })
      .from(savedFollows)
      .leftJoin(users, eq(savedFollows.userId, users.id))
      .where(isNull(users.id)),
    db
      .select({ total: count() })
      .from(tournamentRegistrations)
      .leftJoin(
        tournaments,
        eq(tournamentRegistrations.tournamentId, tournaments.id)
      )
      .leftJoin(squads, eq(tournamentRegistrations.squadId, squads.id))
      .where(or(isNull(tournaments.id), isNull(squads.id))),
    db
      .select({ tag: squads.tag, total: count() })
      .from(squads)
      .where(eq(squads.isActive, true))
      .groupBy(squads.tag)
      .having(gt(count(), 1)),
  ]);

  const anomalies = {
    orphanNotifications: orphanNotifications[0]?.total ?? 0,
    orphanFollows: orphanFollows[0]?.total ?? 0,
    orphanRegistrations: orphanRegistrations[0]?.total ?? 0,
    duplicateActiveTags: duplicateActiveTags.map(row => row.tag),
  };

  const hasAttention =
    anomalies.orphanNotifications > 0 ||
    anomalies.orphanFollows > 0 ||
    anomalies.orphanRegistrations > 0 ||
    anomalies.duplicateActiveTags.length > 0;
  const status = hasAttention ? ("Attention" as const) : ("Healthy" as const);
  const summary = {
    checkedAt: new Date().toISOString(),
    counts: {
      users: userTotal[0]?.total ?? 0,
      activeSquads: activeSquadTotal[0]?.total ?? 0,
      registrations: registrationTotal[0]?.total ?? 0,
    },
    anomalies,
  };

  const now = new Date();
  await db.insert(platformHealthRuns).values({
    status,
    summary,
    scheduleCronTaskUid: scheduleSource ? scheduleSource.slice(0, 64) : null,
    executedAt: now,
  });
  await db
    .insert(platformHealthSettings)
    .values({
      key: "daily-integrity",
      lastStatus: status,
      lastSummary: summary,
      lastRunAt: now,
    })
    .onDuplicateKeyUpdate({
      set: { lastStatus: status, lastSummary: summary, lastRunAt: now },
    });

  return { status, summary };
}

export function registerPlatformHealthRoutes(app: Express) {
  app.post(
    "/api/scheduled/platform-integrity",
    async (req: Request, res: Response) => {
      try {
        const configuredSecret = process.env.CRON_SECRET ?? ENV.cronSecret;
        const authResult = verifyCronAuthorization(
          req.headers.authorization,
          configuredSecret
        );

        if (authResult === "unconfigured") {
          return res.status(503).json({
            error: "cron-secret-not-configured",
            message:
              "CRON_SECRET must be set to invoke scheduled platform integrity checks.",
          });
        }

        if (authResult === "forbidden") {
          return res.status(403).json({ error: "invalid-cron-secret" });
        }

        const db = await getDb();
        if (!db) {
          return res.status(503).json({ error: "database-unavailable" });
        }

        const sourceHeader = req.header("x-cron-source");
        const source =
          sourceHeader && sourceHeader.trim().length > 0
            ? sourceHeader.trim().slice(0, 64)
            : "external-cron";

        const result = await runPlatformIntegrityCheck(db, source);
        return res.json({ ok: true, ...result });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return res.status(500).json({
          error: message,
          timestamp: new Date().toISOString(),
          context: { path: "/api/scheduled/platform-integrity" },
        });
      }
    }
  );
}
