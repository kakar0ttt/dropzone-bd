import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { platformHealthRuns, platformHealthSettings } from "../../drizzle/schema";
import { getDb } from "../db";
import { enforceMutationRateLimit } from "../operationalUtils";
import { runPlatformIntegrityCheck } from "../platformHealth";
import { protectedProcedure, router } from "../_core/trpc";

function requirePlatformAdmin(role: "user" | "admin") {
  if (role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can access integrity diagnostics." });
}

export const platformHealthRouter = router({
  latest: protectedProcedure.query(async ({ ctx }) => {
    requirePlatformAdmin(ctx.user.role);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const [setting] = await db.select().from(platformHealthSettings).where(eq(platformHealthSettings.key, "daily-integrity")).limit(1);
    const runs = await db.select().from(platformHealthRuns).orderBy(desc(platformHealthRuns.executedAt)).limit(12);
    return { setting: setting ?? null, runs };
  }),
  runNow: protectedProcedure.mutation(async ({ ctx }) => {
    requirePlatformAdmin(ctx.user.role);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "platform-integrity-manual-run", 4, 300_000);
    return runPlatformIntegrityCheck(db);
  }),
});
