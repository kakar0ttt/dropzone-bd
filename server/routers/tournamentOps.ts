import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { matches, matchTeamResults, organizationAccess, organizations, playerProfiles, squadMemberships, squads, tournamentCheckIns, tournamentRegistrations, tournaments, users } from "../../drizzle/schema";
import { calculateTournamentStandings, canAccessProtectedRoom, canPlayerJoinSquad, registrationConsumesCapacity } from "../../shared/tournamentOperations";
import { createBackendDiagnosticFixtures } from "../../shared/backendDiagnosticFixtures";
import { decryptRoomCredential, encryptRoomCredential } from "../roomCredentials";
import { getDb } from "../db";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { createNotification } from "../notificationUtils";
import { enforceMutationRateLimit, writeOperationalAudit } from "../operationalUtils";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
const accessRoles = ["Player", "Captain", "Organizer", "Referee", "Admin"] as const;

async function requireTournamentStaff(db: Database, tournamentId: number, userId: number, platformRole: "user" | "admin", allowed: Array<(typeof accessRoles)[number]>) {
  if (platformRole === "admin") return;
  const event = await db.select({ organizationId: tournaments.organizationId }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
  if (!event[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Tournament not found." });
  const owner = await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, event[0].organizationId)).limit(1);
  if (owner[0]?.ownerUserId === userId) return;
  const access = await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, event[0].organizationId), eq(organizationAccess.userId, userId))).limit(1);
  if (!access[0] || !allowed.includes(access[0].accessRole)) throw new TRPCError({ code: "FORBIDDEN", message: "Your tournament organization role does not permit this action." });
}

async function requireSquadAuthority(db: Database, squadId: number, userId: number, platformRole: "user" | "admin") {
  if (platformRole === "admin") return;
  const squad = await db.select({ organizationId: squads.organizationId, captainPlayerId: squads.captainPlayerId }).from(squads).where(eq(squads.id, squadId)).limit(1);
  if (!squad[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Squad not found." });
  const player = await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1);
  if (player[0]?.id === squad[0].captainPlayerId) return;
  if (player[0]) {
    const membership = await db.select({ accessRole: squadMemberships.accessRole }).from(squadMemberships).where(and(eq(squadMemberships.squadId, squadId), eq(squadMemberships.playerId, player[0].id), eq(squadMemberships.status, "Active"))).limit(1);
    if (membership[0]?.accessRole === "Captain") return;
  }
  if (squad[0].organizationId) {
    const owner = await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, squad[0].organizationId)).limit(1);
    if (owner[0]?.ownerUserId === userId) return;
    const access = await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, squad[0].organizationId), eq(organizationAccess.userId, userId))).limit(1);
    if (access[0] && ["Organizer", "Admin"].includes(access[0].accessRole)) return;
  }
  throw new TRPCError({ code: "FORBIDDEN", message: "Only the squad captain or an authorized organization operator can act for this squad." });
}

async function getTournamentStandings(db: Database, tournamentId: number) {
  const eventMatches = await db.select({ id: matches.id, matchNumber: matches.matchNumber }).from(matches).where(eq(matches.tournamentId, tournamentId));
  if (!eventMatches.length) return { provisional: [], verified: [] };
  const matchNumberById = new Map(eventMatches.map((match) => [match.id, match.matchNumber]));
  const results = await db.select({ squadId: matchTeamResults.squadId, squadName: squads.name, matchId: matchTeamResults.matchId, placement: matchTeamResults.placement, eliminations: matchTeamResults.eliminations, totalPoints: matchTeamResults.totalPoints, resultStatus: matchTeamResults.resultStatus }).from(matchTeamResults).leftJoin(squads, eq(matchTeamResults.squadId, squads.id)).where(inArray(matchTeamResults.matchId, eventMatches.map((match) => match.id)));
  const rows = results.map((result) => ({ squadId: result.squadId, squadName: result.squadName ?? "Unknown squad", matchNumber: matchNumberById.get(result.matchId) ?? 0, placement: result.placement, eliminations: result.eliminations, totalPoints: Number(result.totalPoints), resultStatus: result.resultStatus }));
  return { provisional: calculateTournamentStandings(rows, "provisional"), verified: calculateTournamentStandings(rows, "verified") };
}

async function getUserPlayer(db: Database, userId: number) {
  return (await db.select().from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1))[0];
}

async function isSquadCaptain(db: Database, squadId: number, userId: number) {
  const player = await getUserPlayer(db, userId);
  if (!player) return false;
  const squad = await db.select({ captainPlayerId: squads.captainPlayerId }).from(squads).where(eq(squads.id, squadId)).limit(1);
  if (squad[0]?.captainPlayerId === player.id) return true;
  const membership = await db.select({ accessRole: squadMemberships.accessRole }).from(squadMemberships).where(and(eq(squadMemberships.squadId, squadId), eq(squadMemberships.playerId, player.id), eq(squadMemberships.status, "Active"))).limit(1);
  return membership[0]?.accessRole === "Captain";
}

async function getSquadCaptainUserId(db: Database, squadId: number) {
  const captain = await db.select({ userId: playerProfiles.userId }).from(squads).innerJoin(playerProfiles, eq(squads.captainPlayerId, playerProfiles.id)).where(eq(squads.id, squadId)).limit(1);
  return captain[0]?.userId ?? null;
}

async function getTournamentOwnerUserId(db: Database, tournamentId: number) {
  const owner = await db.select({ userId: organizations.ownerUserId }).from(tournaments).innerJoin(organizations, eq(tournaments.organizationId, organizations.id)).where(eq(tournaments.id, tournamentId)).limit(1);
  return owner[0]?.userId ?? null;
}

export const tournamentOpsRouter = router({
  createCaptainSquad: protectedProcedure.input(z.object({ name: z.string().min(3).max(120), slug: z.string().min(3).max(160).regex(/^[a-z0-9-]+$/), tag: z.string().min(2).max(12), district: z.string().max(80).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "captain-squad-create", 5, 300_000);
    const player = await getUserPlayer(db, ctx.user.id);
    if (!player) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Create your player profile before creating a captain squad." });
    const activeMemberships = await db.select({ squadId: squadMemberships.squadId }).from(squadMemberships).where(and(eq(squadMemberships.playerId, player.id), eq(squadMemberships.status, "Active")));
    if (!canPlayerJoinSquad(activeMemberships.map((membership) => membership.squadId))) throw new TRPCError({ code: "CONFLICT", message: "Leave your current active squad before creating another squad." });
    const duplicate = await db.select({ id: squads.id }).from(squads).where(and(eq(squads.isActive, true), or(eq(squads.name, input.name.trim()), eq(squads.tag, input.tag.trim().toUpperCase())))).limit(1);
    if (duplicate.length) throw new TRPCError({ code: "CONFLICT", message: "An active squad already uses this name or tag." });
    const created = await db.insert(squads).values({ ...input, name: input.name.trim(), tag: input.tag.trim().toUpperCase(), captainPlayerId: player.id, iglPlayerId: player.primaryRole === "IGL" ? player.id : null, organizationId: null });
    const squadId = Number(created[0].insertId);
    await db.insert(squadMemberships).values({ squadId, playerId: player.id, accessRole: "Captain", competitionRole: player.primaryRole, status: "Active", designation: "Starter" });
    await writeOperationalAudit(db, { actorUserId: ctx.user.id, entityType: "Squad", entityId: squadId, action: "captain-created", summary: `Created captain squad ${input.name.trim()}.`, details: { tag: input.tag.trim().toUpperCase() } });
    return { success: true as const, squadId };
  }),

  findPlayerByPubgUid: protectedProcedure.input(z.object({ pubgUid: z.string().min(4).max(64) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const player = await db.select({ id: playerProfiles.id, displayName: playerProfiles.displayName, pubgUid: playerProfiles.pubgUid, primaryRole: playerProfiles.primaryRole, district: playerProfiles.district }).from(playerProfiles).where(eq(playerProfiles.pubgUid, input.pubgUid)).limit(1);
    return player[0] ?? null;
  }),

  captainWorkspace: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { player: null, squads: [], invitations: [], openTournaments: [], registrations: [], roomAccess: [], checkInOpportunities: [] };
    const player = await getUserPlayer(db, ctx.user.id);
    if (!player) return { player: null, squads: [], invitations: [], openTournaments: [], registrations: [], roomAccess: [], checkInOpportunities: [] };
    const membershipRows = await db.select({ squadId: squadMemberships.squadId, membershipRole: squadMemberships.accessRole, membershipStatus: squadMemberships.status, squadName: squads.name, squadTag: squads.tag, squadDistrict: squads.district, captainPlayerId: squads.captainPlayerId }).from(squadMemberships).innerJoin(squads, eq(squadMemberships.squadId, squads.id)).where(and(eq(squadMemberships.playerId, player.id), eq(squadMemberships.status, "Active"))).orderBy(desc(squads.createdAt));
    const captainSquadRows = await db.select({ id: squads.id, name: squads.name, tag: squads.tag, district: squads.district, captainPlayerId: squads.captainPlayerId }).from(squads).where(eq(squads.captainPlayerId, player.id)).orderBy(desc(squads.createdAt));
    const squadMap = new Map<number, { id: number; name: string; tag: string; district: string | null; isCaptain: boolean }>();
    for (const row of membershipRows) squadMap.set(row.squadId, { id: row.squadId, name: row.squadName, tag: row.squadTag, district: row.squadDistrict, isCaptain: row.captainPlayerId === player.id || row.membershipRole === "Captain" });
    for (const row of captainSquadRows) squadMap.set(row.id, { id: row.id, name: row.name, tag: row.tag, district: row.district, isCaptain: true });
    const squadsForCaptain = Array.from(squadMap.values()).filter((squad) => squad.isCaptain);
    const squadIds = squadsForCaptain.map((squad) => squad.id);
    const rosterRows = squadIds.length ? await db.select({ squadId: squadMemberships.squadId, playerId: playerProfiles.id, displayName: playerProfiles.displayName, pubgUid: playerProfiles.pubgUid, primaryRole: playerProfiles.primaryRole, competitionRole: squadMemberships.competitionRole, accessRole: squadMemberships.accessRole, status: squadMemberships.status }).from(squadMemberships).innerJoin(playerProfiles, eq(squadMemberships.playerId, playerProfiles.id)).where(inArray(squadMemberships.squadId, squadIds)) : [];
    const squadsWithRoster = squadsForCaptain.map((squad) => ({ ...squad, roster: rosterRows.filter((member) => member.squadId === squad.id) }));
    const invitations = await db.select({ squadId: squadMemberships.squadId, squadName: squads.name, squadTag: squads.tag, competitionRole: squadMemberships.competitionRole, accessRole: squadMemberships.accessRole }).from(squadMemberships).innerJoin(squads, eq(squadMemberships.squadId, squads.id)).where(and(eq(squadMemberships.playerId, player.id), eq(squadMemberships.status, "Pending")));
    const openTournaments = await db.select({ id: tournaments.id, title: tournaments.title, format: tournaments.format, maxSquads: tournaments.maxSquads, rosterLockAt: tournaments.rosterLockAt }).from(tournaments).where(eq(tournaments.status, "Registration Open")).orderBy(desc(tournaments.createdAt));
    const registrations = squadIds.length ? await db.select({ id: tournamentRegistrations.id, tournamentId: tournamentRegistrations.tournamentId, squadId: tournamentRegistrations.squadId, status: tournamentRegistrations.status, assignedLobby: tournamentRegistrations.assignedLobby, tournamentTitle: tournaments.title, tournamentStatus: tournaments.status }).from(tournamentRegistrations).innerJoin(tournaments, eq(tournamentRegistrations.tournamentId, tournaments.id)).where(inArray(tournamentRegistrations.squadId, squadIds)).orderBy(desc(tournamentRegistrations.registeredAt)) : [];
    const approved = registrations.filter((registration) => registration.status === "Approved");
    const approvedTournamentIds = Array.from(new Set(approved.map((registration) => registration.tournamentId)));
    const eventMatches = approvedTournamentIds.length ? await db.select({ id: matches.id, tournamentId: matches.tournamentId, matchNumber: matches.matchNumber, mapName: matches.mapName, scheduledAt: matches.scheduledAt, status: matches.status, lobbyCode: matches.lobbyCode, roomIdEncrypted: matches.roomIdEncrypted, roomPasswordEncrypted: matches.roomPasswordEncrypted }).from(matches).where(inArray(matches.tournamentId, approvedTournamentIds)).orderBy(matches.matchNumber) : [];
    const roomAccess = approved.flatMap((registration) => eventMatches.filter((match) => match.tournamentId === registration.tournamentId && (!match.lobbyCode || !registration.assignedLobby || match.lobbyCode === registration.assignedLobby)).map((match) => ({ matchId: match.id, squadId: registration.squadId, tournamentTitle: registration.tournamentTitle, squadName: squadsForCaptain.find((squad) => squad.id === registration.squadId)?.name ?? "Squad", matchNumber: match.matchNumber, mapName: match.mapName, scheduledAt: match.scheduledAt, status: match.status, assignedLobby: registration.assignedLobby, credentialsReleased: Boolean(match.roomIdEncrypted && match.roomPasswordEncrypted) })));
    const checkInOpportunities = approved.flatMap((registration) => eventMatches.filter((match) => match.tournamentId === registration.tournamentId && match.status === "Check-in Open" && (!match.lobbyCode || !registration.assignedLobby || match.lobbyCode === registration.assignedLobby)).map((match) => ({ tournamentId: registration.tournamentId, squadId: registration.squadId, tournamentTitle: registration.tournamentTitle, squadName: squadsForCaptain.find((squad) => squad.id === registration.squadId)?.name ?? "Squad", matchNumber: match.matchNumber, assignedLobby: registration.assignedLobby })));
    return { player: { id: player.id, displayName: player.displayName, pubgUid: player.pubgUid, primaryRole: player.primaryRole }, squads: squadsWithRoster, invitations, openTournaments, registrations, roomAccess, checkInOpportunities };
  }),

  inviteSquadMember: protectedProcedure.input(z.object({ squadId: z.number().int().positive(), playerId: z.number().int().positive(), competitionRole: z.enum(["IGL", "Slayer", "Support", "Scout", "Flex"]), accessRole: z.enum(["Player", "Captain"]).default("Player") })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "squad-invitation", 12, 300_000);
    await requireSquadAuthority(db, input.squadId, ctx.user.id, ctx.user.role);
    const player = await db.select({ id: playerProfiles.id, userId: playerProfiles.userId }).from(playerProfiles).where(eq(playerProfiles.id, input.playerId)).limit(1);
    if (!player[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Player profile not found." });
    const existing = await db.select({ id: squadMemberships.id, status: squadMemberships.status }).from(squadMemberships).where(and(eq(squadMemberships.squadId, input.squadId), eq(squadMemberships.playerId, input.playerId))).limit(1);
    if (existing[0]?.status === "Active" || existing[0]?.status === "Pending") throw new TRPCError({ code: "CONFLICT", message: "This player already has an active or pending squad membership." });
    const activeMemberships = await db.select({ squadId: squadMemberships.squadId }).from(squadMemberships).where(and(eq(squadMemberships.playerId, input.playerId), eq(squadMemberships.status, "Active")));
    if (!canPlayerJoinSquad(activeMemberships.map((membership) => membership.squadId), input.squadId)) throw new TRPCError({ code: "CONFLICT", message: "This player must leave their current active squad before joining another squad." });
    const membership = { accessRole: input.accessRole, competitionRole: input.competitionRole, status: "Pending" as const, joinedAt: new Date(), releasedAt: null };
    if (existing[0]) await db.update(squadMemberships).set(membership).where(eq(squadMemberships.id, existing[0].id));
    else await db.insert(squadMemberships).values({ squadId: input.squadId, playerId: input.playerId, ...membership });
    const squad = await db.select({ name: squads.name, tag: squads.tag }).from(squads).where(eq(squads.id, input.squadId)).limit(1);
    await createNotification(db, { userId: player[0].userId, type: "Squad Invite", title: "Squad invitation received", body: `${squad[0]?.tag ?? "Squad"} ${squad[0]?.name ?? ""} invited you to join as ${input.competitionRole}.`, href: "/captain" });
    await writeOperationalAudit(db, { actorUserId: ctx.user.id, entityType: "SquadMembership", entityId: input.squadId, action: "invited", summary: `Invited a player to ${squad[0]?.name ?? "a squad"}.`, details: { competitionRole: input.competitionRole, accessRole: input.accessRole } });
    return { success: true as const };
  }),

  respondToSquadInvite: protectedProcedure.input(z.object({ squadId: z.number().int().positive(), accept: z.boolean() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const player = await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, ctx.user.id)).limit(1);
    if (!player[0]) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Create a player profile before responding to a squad invite." });
    const invitation = await db.select({ id: squadMemberships.id, status: squadMemberships.status }).from(squadMemberships).where(and(eq(squadMemberships.squadId, input.squadId), eq(squadMemberships.playerId, player[0].id))).limit(1);
    if (invitation[0]?.status !== "Pending") throw new TRPCError({ code: "NOT_FOUND", message: "No pending squad invitation was found." });
    const activeMemberships = await db.select({ squadId: squadMemberships.squadId }).from(squadMemberships).where(and(eq(squadMemberships.playerId, player[0].id), eq(squadMemberships.status, "Active")));
    if (input.accept && !canPlayerJoinSquad(activeMemberships.map((membership) => membership.squadId), input.squadId)) throw new TRPCError({ code: "CONFLICT", message: "Leave your current active squad before accepting this invitation." });
    await db.update(squadMemberships).set({ status: input.accept ? "Active" : "Released", releasedAt: input.accept ? null : new Date() }).where(eq(squadMemberships.id, invitation[0].id));
    return { success: true as const, status: input.accept ? "Active" as const : "Released" as const };
  }),

  registerSquad: protectedProcedure.input(z.object({ tournamentId: z.number().int().positive(), squadId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "tournament-registration", 8, 300_000);
    const event = await db.select({ status: tournaments.status, maxSquads: tournaments.maxSquads, title: tournaments.title, organizationId: tournaments.organizationId }).from(tournaments).where(eq(tournaments.id, input.tournamentId)).limit(1);
    if (!event[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Tournament not found." });
    if (event[0].status !== "Registration Open") throw new TRPCError({ code: "BAD_REQUEST", message: "Tournament registration is closed." });
    await requireSquadAuthority(db, input.squadId, ctx.user.id, ctx.user.role);
    const existing = await db.select({ id: tournamentRegistrations.id, status: tournamentRegistrations.status }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, input.tournamentId), eq(tournamentRegistrations.squadId, input.squadId))).limit(1);
    if (existing[0] && existing[0].status !== "Withdrawn" && existing[0].status !== "Rejected") throw new TRPCError({ code: "CONFLICT", message: "This squad is already registered for the tournament." });
    const registrations = await db.select({ status: tournamentRegistrations.status }).from(tournamentRegistrations).where(eq(tournamentRegistrations.tournamentId, input.tournamentId));
    if (registrations.filter((registration) => registrationConsumesCapacity(registration.status)).length >= event[0].maxSquads) throw new TRPCError({ code: "CONFLICT", message: "Tournament registration is at capacity." });
    if (existing[0]) await db.update(tournamentRegistrations).set({ status: "Pending", submittedByUserId: ctx.user.id, registeredAt: new Date() }).where(eq(tournamentRegistrations.id, existing[0].id));
    else await db.insert(tournamentRegistrations).values({ tournamentId: input.tournamentId, squadId: input.squadId, submittedByUserId: ctx.user.id, status: "Pending" });
    const organizerUserId = await getTournamentOwnerUserId(db, input.tournamentId);
    const squad = await db.select({ name: squads.name, tag: squads.tag }).from(squads).where(eq(squads.id, input.squadId)).limit(1);
    if (organizerUserId) await createNotification(db, { userId: organizerUserId, type: "Registration", title: "Squad registration received", body: `${squad[0]?.tag ?? "Squad"} ${squad[0]?.name ?? ""} requested a slot in ${event[0].title}.`, href: "/dashboard/tournament" });
    await writeOperationalAudit(db, { organizationId: event[0].organizationId, actorUserId: ctx.user.id, entityType: "TournamentRegistration", entityId: input.tournamentId, action: "submitted", summary: `${squad[0]?.tag ?? "Squad"} submitted registration for ${event[0].title}.`, details: { squadId: input.squadId } });
    return { success: true as const };
  }),

  reviewRegistration: protectedProcedure.input(z.object({ registrationId: z.number().int().positive(), status: z.enum(["Approved", "Waitlisted", "Rejected", "Withdrawn"]), assignedLobby: z.string().min(1).max(80).optional(), reviewNote: z.string().trim().min(3).max(2000) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "registration-review", 30, 300_000);
    const registration = await db.select({ tournamentId: tournamentRegistrations.tournamentId, submittedByUserId: tournamentRegistrations.submittedByUserId }).from(tournamentRegistrations).where(eq(tournamentRegistrations.id, input.registrationId)).limit(1);
    if (!registration[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Registration not found." });
    await requireTournamentStaff(db, registration[0].tournamentId, ctx.user.id, ctx.user.role, ["Organizer", "Admin"]);
    await db.update(tournamentRegistrations).set({ status: input.status, assignedLobby: input.assignedLobby, reviewNote: input.reviewNote }).where(eq(tournamentRegistrations.id, input.registrationId));
    const event = await db.select({ title: tournaments.title, organizationId: tournaments.organizationId }).from(tournaments).where(eq(tournaments.id, registration[0].tournamentId)).limit(1);
    await createNotification(db, { userId: registration[0].submittedByUserId, type: "Registration", title: `Registration ${input.status.toLowerCase()}`, body: `${event[0]?.title ?? "Your event"} registration is now ${input.status.toLowerCase()}${input.assignedLobby ? ` in lobby ${input.assignedLobby}` : ""}. Staff note: ${input.reviewNote}`, href: "/captain" });
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "TournamentRegistration", entityId: input.registrationId, action: `marked-${input.status.toLowerCase()}`, summary: `Marked a registration ${input.status.toLowerCase()} for ${event[0]?.title ?? "an event"}.`, details: { assignedLobby: input.assignedLobby ?? null, reviewNote: input.reviewNote } });
    return { success: true as const };
  }),

  checkIn: protectedProcedure.input(z.object({ tournamentId: z.number().int().positive(), squadId: z.number().int().positive(), note: z.string().max(500).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "tournament-checkin", 8, 300_000);
    await requireSquadAuthority(db, input.squadId, ctx.user.id, ctx.user.role);
    const [registration, checkInWindow] = await Promise.all([
      db.select({ id: tournamentRegistrations.id }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, input.tournamentId), eq(tournamentRegistrations.squadId, input.squadId), eq(tournamentRegistrations.status, "Approved"))).limit(1),
      db.select({ id: matches.id }).from(matches).where(and(eq(matches.tournamentId, input.tournamentId), eq(matches.status, "Check-in Open"))).limit(1),
    ]);
    if (!registration[0]) throw new TRPCError({ code: "FORBIDDEN", message: "Only an approved registered squad can check in." });
    if (!checkInWindow[0]) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Check-in is not open for this event yet." });
    const row = { status: "Ready" as const, checkedInByUserId: ctx.user.id, checkedInAt: new Date(), note: input.note };
    await db.insert(tournamentCheckIns).values({ tournamentId: input.tournamentId, squadId: input.squadId, ...row }).onDuplicateKeyUpdate({ set: row });
    const organizerUserId = await getTournamentOwnerUserId(db, input.tournamentId);
    const squad = await db.select({ name: squads.name, tag: squads.tag }).from(squads).where(eq(squads.id, input.squadId)).limit(1);
    if (organizerUserId) await createNotification(db, { userId: organizerUserId, type: "Check-in", title: "Squad checked in", body: `${squad[0]?.tag ?? "Squad"} ${squad[0]?.name ?? ""} marked Ready for its assigned lobby.`, href: "/dashboard/results" });
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, input.tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "TournamentCheckIn", entityId: input.tournamentId, action: "marked-ready", summary: `${squad[0]?.tag ?? "Squad"} checked in for ${event[0]?.title ?? "an event"}.`, details: { squadId: input.squadId } });
    return { success: true as const, status: "Ready" as const };
  }),

  checkInBoard: protectedProcedure.input(z.object({ tournamentId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    await requireTournamentStaff(db, input.tournamentId, ctx.user.id, ctx.user.role, ["Organizer", "Referee", "Admin"]);
    const registrations = await db.select({ registrationId: tournamentRegistrations.id, squadId: squads.id, squadName: squads.name, squadTag: squads.tag, assignedLobby: tournamentRegistrations.assignedLobby, registrationStatus: tournamentRegistrations.status }).from(tournamentRegistrations).innerJoin(squads, eq(tournamentRegistrations.squadId, squads.id)).where(and(eq(tournamentRegistrations.tournamentId, input.tournamentId), eq(tournamentRegistrations.status, "Approved")));
    const checkIns = await db.select().from(tournamentCheckIns).where(eq(tournamentCheckIns.tournamentId, input.tournamentId));
    return registrations.map((registration) => ({ ...registration, checkIn: checkIns.find((checkIn) => checkIn.squadId === registration.squadId) ?? null }));
  }),

  setCheckInStatus: protectedProcedure.input(z.object({ tournamentId: z.number().int().positive(), squadId: z.number().int().positive(), status: z.enum(["Pending", "Late", "Absent"]), note: z.string().max(500).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "checkin-status-review", 30, 300_000);
    await requireTournamentStaff(db, input.tournamentId, ctx.user.id, ctx.user.role, ["Organizer", "Referee", "Admin"]);
    const registration = await db.select({ id: tournamentRegistrations.id }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, input.tournamentId), eq(tournamentRegistrations.squadId, input.squadId), eq(tournamentRegistrations.status, "Approved"))).limit(1);
    if (!registration[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Approved tournament registration not found." });
    const values = { status: input.status, checkedInByUserId: ctx.user.id, checkedInAt: input.status === "Pending" ? null : new Date(), note: input.note };
    await db.insert(tournamentCheckIns).values({ tournamentId: input.tournamentId, squadId: input.squadId, ...values }).onDuplicateKeyUpdate({ set: values });
    const captainUserId = await getSquadCaptainUserId(db, input.squadId);
    if (captainUserId) await createNotification(db, { userId: captainUserId, type: "Check-in", title: `Check-in marked ${input.status.toLowerCase()}`, body: input.note || `An event staff member marked your squad ${input.status.toLowerCase()} for the current check-in window.`, href: "/captain" });
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, input.tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "TournamentCheckIn", entityId: input.tournamentId, action: `marked-${input.status.toLowerCase()}`, summary: `Marked a squad ${input.status.toLowerCase()} for ${event[0]?.title ?? "an event"}.`, details: { squadId: input.squadId } });
    return { success: true as const };
  }),

  updateRoomCredentials: protectedProcedure.input(z.object({ matchId: z.number().int().positive(), lobbyCode: z.string().min(1).max(80).optional(), roomId: z.string().min(3).max(80), password: z.string().min(3).max(160) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await enforceMutationRateLimit(db, ctx.user.id, "room-credential-release", 20, 300_000);
    const match = await db.select({ tournamentId: matches.tournamentId }).from(matches).where(eq(matches.id, input.matchId)).limit(1);
    if (!match[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Match not found." });
    await requireTournamentStaff(db, match[0].tournamentId, ctx.user.id, ctx.user.role, ["Organizer", "Referee", "Admin"]);
    await db.update(matches).set({ lobbyCode: input.lobbyCode, roomIdEncrypted: encryptRoomCredential(input.roomId), roomPasswordEncrypted: encryptRoomCredential(input.password), roomCredentialsUpdatedByUserId: ctx.user.id, roomCredentialsUpdatedAt: new Date() }).where(eq(matches.id, input.matchId));
    const approvedRegistrations = await db.select({ squadId: tournamentRegistrations.squadId, assignedLobby: tournamentRegistrations.assignedLobby }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, match[0].tournamentId), eq(tournamentRegistrations.status, "Approved")));
    for (const registration of approvedRegistrations) {
      if (input.lobbyCode && registration.assignedLobby && input.lobbyCode !== registration.assignedLobby) continue;
      const captainUserId = await getSquadCaptainUserId(db, registration.squadId);
      if (captainUserId) await createNotification(db, { userId: captainUserId, type: "Room", title: "Room credentials released", body: `Room credentials are now available for Match ${input.matchId} in your assigned lobby.`, href: "/captain" });
    }
    const event = await db.select({ organizationId: tournaments.organizationId, title: tournaments.title }).from(tournaments).where(eq(tournaments.id, match[0].tournamentId)).limit(1);
    await writeOperationalAudit(db, { organizationId: event[0]?.organizationId, actorUserId: ctx.user.id, entityType: "Match", entityId: input.matchId, action: "room-credentials-released", summary: `Released protected room credentials for a match in ${event[0]?.title ?? "an event"}.`, details: { lobbyCode: input.lobbyCode ?? null } });
    return { success: true as const };
  }),

  roomCredentials: protectedProcedure.input(z.object({ matchId: z.number().int().positive(), squadId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const match = await db.select({ tournamentId: matches.tournamentId, lobbyCode: matches.lobbyCode, roomIdEncrypted: matches.roomIdEncrypted, roomPasswordEncrypted: matches.roomPasswordEncrypted }).from(matches).where(eq(matches.id, input.matchId)).limit(1);
    if (!match[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Match not found." });
    await requireSquadAuthority(db, input.squadId, ctx.user.id, ctx.user.role);
    const registration = await db.select({ status: tournamentRegistrations.status, assignedLobby: tournamentRegistrations.assignedLobby }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, match[0].tournamentId), eq(tournamentRegistrations.squadId, input.squadId))).limit(1);
    if (!registration[0] || !canAccessProtectedRoom(registration[0].status)) throw new TRPCError({ code: "FORBIDDEN", message: "Only an approved registered squad can access match room credentials." });
    if (match[0].lobbyCode && registration[0].assignedLobby && match[0].lobbyCode !== registration[0].assignedLobby) throw new TRPCError({ code: "FORBIDDEN", message: "This squad is not assigned to the requested match lobby." });
    if (!match[0].roomIdEncrypted || !match[0].roomPasswordEncrypted) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Room credentials have not been published yet." });
    return { roomId: decryptRoomCredential(match[0].roomIdEncrypted), password: decryptRoomCredential(match[0].roomPasswordEncrypted), assignedLobby: registration[0].assignedLobby };
  }),

  standings: publicProcedure.input(z.object({ tournamentId: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return { provisional: [], verified: [] };
    const event = await db.select({ id: tournaments.id }).from(tournaments).where(eq(tournaments.id, input.tournamentId)).limit(1);
    if (!event[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Tournament not found." });
    return getTournamentStandings(db, input.tournamentId);
  }),

  diagnostic: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can run backend diagnostics." });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const tableCounts = await Promise.all([
      ["users", users], ["playerProfiles", playerProfiles], ["organizations", organizations], ["squads", squads], ["squadMemberships", squadMemberships], ["tournaments", tournaments], ["tournamentRegistrations", tournamentRegistrations], ["matches", matches], ["matchTeamResults", matchTeamResults],
    ].map(async ([name, table]) => ({ table: name as string, rows: (await db.select({ rows: count() }).from(table as typeof users))[0]?.rows ?? 0 })));
    const fixture = createBackendDiagnosticFixtures();
    return { database: "available" as const, tableCounts, fixture: { mode: fixture.mode, squads: fixture.squads.length, tournaments: fixture.tournaments.length, registrations: fixture.registrations.length, standings: fixture.standings.length } };
  }),
});
