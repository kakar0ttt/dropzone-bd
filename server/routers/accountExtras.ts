import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { accountPreferences, playerProfiles, savedFollows, squads, tournaments, tryouts } from "../../drizzle/schema";
import { getDb } from "../db";
import { enforceMutationRateLimit } from "../operationalUtils";
import { protectedProcedure, router } from "../_core/trpc";

const preferenceInput = z.object({
  notifySquadUpdates: z.boolean(),
  notifyTournamentUpdates: z.boolean(),
  notifyTryoutUpdates: z.boolean(),
  notifyOrganizationUpdates: z.boolean(),
  onboardingDismissed: z.boolean(),
});

const profileInput = z.object({
  displayName: z.string().trim().min(3).max(80),
  primaryRole: z.enum(["IGL", "Slayer", "Support", "Scout", "Flex"]),
  availability: z.enum(["Free Agent", "Signed", "Inactive"]),
  district: z.string().trim().max(80).optional(),
  university: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
});

const followInput = z.object({ entityType: z.enum(["Player", "Squad", "Tournament", "Tryout"]), entityId: z.number().int().positive() });

const defaultPreferences = { notifySquadUpdates: true, notifyTournamentUpdates: true, notifyTryoutUpdates: true, notifyOrganizationUpdates: true, onboardingDismissed: false } as const;

async function getFollowTarget(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, entityType: "Player" | "Squad" | "Tournament" | "Tryout", entityId: number) {
  if (entityType === "Player") {
    const row = (await db.select({ id: playerProfiles.id, title: playerProfiles.displayName, subtitle: playerProfiles.primaryRole, href: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.id, entityId)).limit(1))[0];
    return row ? { ...row, href: `/players/${row.href}` } : null;
  }
  if (entityType === "Squad") {
    const row = (await db.select({ id: squads.id, title: squads.name, subtitle: squads.tag, href: squads.slug }).from(squads).where(and(eq(squads.id, entityId), eq(squads.isActive, true))).limit(1))[0];
    return row ? { ...row, href: `/teams/${row.href}` } : null;
  }
  if (entityType === "Tournament") {
    const row = (await db.select({ id: tournaments.id, title: tournaments.title, subtitle: tournaments.status, href: tournaments.slug }).from(tournaments).where(and(eq(tournaments.id, entityId), ne(tournaments.status, "Draft"))).limit(1))[0];
    return row ? { ...row, href: `/tournaments/${row.href}` } : null;
  }
  const row = (await db.select({ id: tryouts.id, title: tryouts.title, subtitle: tryouts.requiredRole, href: tryouts.id }).from(tryouts).where(and(eq(tryouts.id, entityId), eq(tryouts.isOpen, true))).limit(1))[0];
  return row ? { ...row, href: `/tryouts/${row.href}/apply` } : null;
}

export const accountExtrasRouter = router({
  preferences: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return defaultPreferences;
    const row = (await db.select().from(accountPreferences).where(eq(accountPreferences.userId, ctx.user.id)).limit(1))[0];
    return row ?? defaultPreferences;
  }),

  updatePreferences: protectedProcedure.input(preferenceInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "account-preferences", 10);
    await db.insert(accountPreferences).values({ userId: ctx.user.id, ...input }).onDuplicateKeyUpdate({ set: input });
    return { success: true as const };
  }),

  updatePlayerProfile: protectedProcedure.input(profileInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "account-profile", 6);
    const current = (await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, ctx.user.id)).limit(1))[0];
    if (!current) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Create a player profile before editing it." });
    await db.update(playerProfiles).set({ ...input, district: input.district || null, university: input.university || null, bio: input.bio || null }).where(eq(playerProfiles.id, current.id));
    return { success: true as const };
  }),

  follows: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];
    const follows = await db.select().from(savedFollows).where(eq(savedFollows.userId, ctx.user.id)).orderBy(desc(savedFollows.createdAt));
    const resolved = await Promise.all(follows.map(async follow => {
      const target = await getFollowTarget(db, follow.entityType, follow.entityId);
      return target ? { id: follow.id, entityType: follow.entityType, entityId: follow.entityId, createdAt: follow.createdAt, target } : null;
    }));
    return resolved.filter((follow): follow is NonNullable<typeof follow> => Boolean(follow));
  }),

  toggleFollow: protectedProcedure.input(followInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "account-follows", 20);
    const existing = (await db.select({ id: savedFollows.id }).from(savedFollows).where(and(eq(savedFollows.userId, ctx.user.id), eq(savedFollows.entityType, input.entityType), eq(savedFollows.entityId, input.entityId))).limit(1))[0];
    if (existing) {
      await db.delete(savedFollows).where(eq(savedFollows.id, existing.id));
      return { following: false as const };
    }
    const target = await getFollowTarget(db, input.entityType, input.entityId);
    if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "This public record is unavailable to follow." });
    await db.insert(savedFollows).values({ userId: ctx.user.id, entityType: input.entityType, entityId: input.entityId });
    return { following: true as const };
  }),
});
