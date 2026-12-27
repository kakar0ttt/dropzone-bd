import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  matchTeamResults,
  matches,
  organizationAccess,
  organizations,
  playerProfiles,
  resultDisputes,
  squadMemberships,
  squads,
  tournamentRegistrations,
  tournaments,
} from "../../drizzle/schema";
import { calculateTournamentMatchScore, canCaptainSubmitApprovedResult, isAuthorizedSquadCaptainForResult, normalizePlacementPoints } from "../../shared/tournamentOperations";
import { canTransitionResultStatus } from "../../shared/workflows";
import { getDb } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { createNotification } from "../notificationUtils";
import { enforceMutationRateLimit, writeOperationalAudit } from "../operationalUtils";

const collaborationRole = z.enum(["Player", "Captain", "Organizer", "Referee", "Admin"]);

async function requireTournamentAccess(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  tournamentId: number,
  userId: number,
  allowed: Array<z.infer<typeof collaborationRole>>,
) {
  const tournament = await db.select({ organizationId: tournaments.organizationId }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
  if (!tournament[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Tournament not found." });
  const organization = await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, tournament[0].organizationId)).limit(1);
  if (organization[0]?.ownerUserId === userId) return;
  const access = await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, tournament[0].organizationId), eq(organizationAccess.userId, userId))).limit(1);
  if (!access[0] || !allowed.includes(access[0].accessRole)) throw new TRPCError({ code: "FORBIDDEN", message: "Your organization role does not permit this action." });
}

async function tournamentForMatch(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, matchId: number) {
  const match = await db.select({ tournamentId: matches.tournamentId }).from(matches).where(eq(matches.id, matchId)).limit(1);
  if (!match[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Match not found." });
  return match[0].tournamentId;
}

async function isApprovedSquadCaptain(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, squadId: number, userId: number) {
  const player = await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1);
  if (!player[0]) return false;
  const squad = await db.select({ captainPlayerId: squads.captainPlayerId }).from(squads).where(eq(squads.id, squadId)).limit(1);
  const membership = await db.select({ accessRole: squadMemberships.accessRole }).from(squadMemberships).where(and(eq(squadMemberships.squadId, squadId), eq(squadMemberships.playerId, player[0].id), eq(squadMemberships.status, "Active"))).limit(1);
  return isAuthorizedSquadCaptainForResult({ playerId: player[0].id, captainPlayerId: squad[0]?.captainPlayerId, membershipRole: membership[0]?.accessRole });
}

async function tournamentOwnerUserId(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, tournamentId: number) {
  const owner = await db.select({ userId: organizations.ownerUserId }).from(tournaments).innerJoin(organizations, eq(tournaments.organizationId, organizations.id)).where(eq(tournaments.id, tournamentId)).limit(1);
  return owner[0]?.userId ?? null;
}

export const workflowRouter = router({
  createPlayerProfile: protectedProcedure.input(z.object({
    displayName: z.string().min(3).max(80),
    pubgUid: z.string().min(4).max(64),
    primaryRole: z.enum(["IGL", "Slayer", "Support", "Scout", "Flex"]),
    district: z.string().max(80).optional(),
    university: z.string().max(160).optional(),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "player-profile-create", 4, 300_000);
    await db.insert(playerProfiles).values({ ...input, userId: ctx.user.id });
    return { success: true as const };
  }),

  createMatch: protectedProcedure.input(z.object({
    tournamentId: z.number().int().positive(),
    matchNumber: z.number().int().positive(),
    mapName: z.string().min(2).max(80),
    stage: z.string().min(2).max(80).default("Main Event"),
    scheduledAt: z.coerce.date().optional(),
    refereeUserId: z.number().int().positive().optional(),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "match-create", 12, 300_000);
    await requireTournamentAccess(db, input.tournamentId, ctx.user.id, ["Organizer", "Admin"]);
    const created = await db.insert(matches).values(input);
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, input.tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "Match", entityId: Number(created[0].insertId), action: "created", summary: `Created Match ${input.matchNumber} for ${event[0]?.title ?? "an event"}.`, details: { mapName: input.mapName, stage: input.stage } });
    return { success: true as const };
  }),

  submitResult: protectedProcedure.input(z.object({
    matchId: z.number().int().positive(),
    squadId: z.number().int().positive(),
    placement: z.number().int().min(1).max(100),
    eliminations: z.number().int().min(0).max(200),
    compensationPoints: z.number().min(0).max(100).default(0),
    penaltyPoints: z.number().min(0).max(100).default(0),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "result-submit", 30, 300_000);
    const tournamentId = await tournamentForMatch(db, input.matchId);
    const registration = await db.select({ status: tournamentRegistrations.status }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, tournamentId), eq(tournamentRegistrations.squadId, input.squadId))).limit(1);
    if (ctx.user.role !== "admin") {
      const isCaptain = await isApprovedSquadCaptain(db, input.squadId, ctx.user.id);
      if (!canCaptainSubmitApprovedResult({ isCaptain, registrationStatus: registration[0]?.status })) await requireTournamentAccess(db, tournamentId, ctx.user.id, ["Organizer", "Referee", "Admin"]);
    }
    if (registration[0]?.status !== "Approved") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Scores can only be submitted for approved registered squads." });
    const tournament = await db.select({ title: tournaments.title, organizationId: tournaments.organizationId, placementPoints: tournaments.placementPoints, killPointValue: tournaments.killPointValue }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
    if (!tournament[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Tournament not found." });
    const placementPoints = normalizePlacementPoints(tournament[0].placementPoints)[input.placement] ?? 0;
    const killPointValue = Number(tournament[0].killPointValue);
    const totalPoints = calculateTournamentMatchScore({ placementPoints: tournament[0].placementPoints, killPointValue }, input);
    const resultValues = {
      placement: input.placement,
      eliminations: input.eliminations,
      placementPoints: placementPoints.toFixed(2),
      eliminationPoints: (input.eliminations * killPointValue).toFixed(2),
      compensationPoints: input.compensationPoints.toFixed(2),
      penaltyPoints: input.penaltyPoints.toFixed(2),
      totalPoints: totalPoints.toFixed(2),
      resultStatus: "Submitted" as const,
      submittedByUserId: ctx.user.id,
    };
    await db.insert(matchTeamResults).values({ matchId: input.matchId, squadId: input.squadId, ...resultValues }).onDuplicateKeyUpdate({ set: resultValues });
    const ownerUserId = await tournamentOwnerUserId(db, tournamentId);
    if (ownerUserId && ownerUserId !== ctx.user.id) await createNotification(db, { userId: ownerUserId, type: "Result", title: "Score submitted for review", body: `${tournament[0].title} received a squad score submission for Match ${input.matchId}.`, href: "/dashboard/results" });
    await writeOperationalAudit(db, { organizationId: tournament[0].organizationId, actorUserId: ctx.user.id, entityType: "MatchResult", entityId: input.matchId, action: "submitted", summary: `Submitted a result for Match ${input.matchId} in ${tournament[0].title}.`, details: { squadId: input.squadId, placement: input.placement, eliminations: input.eliminations, totalPoints } });
    return { success: true as const, totalPoints };
  }),

  reviewResult: protectedProcedure.input(z.object({
    resultId: z.number().int().positive(),
    nextStatus: z.enum(["Under Review", "Verified", "Contested"]),
    reviewNote: z.string().min(3).max(4000),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "result-review", 30, 300_000);
    const result = await db.select({ matchId: matchTeamResults.matchId, status: matchTeamResults.resultStatus, submittedByUserId: matchTeamResults.submittedByUserId }).from(matchTeamResults).where(eq(matchTeamResults.id, input.resultId)).limit(1);
    if (!result[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Result not found." });
    if (!canTransitionResultStatus(result[0].status, input.nextStatus)) throw new TRPCError({ code: "BAD_REQUEST", message: "This result-state transition is not allowed." });
    const tournamentId = await tournamentForMatch(db, result[0].matchId);
    await requireTournamentAccess(db, tournamentId, ctx.user.id, ["Referee", "Organizer", "Admin"]);
    await db.update(matchTeamResults).set({ resultStatus: input.nextStatus, reviewedByUserId: ctx.user.id, reviewNote: input.reviewNote, reviewedAt: new Date() }).where(eq(matchTeamResults.id, input.resultId));
    if (result[0].submittedByUserId) await createNotification(db, { userId: result[0].submittedByUserId, type: "Result", title: `Score ${input.nextStatus.toLowerCase()}`, body: `Your submitted score is now ${input.nextStatus.toLowerCase()}.`, href: "/captain" });
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "MatchResult", entityId: input.resultId, action: `marked-${input.nextStatus.toLowerCase()}`, summary: `Marked a score ${input.nextStatus.toLowerCase()} in ${event[0]?.title ?? "an event"}.`, details: {} });
    return { success: true as const };
  }),

  contestResult: protectedProcedure.input(z.object({
    resultId: z.number().int().positive(),
    reason: z.string().min(10).max(4000),
    evidenceUrl: z.string().url().optional(),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "result-dispute", 6, 300_000);
    const result = await db.select({ matchId: matchTeamResults.matchId, squadId: matchTeamResults.squadId }).from(matchTeamResults).where(eq(matchTeamResults.id, input.resultId)).limit(1);
    if (!result[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Result not found." });
    const tournamentId = await tournamentForMatch(db, result[0].matchId);
    if (ctx.user.role !== "admin") {
      const isAffectedSquadCaptain = await isApprovedSquadCaptain(db, result[0].squadId, ctx.user.id);
      if (!isAffectedSquadCaptain) await requireTournamentAccess(db, tournamentId, ctx.user.id, ["Organizer", "Admin"]);
    }
    await db.insert(resultDisputes).values({ ...input, openedByUserId: ctx.user.id });
    await db.update(matchTeamResults).set({ resultStatus: "Contested" }).where(eq(matchTeamResults.id, input.resultId));
    const ownerUserId = await tournamentOwnerUserId(db, tournamentId);
    if (ownerUserId && ownerUserId !== ctx.user.id) await createNotification(db, { userId: ownerUserId, type: "Dispute", title: "Result dispute opened", body: "A squad representative opened a result dispute that needs review.", href: "/dashboard/results" });
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "ResultDispute", entityId: input.resultId, action: "opened", summary: `Opened a private result dispute in ${event[0]?.title ?? "an event"}.`, details: {} });
    return { success: true as const };
  }),
});
