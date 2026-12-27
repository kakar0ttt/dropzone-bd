import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { matchTeamResults, matches, organizationAccess, organizations, squads, tournamentRegistrations, tournaments } from "../../drizzle/schema";
import { OFFICIAL_STYLE_PLACEMENT_POINTS } from "../../shared/competition";
import { calculateScrimStandings, initialPaymentStatus, SCRIM_PAYMENT_STATUS_LABELS, SCRIM_TIER_LABELS } from "../../shared/scrims";
import { getDb } from "../db";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";

const tierSchema = z.enum(SCRIM_TIER_LABELS);
const paymentStatusSchema = z.enum(SCRIM_PAYMENT_STATUS_LABELS);

async function canOperateOrganization(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, organizationId: number, userId: number, allowed: string[]) {
  const owner = await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, organizationId)).limit(1);
  if (owner[0]?.ownerUserId === userId) return true;
  const access = await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, organizationId), eq(organizationAccess.userId, userId))).limit(1);
  return Boolean(access[0] && allowed.includes(access[0].accessRole));
}

async function getScrim(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, tournamentId: number) {
  const scrim = await db.select().from(tournaments).where(and(eq(tournaments.id, tournamentId), eq(tournaments.format, "Scrim"))).limit(1);
  if (!scrim[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Scrim not found." });
  return scrim[0];
}

export const scrimsRouter = router({
  list: publicProcedure.input(z.object({ tier: tierSchema.optional(), limit: z.number().int().min(1).max(100).default(40) }).default({ limit: 40 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    const records = await db.select({
      id: tournaments.id, slug: tournaments.slug, title: tournaments.title, status: tournaments.status, startsAt: tournaments.startsAt,
      rosterLockAt: tournaments.rosterLockAt, maxSquads: tournaments.maxSquads, mapRotation: tournaments.mapRotation, scrimTier: tournaments.scrimTier,
      entryFee: tournaments.entryFee, paymentInstructions: tournaments.paymentInstructions, organizationName: organizations.name, organizationSlug: organizations.slug,
    }).from(tournaments).leftJoin(organizations, eq(tournaments.organizationId, organizations.id)).where(eq(tournaments.format, "Scrim")).orderBy(desc(tournaments.createdAt)).limit(input.limit);
    return input.tier ? records.filter(record => record.scrimTier === input.tier) : records;
  }),

  detail: publicProcedure.input(z.object({ slug: z.string().min(1) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const record = await db.select().from(tournaments).where(and(eq(tournaments.slug, input.slug), eq(tournaments.format, "Scrim"))).limit(1);
    if (!record[0]) return null;
    const registrations = await db.select({ id: tournamentRegistrations.id, squadName: squads.name, squadTag: squads.tag, status: tournamentRegistrations.status, assignedLobby: tournamentRegistrations.assignedLobby }).from(tournamentRegistrations).leftJoin(squads, eq(tournamentRegistrations.squadId, squads.id)).where(eq(tournamentRegistrations.tournamentId, record[0].id));
    return { ...record[0], registrations };
  }),

  management: protectedProcedure.input(z.object({ slug: z.string().min(1) })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const record = await db.select().from(tournaments).where(and(eq(tournaments.slug, input.slug), eq(tournaments.format, "Scrim"))).limit(1);
    if (!record[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Scrim not found." });
    if (!await canOperateOrganization(db, record[0].organizationId, ctx.user.id, ["Organizer", "Admin", "Referee"])) throw new TRPCError({ code: "FORBIDDEN", message: "Only an assigned organizer or referee can manage this scrim." });
    const registrations = await db.select({ id: tournamentRegistrations.id, squadId: tournamentRegistrations.squadId, squadName: squads.name, squadTag: squads.tag, status: tournamentRegistrations.status, paymentStatus: tournamentRegistrations.paymentStatus, paymentReference: tournamentRegistrations.paymentReference, assignedLobby: tournamentRegistrations.assignedLobby, registeredAt: tournamentRegistrations.registeredAt }).from(tournamentRegistrations).leftJoin(squads, eq(tournamentRegistrations.squadId, squads.id)).where(eq(tournamentRegistrations.tournamentId, record[0].id));
    const scrimMatches = await db.select({ id: matches.id, matchNumber: matches.matchNumber, mapName: matches.mapName, status: matches.status, scheduledAt: matches.scheduledAt }).from(matches).where(eq(matches.tournamentId, record[0].id));
    const matchIds = scrimMatches.map(match => match.id);
    const results = matchIds.length ? await db.select({ id: matchTeamResults.id, matchId: matchTeamResults.matchId, squadId: matchTeamResults.squadId, squadName: squads.name, placement: matchTeamResults.placement, eliminations: matchTeamResults.eliminations, totalPoints: matchTeamResults.totalPoints, resultStatus: matchTeamResults.resultStatus }).from(matchTeamResults).leftJoin(squads, eq(matchTeamResults.squadId, squads.id)).where(inArray(matchTeamResults.matchId, matchIds)) : [];
    return { scrim: record[0], registrations, matches: scrimMatches, results };
  }),

  standings: publicProcedure.input(z.object({ tournamentId: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return { provisional: [], verified: [] };
    await getScrim(db, input.tournamentId);
    const eventMatches = await db.select({ id: matches.id, matchNumber: matches.matchNumber }).from(matches).where(eq(matches.tournamentId, input.tournamentId));
    if (eventMatches.length === 0) return { provisional: [], verified: [] };
    const matchNumberById = new Map(eventMatches.map(match => [match.id, match.matchNumber]));
    const results = await db.select({ squadId: matchTeamResults.squadId, squadName: squads.name, matchId: matchTeamResults.matchId, placement: matchTeamResults.placement, eliminations: matchTeamResults.eliminations, totalPoints: matchTeamResults.totalPoints, resultStatus: matchTeamResults.resultStatus }).from(matchTeamResults).leftJoin(squads, eq(matchTeamResults.squadId, squads.id)).where(inArray(matchTeamResults.matchId, eventMatches.map(match => match.id)));
    const normalised = results.map(result => ({ squadId: result.squadId, squadName: result.squadName ?? "Unknown squad", matchNumber: matchNumberById.get(result.matchId) ?? 0, placement: result.placement, eliminations: result.eliminations, totalPoints: Number(result.totalPoints), resultStatus: result.resultStatus }));
    return { provisional: calculateScrimStandings(normalised, "provisional"), verified: calculateScrimStandings(normalised, "verified") };
  }),

  create: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), title: z.string().min(4).max(180), slug: z.string().min(4).max(200).regex(/^[a-z0-9-]+$/), tier: tierSchema, entryFee: z.number().min(0).max(100000).default(0), paymentInstructions: z.string().max(4000).optional(), startsAt: z.coerce.date().optional(), rosterLockAt: z.coerce.date().optional(), maxSquads: z.number().int().min(2).max(100).default(16), mapRotation: z.array(z.string().min(2).max(80)).min(1).max(8), eligibilityRules: z.string().min(3).max(4000), evidencePolicy: z.string().min(3).max(4000) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    if (!await canOperateOrganization(db, input.organizationId, ctx.user.id, ["Organizer", "Admin"])) throw new TRPCError({ code: "FORBIDDEN", message: "Only an organizer can publish a scrim." });
    if (input.tier === "Free Scrim" && input.entryFee !== 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Free Scrim entry fee must be zero." });
    if (input.tier === "Paid Scrim" && (!input.entryFee || !input.paymentInstructions?.trim())) throw new TRPCError({ code: "BAD_REQUEST", message: "Paid Scrims require an entry fee and payment instructions." });
    await db.insert(tournaments).values({ organizationId: input.organizationId, createdByUserId: ctx.user.id, title: input.title, slug: input.slug, format: "Scrim", status: "Registration Open", startsAt: input.startsAt, rosterLockAt: input.rosterLockAt, maxSquads: input.maxSquads, mapRotation: input.mapRotation, placementPoints: OFFICIAL_STYLE_PLACEMENT_POINTS, killPointValue: "1.00", compensationPointValue: "0.00", eligibilityRules: input.eligibilityRules, evidencePolicy: input.evidencePolicy, scrimTier: input.tier, entryFee: input.entryFee.toFixed(2), paymentInstructions: input.paymentInstructions?.trim() || null });
    return { success: true as const };
  }),

  register: protectedProcedure.input(z.object({ tournamentId: z.number().int().positive(), squadId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const scrim = await getScrim(db, input.tournamentId);
    if (scrim.status !== "Registration Open") throw new TRPCError({ code: "BAD_REQUEST", message: "Scrim registration is closed." });
    const squad = await db.select({ organizationId: squads.organizationId }).from(squads).where(eq(squads.id, input.squadId)).limit(1);
    if (!squad[0]?.organizationId || !await canOperateOrganization(db, squad[0].organizationId, ctx.user.id, ["Captain", "Organizer", "Admin"])) throw new TRPCError({ code: "FORBIDDEN", message: "A Captain or Organizer must register the squad." });
    const active = await db.select({ id: tournamentRegistrations.id }).from(tournamentRegistrations).where(eq(tournamentRegistrations.tournamentId, input.tournamentId));
    if (active.length >= scrim.maxSquads) throw new TRPCError({ code: "CONFLICT", message: "This scrim is at capacity." });
    const paymentStatus = initialPaymentStatus(scrim.scrimTier ?? "Free Scrim");
    await db.insert(tournamentRegistrations).values({ tournamentId: input.tournamentId, squadId: input.squadId, submittedByUserId: ctx.user.id, status: "Pending", paymentStatus });
    const registration = await db.select({ id: tournamentRegistrations.id }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, input.tournamentId), eq(tournamentRegistrations.squadId, input.squadId))).limit(1);
    return { success: true as const, paymentStatus, registrationId: registration[0]?.id ?? 0 };
  }),

  submitPaymentConfirmation: protectedProcedure.input(z.object({ registrationId: z.number().int().positive(), paymentReference: z.string().min(3).max(160) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const registration = await db.select({ squadId: tournamentRegistrations.squadId, tournamentId: tournamentRegistrations.tournamentId, paymentStatus: tournamentRegistrations.paymentStatus }).from(tournamentRegistrations).where(eq(tournamentRegistrations.id, input.registrationId)).limit(1);
    if (!registration[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Registration not found." });
    const squad = await db.select({ organizationId: squads.organizationId }).from(squads).where(eq(squads.id, registration[0].squadId)).limit(1);
    if (!squad[0]?.organizationId || !await canOperateOrganization(db, squad[0].organizationId, ctx.user.id, ["Captain", "Organizer", "Admin"])) throw new TRPCError({ code: "FORBIDDEN", message: "Only the team Captain or Organizer can submit confirmation." });
    if (registration[0].paymentStatus === "Not Required") throw new TRPCError({ code: "BAD_REQUEST", message: "This is a Free Scrim; payment confirmation is not required." });
    await db.update(tournamentRegistrations).set({ paymentReference: input.paymentReference, paymentStatus: "Payment Submitted" }).where(eq(tournamentRegistrations.id, input.registrationId));
    return { success: true as const };
  }),

  reviewRegistration: protectedProcedure.input(z.object({ registrationId: z.number().int().positive(), paymentStatus: z.enum(["Paid", "Waived", "Failed"]), registrationStatus: z.enum(["Approved", "Waitlisted", "Rejected"]), assignedLobby: z.string().max(80).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const registration = await db.select({ tournamentId: tournamentRegistrations.tournamentId }).from(tournamentRegistrations).where(eq(tournamentRegistrations.id, input.registrationId)).limit(1);
    if (!registration[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Registration not found." });
    const scrim = await getScrim(db, registration[0].tournamentId);
    if (!await canOperateOrganization(db, scrim.organizationId, ctx.user.id, ["Organizer", "Admin"])) throw new TRPCError({ code: "FORBIDDEN", message: "Only the scrim organizer can review registration and payment status." });
    await db.update(tournamentRegistrations).set({ status: input.registrationStatus, paymentStatus: input.paymentStatus, assignedLobby: input.assignedLobby, paymentReviewedByUserId: ctx.user.id, paymentReviewedAt: new Date() }).where(eq(tournamentRegistrations.id, input.registrationId));
    return { success: true as const };
  }),
});
