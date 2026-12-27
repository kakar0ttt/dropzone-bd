import { and, count, desc, eq, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  organizationAccess,
  organizationInvitations,
  organizations,
  playerLegacies,
  playerProfiles,
  platformNotifications,
  screenshotEvidence,
  squadMemberships,
  squads,
  tournamentRegistrations,
  tournaments,
} from "../../drizzle/schema";
import { getDb } from "../db";
import { protectedProcedure, router } from "../_core/trpc";

export const accountRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

    const player = (await db.select({
      id: playerProfiles.id,
      displayName: playerProfiles.displayName,
      pubgUid: playerProfiles.pubgUid,
      primaryRole: playerProfiles.primaryRole,
      availability: playerProfiles.availability,
      district: playerProfiles.district,
      university: playerProfiles.university,
      bio: playerProfiles.bio,
      isUidVerified: playerProfiles.isUidVerified,
      isIdentityVerified: playerProfiles.isIdentityVerified,
      createdAt: playerProfiles.createdAt,
      updatedAt: playerProfiles.updatedAt,
    }).from(playerProfiles).where(eq(playerProfiles.userId, ctx.user.id)).limit(1))[0] ?? null;

    const [ownedOrganizations, grantedOrganizations, collaborationInvitations, notifications, evidence] = await Promise.all([
      db.select({ id: organizations.id, name: organizations.name, slug: organizations.slug, district: organizations.district, role: organizations.ownerUserId }).from(organizations).where(eq(organizations.ownerUserId, ctx.user.id)),
      db.select({ id: organizations.id, name: organizations.name, slug: organizations.slug, district: organizations.district, role: organizationAccess.accessRole }).from(organizationAccess).innerJoin(organizations, eq(organizationAccess.organizationId, organizations.id)).where(eq(organizationAccess.userId, ctx.user.id)),
      db.select({ id: organizationInvitations.id, organizationName: organizations.name, organizationSlug: organizations.slug, accessRole: organizationInvitations.accessRole, status: organizationInvitations.status, createdAt: organizationInvitations.createdAt }).from(organizationInvitations).innerJoin(organizations, eq(organizationInvitations.organizationId, organizations.id)).where(eq(organizationInvitations.invitedUserId, ctx.user.id)).orderBy(desc(organizationInvitations.createdAt)).limit(8),
      db.select({ id: platformNotifications.id, type: platformNotifications.type, title: platformNotifications.title, body: platformNotifications.body, href: platformNotifications.href, isRead: platformNotifications.isRead, createdAt: platformNotifications.createdAt }).from(platformNotifications).where(eq(platformNotifications.userId, ctx.user.id)).orderBy(desc(platformNotifications.createdAt)).limit(6),
      player ? db.select({ id: screenshotEvidence.id, status: screenshotEvidence.extractionStatus, evidenceType: screenshotEvidence.evidenceType, matchLabel: screenshotEvidence.matchLabel, createdAt: screenshotEvidence.createdAt }).from(screenshotEvidence).where(eq(screenshotEvidence.playerId, player.id)).orderBy(desc(screenshotEvidence.createdAt)).limit(8) : Promise.resolve([]),
    ]);

    const organizationMap = new Map<number, { id: number; name: string; slug: string; district: string | null; role: string }>();
    grantedOrganizations.forEach(organization => organizationMap.set(organization.id, { ...organization, role: organization.role }));
    ownedOrganizations.forEach(organization => organizationMap.set(organization.id, { ...organization, role: "Owner" }));

    const memberships = player ? await db.select({
      squadId: squads.id,
      squadName: squads.name,
      squadSlug: squads.slug,
      squadTag: squads.tag,
      squadDistrict: squads.district,
      squadActive: squads.isActive,
      accessRole: squadMemberships.accessRole,
      competitionRole: squadMemberships.competitionRole,
      designation: squadMemberships.designation,
      status: squadMemberships.status,
      joinedAt: squadMemberships.joinedAt,
    }).from(squadMemberships).innerJoin(squads, eq(squadMemberships.squadId, squads.id)).where(eq(squadMemberships.playerId, player.id)).orderBy(desc(squadMemberships.joinedAt)) : [];

    const squadIds = memberships.map(membership => membership.squadId);
    const registrations = squadIds.length ? await db.select({
      registrationId: tournamentRegistrations.id,
      tournamentId: tournaments.id,
      tournamentTitle: tournaments.title,
      tournamentSlug: tournaments.slug,
      tournamentStatus: tournaments.status,
      tournamentStartsAt: tournaments.startsAt,
      squadId: squads.id,
      squadName: squads.name,
      squadTag: squads.tag,
      registrationStatus: tournamentRegistrations.status,
      assignedLobby: tournamentRegistrations.assignedLobby,
      registeredAt: tournamentRegistrations.registeredAt,
    }).from(tournamentRegistrations).innerJoin(tournaments, eq(tournamentRegistrations.tournamentId, tournaments.id)).innerJoin(squads, eq(tournamentRegistrations.squadId, squads.id)).where(inArray(tournamentRegistrations.squadId, squadIds)).orderBy(desc(tournamentRegistrations.registeredAt)).limit(10) : [];

    const legacy = player ? (await db.select({ status: playerLegacies.status, claimedAt: playerLegacies.claimedAt, verifiedAt: playerLegacies.verifiedAt }).from(playerLegacies).where(eq(playerLegacies.playerId, player.id)).limit(1))[0] ?? null : null;
    const [unreadNotificationCount, evidenceCount, registrationCount] = await Promise.all([
      db.select({ total: count() }).from(platformNotifications).where(and(eq(platformNotifications.userId, ctx.user.id), eq(platformNotifications.isRead, false))),
      player ? db.select({ total: count() }).from(screenshotEvidence).where(eq(screenshotEvidence.playerId, player.id)) : Promise.resolve([{ total: 0 }]),
      squadIds.length ? db.select({ total: count() }).from(tournamentRegistrations).where(inArray(tournamentRegistrations.squadId, squadIds)) : Promise.resolve([{ total: 0 }]),
    ]);
    const pendingSquadInvitations = memberships.filter(membership => membership.status === "Pending").length;
    const activeSquads = memberships.filter(membership => membership.status === "Active").length;

    return {
      account: { name: ctx.user.name, email: ctx.user.email, role: ctx.user.role, createdAt: ctx.user.createdAt, lastSignedIn: ctx.user.lastSignedIn },
      player: player ? { ...player, legacy } : null,
      squads: memberships,
      registrations,
      organizations: Array.from(organizationMap.values()),
      collaborationInvitations,
      notifications,
      evidence,
      summary: { activeSquads, pendingSquadInvitations, unreadNotifications: unreadNotificationCount[0]?.total ?? 0, evidenceCount: evidenceCount[0]?.total ?? 0, registrationCount: registrationCount[0]?.total ?? 0 },
    };
  }),
});
