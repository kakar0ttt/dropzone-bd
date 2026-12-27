import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { matchTeamResults, matches, organizationAccess, organizationInvitations, organizations, playerProfiles, squads, tournaments, tryoutApplications, tryouts, users } from "../../drizzle/schema";
import { OFFICIAL_STYLE_PLACEMENT_POINTS } from "../../shared/competition";
import { getDb } from "../db";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { createNotification } from "../notificationUtils";

const organizationInput = z.object({
  name: z.string().min(3).max(120),
  slug: z.string().min(3).max(160).regex(/^[a-z0-9-]+$/),
  district: z.string().max(80).optional(),
  description: z.string().max(2000).optional(),
});

const tournamentInput = z.object({
  organizationId: z.number().int().positive(),
  title: z.string().min(4).max(180),
  slug: z.string().min(4).max(200).regex(/^[a-z0-9-]+$/),
  format: z.enum(["Scrim", "Community Cup", "League", "University", "District", "Qualifier"]),
  rosterLockAt: z.coerce.date().optional(),
  mapRotation: z.array(z.string().min(2).max(80)).min(1).max(8),
  killPointValue: z.number().min(0).max(20).default(1),
  compensationPointValue: z.number().min(0).max(20).default(0),
  eligibilityRules: z.string().max(4000).optional(),
  evidencePolicy: z.string().max(4000).optional(),
});

const tryoutInput = z.object({
  squadId: z.number().int().positive(),
  title: z.string().min(4).max(180),
  description: z.string().min(20).max(4000),
  requiredRole: z.enum(["IGL", "Slayer", "Support", "Scout", "Flex"]),
  district: z.string().max(80).optional(),
  minVerifiedMatches: z.number().int().min(0).max(10000).default(0),
  closesAt: z.coerce.date().optional(),
});

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

async function requireOrganizationOperator(db: Database, organizationId: number, userId: number, allowed: Array<"Organizer" | "Captain" | "Referee" | "Admin"> = ["Organizer", "Captain", "Admin"]) {
  const organization = await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, organizationId)).limit(1);
  if (!organization[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found." });
  if (organization[0].ownerUserId === userId) return;
  const access = await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, organizationId), eq(organizationAccess.userId, userId))).limit(1);
  if (!access[0] || !allowed.includes(access[0].accessRole as "Organizer" | "Captain" | "Referee" | "Admin")) throw new TRPCError({ code: "FORBIDDEN", message: "Your organization role does not permit this action." });
}

export const organizerRouter = router({
  createOrganization: protectedProcedure.input(organizationInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.insert(organizations).values({ ...input, ownerUserId: ctx.user.id });
    return { success: true as const };
  }),
  myOrganizations: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(organizations).where(eq(organizations.ownerUserId, ctx.user.id)).orderBy(desc(organizations.createdAt));
  }),
  operationsContext: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { organizations: [], squads: [], tournaments: [], matches: [], results: [], tryouts: [] };
    const [owned, granted, administered] = await Promise.all([
      db.select({ id: organizations.id, name: organizations.name, role: organizations.ownerUserId }).from(organizations).where(eq(organizations.ownerUserId, ctx.user.id)),
      db.select({ id: organizations.id, name: organizations.name, role: organizationAccess.accessRole }).from(organizationAccess).innerJoin(organizations, eq(organizationAccess.organizationId, organizations.id)).where(and(eq(organizationAccess.userId, ctx.user.id), inArray(organizationAccess.accessRole, ["Organizer", "Referee", "Admin"]))),
      ctx.user.role === "admin" ? db.select({ id: organizations.id, name: organizations.name }).from(organizations) : Promise.resolve([]),
    ]);
    const organizationMap = new Map<number, { id: number; name: string; role: string }>();
    administered.forEach(organization => organizationMap.set(organization.id, { id: organization.id, name: organization.name, role: "Admin" }));
    owned.forEach(organization => organizationMap.set(organization.id, { id: organization.id, name: organization.name, role: "Owner" }));
    granted.forEach(organization => organizationMap.set(organization.id, { id: organization.id, name: organization.name, role: organization.role }));
    const organizationIds = Array.from(organizationMap.keys());
    if (!organizationIds.length) return { organizations: [], squads: [], tournaments: [], matches: [], results: [], tryouts: [] };
    const [organizationSquads, events] = await Promise.all([
      db.select({ id: squads.id, name: squads.name, tag: squads.tag, organizationId: squads.organizationId }).from(squads).where(and(inArray(squads.organizationId, organizationIds), eq(squads.isActive, true))).orderBy(desc(squads.createdAt)),
      db.select({ id: tournaments.id, title: tournaments.title, format: tournaments.format, status: tournaments.status, organizationId: tournaments.organizationId }).from(tournaments).where(inArray(tournaments.organizationId, organizationIds)).orderBy(desc(tournaments.createdAt)),
    ]);
    const eventIds = events.map(event => event.id);
    const eventMatches = eventIds.length ? await db.select({ id: matches.id, tournamentId: matches.tournamentId, matchNumber: matches.matchNumber, mapName: matches.mapName, status: matches.status }).from(matches).where(inArray(matches.tournamentId, eventIds)).orderBy(matches.matchNumber) : [];
    const matchIds = eventMatches.map(match => match.id);
    const results = matchIds.length ? await db.select({ id: matchTeamResults.id, matchId: matchTeamResults.matchId, squadId: matchTeamResults.squadId, resultStatus: matchTeamResults.resultStatus, squadName: squads.name, squadTag: squads.tag }).from(matchTeamResults).innerJoin(squads, eq(matchTeamResults.squadId, squads.id)).where(inArray(matchTeamResults.matchId, matchIds)).orderBy(desc(matchTeamResults.id)) : [];
    const tryoutRows = organizationSquads.length ? await db.select({ id: tryouts.id, title: tryouts.title, squadId: tryouts.squadId, isOpen: tryouts.isOpen }).from(tryouts).where(inArray(tryouts.squadId, organizationSquads.map(squad => squad.id))).orderBy(desc(tryouts.createdAt)) : [];
    return { organizations: Array.from(organizationMap.values()), squads: organizationSquads, tournaments: events, matches: eventMatches, results, tryouts: tryoutRows };
  }),
  findCollaboratorByEmail: protectedProcedure.input(z.object({ email: z.string().trim().email().max(320) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const account = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.email, input.email)).limit(1);
    return account[0] ?? null;
  }),
  inviteCollaborator: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), userId: z.number().int().positive(), accessRole: z.enum(["Organizer", "Referee"]), note: z.string().max(500).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await requireOrganizationOperator(db, input.organizationId, ctx.user.id, ["Admin"]);
    if (input.userId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "You already own this organization." });
    const invitedUser = await db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).limit(1);
    if (!invitedUser[0]) throw new TRPCError({ code: "NOT_FOUND", message: "The invited account was not found." });
    const organization = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, input.organizationId)).limit(1);
    const values = { accessRole: input.accessRole, invitedByUserId: ctx.user.id, status: "Pending" as const, note: input.note, respondedAt: null };
    await db.insert(organizationInvitations).values({ organizationId: input.organizationId, invitedUserId: input.userId, ...values }).onDuplicateKeyUpdate({ set: values });
    await createNotification(db, { userId: input.userId, type: "Organization Invite", title: "Organizer collaboration invitation", body: `${organization[0]?.name ?? "An organization"} invited you to join as ${input.accessRole}.`, href: "/dashboard/organizer" });
    return { success: true as const };
  }),
  myCollaborationInvitations: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select({ id: organizationInvitations.id, status: organizationInvitations.status, accessRole: organizationInvitations.accessRole, note: organizationInvitations.note, organizationName: organizations.name, organizationId: organizations.id }).from(organizationInvitations).innerJoin(organizations, eq(organizationInvitations.organizationId, organizations.id)).where(eq(organizationInvitations.invitedUserId, ctx.user.id)).orderBy(desc(organizationInvitations.updatedAt));
  }),
  respondToCollaborationInvitation: protectedProcedure.input(z.object({ invitationId: z.number().int().positive(), accept: z.boolean() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const invitation = await db.select().from(organizationInvitations).where(and(eq(organizationInvitations.id, input.invitationId), eq(organizationInvitations.invitedUserId, ctx.user.id), eq(organizationInvitations.status, "Pending"))).limit(1);
    if (!invitation[0]) throw new TRPCError({ code: "NOT_FOUND", message: "No pending organization invitation was found." });
    const status = input.accept ? "Accepted" as const : "Declined" as const;
    await db.update(organizationInvitations).set({ status, respondedAt: new Date() }).where(eq(organizationInvitations.id, invitation[0].id));
    if (input.accept) await db.insert(organizationAccess).values({ organizationId: invitation[0].organizationId, userId: ctx.user.id, accessRole: invitation[0].accessRole, grantedByUserId: invitation[0].invitedByUserId }).onDuplicateKeyUpdate({ set: { accessRole: invitation[0].accessRole, grantedByUserId: invitation[0].invitedByUserId } });
    await createNotification(db, { userId: invitation[0].invitedByUserId, type: "Organization Invite", title: `Collaboration invitation ${status.toLowerCase()}`, body: `An invited staff member ${status.toLowerCase()} your organization invitation.`, href: "/dashboard/organizer" });
    return { success: true as const, status };
  }),
  createSquad: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), name: z.string().min(3).max(120), slug: z.string().min(3).max(160).regex(/^[a-z0-9-]+$/), tag: z.string().min(2).max(12), district: z.string().max(80).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const organization = await db.select({ id: organizations.id }).from(organizations).where(and(eq(organizations.id, input.organizationId), eq(organizations.ownerUserId, ctx.user.id))).limit(1);
    if (organization.length === 0) throw new TRPCError({ code: "FORBIDDEN", message: "Only the organization owner can create a squad." });
    const duplicate = await db.select({ id: squads.id }).from(squads).where(and(eq(squads.isActive, true), or(eq(squads.name, input.name.trim()), eq(squads.tag, input.tag.trim().toUpperCase())))).limit(1);
    if (duplicate.length) throw new TRPCError({ code: "CONFLICT", message: "An active squad already uses this name or tag." });
    await db.insert(squads).values({ ...input, name: input.name.trim(), tag: input.tag.trim().toUpperCase() });
    return { success: true as const };
  }),
  createTournament: protectedProcedure.input(tournamentInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const organization = await db.select({ id: organizations.id }).from(organizations).where(and(eq(organizations.id, input.organizationId), eq(organizations.ownerUserId, ctx.user.id))).limit(1);
    if (organization.length === 0) throw new TRPCError({ code: "FORBIDDEN", message: "You can only create events for your own organization." });
    await db.insert(tournaments).values({
      organizationId: input.organizationId,
      createdByUserId: ctx.user.id,
      title: input.title,
      slug: input.slug,
      format: input.format,
      rosterLockAt: input.rosterLockAt,
      mapRotation: input.mapRotation,
      placementPoints: Object.fromEntries(Object.entries(OFFICIAL_STYLE_PLACEMENT_POINTS).map(([placement, points]) => [placement, points])),
      killPointValue: input.killPointValue.toFixed(2),
      compensationPointValue: input.compensationPointValue.toFixed(2),
      eligibilityRules: input.eligibilityRules,
      evidencePolicy: input.evidencePolicy,
    });
    return { success: true as const };
  }),
  createTryout: protectedProcedure.input(tryoutInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const squad = await db.select({ organizationId: squads.organizationId }).from(squads).where(eq(squads.id, input.squadId)).limit(1);
    if (!squad[0]?.organizationId) throw new TRPCError({ code: "FORBIDDEN", message: "Tryouts must belong to a registered organization squad." });
    const organization = await db.select({ id: organizations.id }).from(organizations).where(and(eq(organizations.id, squad[0].organizationId), eq(organizations.ownerUserId, ctx.user.id))).limit(1);
    if (organization.length === 0) throw new TRPCError({ code: "FORBIDDEN", message: "You can only publish tryouts for squads owned by your organization." });
    await db.insert(tryouts).values({ ...input, createdByUserId: ctx.user.id });
    return { success: true as const };
  }),
  openTryouts: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(tryouts).where(eq(tryouts.isOpen, true)).orderBy(desc(tryouts.createdAt));
  }),
  applyToTryout: protectedProcedure.input(z.object({ tryoutId: z.number().int().positive(), note: z.string().max(2000).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const player = await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, ctx.user.id)).limit(1);
    if (player.length === 0) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Create your player profile before applying to a tryout." });
    const tryout = await db.select({ title: tryouts.title, organizationId: squads.organizationId }).from(tryouts).innerJoin(squads, eq(tryouts.squadId, squads.id)).where(and(eq(tryouts.id, input.tryoutId), eq(tryouts.isOpen, true))).limit(1);
    if (!tryout[0]?.organizationId) throw new TRPCError({ code: "NOT_FOUND", message: "Open tryout not found." });
    await db.insert(tryoutApplications).values({ ...input, playerId: player[0].id });
    const owner = await db.select({ userId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, tryout[0].organizationId)).limit(1);
    if (owner[0]) await createNotification(db, { userId: owner[0].userId, type: "Tryout", title: "New tryout application", body: `A player applied to ${tryout[0].title}.`, href: "/dashboard/organizer" });
    return { success: true as const };
  }),
  tryoutApplications: protectedProcedure.input(z.object({ tryoutId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return [];
    const tryout = await db.select({ organizationId: squads.organizationId }).from(tryouts).innerJoin(squads, eq(tryouts.squadId, squads.id)).where(eq(tryouts.id, input.tryoutId)).limit(1);
    if (!tryout[0]?.organizationId) throw new TRPCError({ code: "NOT_FOUND", message: "Tryout not found." });
    await requireOrganizationOperator(db, tryout[0].organizationId, ctx.user.id);
    return db.select({ id: tryoutApplications.id, status: tryoutApplications.status, note: tryoutApplications.note, createdAt: tryoutApplications.createdAt, playerId: playerProfiles.id, displayName: playerProfiles.displayName, primaryRole: playerProfiles.primaryRole, district: playerProfiles.district, availability: playerProfiles.availability, kills: playerProfiles.kills, isUidVerified: playerProfiles.isUidVerified }).from(tryoutApplications).innerJoin(playerProfiles, eq(tryoutApplications.playerId, playerProfiles.id)).where(eq(tryoutApplications.tryoutId, input.tryoutId)).orderBy(desc(tryoutApplications.createdAt));
  }),
  reviewTryoutApplication: protectedProcedure.input(z.object({ applicationId: z.number().int().positive(), status: z.enum(["Shortlisted", "Accepted", "Declined"]), note: z.string().max(500).optional() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const application = await db.select({ tryoutTitle: tryouts.title, organizationId: squads.organizationId, targetUserId: playerProfiles.userId }).from(tryoutApplications).innerJoin(tryouts, eq(tryoutApplications.tryoutId, tryouts.id)).innerJoin(squads, eq(tryouts.squadId, squads.id)).innerJoin(playerProfiles, eq(tryoutApplications.playerId, playerProfiles.id)).where(eq(tryoutApplications.id, input.applicationId)).limit(1);
    if (!application[0]?.organizationId) throw new TRPCError({ code: "NOT_FOUND", message: "Tryout application not found." });
    await requireOrganizationOperator(db, application[0].organizationId, ctx.user.id);
    await db.update(tryoutApplications).set({ status: input.status }).where(eq(tryoutApplications.id, input.applicationId));
    await createNotification(db, { userId: application[0].targetUserId, type: "Tryout", title: `Tryout application ${input.status.toLowerCase()}`, body: `${application[0].tryoutTitle} application is now ${input.status.toLowerCase()}${input.note ? `: ${input.note}` : "."}`, href: "/tryouts" });
    return { success: true as const };
  }),
});
