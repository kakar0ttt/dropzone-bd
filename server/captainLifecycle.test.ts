import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  accountPreferences,
  availabilityWindows,
  competitionSeasons,
  eventAnnouncements,
  eventTemplates,
  matchTeamResults,
  matches,
  moderationReports,
  mutationRateLimits,
  operationalAuditLogs,
  organizerVerificationRequests,
  organizationAccess,
  organizationInvitations,
  organizations,
  platformNotifications,
  playerProfiles,
  recruitmentListings,
  resultDisputes,
  rosterSubstitutionRequests,
  seasonStandings,
  seasonTournamentEntries,
  squadMemberships,
  squads,
  savedFollows,
  tournamentCheckIns,
  tournamentBracketEntries,
  tournamentRegistrations,
  tournamentStages,
  tournaments,
  tryoutApplications,
  tryouts,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import { appRouter } from "./routers";

type QaUser = typeof users.$inferSelect;

function contextFor(user: QaUser) {
  return { user, req: {} as never, res: {} as never };
}

async function deleteWhereIds<T>(ids: number[], remove: (ids: number[]) => Promise<T>) {
  if (ids.length) await remove(ids);
}

// This test deliberately creates and removes rows. Require an explicitly
// configured disposable database rather than failing ordinary local/CI tests.
describe.skipIf(!process.env.DATABASE_URL)("captain lifecycle router integration", () => {
  it("runs a disposable player-to-verified-result lifecycle through secured router procedures", async () => {
    const db = await getDb();
    if (!db) throw new Error("DATABASE_URL was set but a database connection could not be created.");

    const runId = `qa-captain-${Date.now()}`;
    const captainTag = `QA${runId.slice(-6)}`;
    const organizerTag = `QO${runId.slice(-6)}`;
    const openIds = [`${runId}-captain`, `${runId}-member`, `${runId}-organizer`, `${runId}-referee`, `${runId}-admin`];

    try {
      await db.insert(users).values([
        { openId: openIds[0], name: "QA Captain", email: `${runId}-captain@example.test`, loginMethod: "qa", role: "user" },
        { openId: openIds[1], name: "QA Member", email: `${runId}-member@example.test`, loginMethod: "qa", role: "user" },
        { openId: openIds[2], name: "QA Organizer", email: `${runId}-organizer@example.test`, loginMethod: "qa", role: "user" },
        { openId: openIds[3], name: "QA Referee", email: `${runId}-referee@example.test`, loginMethod: "qa", role: "user" },
        { openId: openIds[4], name: "QA Administrator", email: `${runId}-admin@example.test`, loginMethod: "qa", role: "admin" },
      ]);
      const qaUsers = await db.select().from(users).where(inArray(users.openId, openIds));
      const userByOpenId = (openId: string) => qaUsers.find((user) => user.openId === openId)!;
      const captain = userByOpenId(openIds[0]);
      const member = userByOpenId(openIds[1]);
      const organizer = userByOpenId(openIds[2]);
      const referee = userByOpenId(openIds[3]);
      const administrator = userByOpenId(openIds[4]);
      const captainCaller = appRouter.createCaller(contextFor(captain));
      const memberCaller = appRouter.createCaller(contextFor(member));
      const organizerCaller = appRouter.createCaller(contextFor(organizer));
      const refereeCaller = appRouter.createCaller(contextFor(referee));
      const administratorCaller = appRouter.createCaller(contextFor(administrator));
      const anonymousCaller = appRouter.createCaller({ user: null, req: {} as never, res: {} as never });

      await expect(anonymousCaller.account.overview()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(administratorCaller.playerEvidence.legacyStatus()).resolves.toEqual({ player: null, legacy: null, facebookConnectUrl: "/api/facebook/login" });

      await captainCaller.workflow.createPlayerProfile({ displayName: "QA Captain", pubgUid: `${runId}-UID-01`, primaryRole: "IGL", district: "Dhaka" });
      await memberCaller.workflow.createPlayerProfile({ displayName: "QA Member", pubgUid: `${runId}-UID-02`, primaryRole: "Slayer", district: "Dhaka" });
      const captainProfile = (await db.select().from(playerProfiles).where(eq(playerProfiles.userId, captain.id)).limit(1))[0]!;
      const memberProfile = (await db.select().from(playerProfiles).where(eq(playerProfiles.userId, member.id)).limit(1))[0]!;
      await db.insert(platformNotifications).values({ userId: member.id, type: "System", title: `${runId} member-only notice`, body: "Recipient-isolation assertion.", href: "/notifications" });
      const memberOnlyNotification = (await db.select().from(platformNotifications).where(eq(platformNotifications.userId, member.id)).limit(1))[0]!;
      await expect(captainCaller.notifications.mine({ limit: 50 })).resolves.toMatchObject({ notifications: expect.not.arrayContaining([expect.objectContaining({ title: `${runId} member-only notice` })]) });
      await expect(captainCaller.notifications.markRead({ notificationId: memberOnlyNotification.id })).resolves.toMatchObject({ success: true });
      await expect(db.select({ isRead: platformNotifications.isRead }).from(platformNotifications).where(eq(platformNotifications.id, memberOnlyNotification.id)).limit(1)).resolves.toEqual([{ isRead: false }]);
      await expect(memberCaller.account.overview()).resolves.toMatchObject({ account: { email: `${runId}-member@example.test` }, player: { id: memberProfile.id, displayName: "QA Member" }, summary: { unreadNotifications: 1, evidenceCount: 0, registrationCount: 0 }, notifications: expect.arrayContaining([expect.objectContaining({ title: `${runId} member-only notice` })]) });
      await expect(captainCaller.account.overview()).resolves.toMatchObject({ account: { email: `${runId}-captain@example.test` }, player: { id: captainProfile.id, displayName: "QA Captain" }, summary: { unreadNotifications: 0, evidenceCount: 0, registrationCount: 0 }, notifications: expect.not.arrayContaining([expect.objectContaining({ title: `${runId} member-only notice` })]) });
      await captainCaller.accountExtras.updatePreferences({ notifySquadUpdates: false, notifyTournamentUpdates: true, notifyTryoutUpdates: false, notifyOrganizationUpdates: true, onboardingDismissed: true });
      await expect(captainCaller.accountExtras.preferences()).resolves.toMatchObject({ notifySquadUpdates: false, notifyTournamentUpdates: true, notifyTryoutUpdates: false, notifyOrganizationUpdates: true, onboardingDismissed: true });
      await captainCaller.accountExtras.updatePlayerProfile({ displayName: "QA Captain", primaryRole: "IGL", availability: "Free Agent", district: "Dhaka", university: "QA University", bio: "QA profile biography must be preserved through account settings." });
      await expect(captainCaller.account.overview()).resolves.toMatchObject({ player: { id: captainProfile.id, bio: "QA profile biography must be preserved through account settings.", university: "QA University" } });
      await expect(captainCaller.accountExtras.toggleFollow({ entityType: "Player", entityId: memberProfile.id })).resolves.toEqual({ following: true });
      await expect(captainCaller.accountExtras.follows()).resolves.toContainEqual(expect.objectContaining({ entityType: "Player", entityId: memberProfile.id, target: expect.objectContaining({ title: "QA Member", href: `/players/${memberProfile.id}` }) }));
      await expect(memberCaller.accountExtras.follows()).resolves.toEqual([]);
      await expect(captainCaller.accountExtras.toggleFollow({ entityType: "Player", entityId: memberProfile.id })).resolves.toEqual({ following: false });
      await expect(captainCaller.publicData.playerDetail({ id: captainProfile.id })).resolves.toMatchObject({ id: captainProfile.id, displayName: "QA Captain", primaryRole: "IGL", district: "Dhaka", squads: [] });

      const squadResult = await captainCaller.tournamentOps.createCaptainSquad({ name: `${runId} Squad`, slug: `${runId}-squad`, tag: captainTag, district: "Dhaka" });
      const publicSquad = await captainCaller.publicData.squadDetail({ slug: `${runId}-squad` });
      expect(publicSquad).toMatchObject({ id: squadResult.squadId, name: `${runId} Squad`, tag: captainTag, district: "Dhaka", roster: [{ id: captainProfile.id, displayName: "QA Captain", accessRole: "Captain" }] });
      await expect(captainCaller.publicData.search({ query: "QA Captain", limit: 6 })).resolves.toContainEqual(expect.objectContaining({ id: captainProfile.id, type: "Player", title: "QA Captain", context: `Squad · ${captainTag} ${runId} Squad`, details: "Overall rank pending · IGL · Dhaka", href: `/players/${captainProfile.id}` }));
      await expect(captainCaller.publicData.search({ query: runId, limit: 6 })).resolves.toContainEqual(expect.objectContaining({ id: squadResult.squadId, type: "Squad", title: `${runId} Squad`, context: `Tag · ${captainTag}`, href: `/teams/${runId}-squad` }));
      await expect(captainCaller.tournamentOps.createCaptainSquad({ name: `${runId} Squad`, slug: `${runId}-duplicate`, tag: captainTag.toLowerCase(), district: "Dhaka" })).rejects.toMatchObject({ code: "CONFLICT" });
      await captainCaller.tournamentOps.inviteSquadMember({ squadId: squadResult.squadId, playerId: memberProfile.id, competitionRole: "Slayer", accessRole: "Player" });
      await expect(memberCaller.tournamentOps.respondToSquadInvite({ squadId: squadResult.squadId, accept: true })).resolves.toMatchObject({ status: "Active" });

      await organizerCaller.organizer.createOrganization({ name: `${runId} Organization`, slug: `${runId}-org`, district: "Dhaka", description: "Disposable automated QA organization." });
      const organization = (await db.select().from(organizations).where(eq(organizations.ownerUserId, organizer.id)).limit(1))[0]!;
      await expect(administratorCaller.organizer.operationsContext()).resolves.toMatchObject({ organizations: expect.arrayContaining([expect.objectContaining({ id: organization.id, role: "Admin" })]) });
      await expect(captainCaller.operationsEnhancements.templates.create({ organizationId: organization.id, name: `${runId} Unauthorized template`, format: "Scrim", maxSquads: 16, mapRotation: ["Erangel"], killPointValue: 1, compensationPointValue: 0 })).rejects.toMatchObject({ code: "FORBIDDEN" });
      const templateResult = await organizerCaller.operationsEnhancements.templates.create({ organizationId: organization.id, name: `${runId} Weekly template`, format: "Scrim", maxSquads: 16, mapRotation: ["Erangel", "Miramar"], killPointValue: 1, compensationPointValue: 0, eligibilityRules: "QA template eligibility", evidencePolicy: "QA template evidence policy" });
      await expect(organizerCaller.operationsEnhancements.templates.list({ organizationId: organization.id })).resolves.toContainEqual(expect.objectContaining({ id: templateResult.templateId, name: `${runId} Weekly template`, mapRotation: ["Erangel", "Miramar"] }));
      const templateEvent = await organizerCaller.operationsEnhancements.templates.createFromTemplate({ templateId: templateResult.templateId, title: `${runId} Template Draft`, slug: `${runId}-template-draft` });
      await expect(captainCaller.publicData.tournamentDetail({ slug: `${runId}-template-draft` })).resolves.toBeNull();
      await expect(db.select({ id: tournaments.id, status: tournaments.status }).from(tournaments).where(eq(tournaments.id, templateEvent.tournamentId)).limit(1)).resolves.toEqual([{ id: templateEvent.tournamentId, status: "Draft" }]);
      await organizerCaller.organizer.createSquad({ organizationId: organization.id, name: `${runId} Org Squad`, slug: `${runId}-org-squad`, tag: organizerTag, district: "Dhaka" });
      await expect(organizerCaller.organizer.createSquad({ organizationId: organization.id, name: `${runId} Org Squad`, slug: `${runId}-org-squad-duplicate`, tag: organizerTag.toLowerCase(), district: "Dhaka" })).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(captainCaller.organizer.inviteCollaborator({ organizationId: organization.id, userId: member.id, accessRole: "Organizer", note: "Unauthorized QA invitation" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await organizerCaller.organizer.inviteCollaborator({ organizationId: organization.id, userId: member.id, accessRole: "Organizer", note: "QA collaboration invitation" });
      await expect(memberCaller.organizer.myCollaborationInvitations()).resolves.toContainEqual(expect.objectContaining({ organizationId: organization.id, accessRole: "Organizer", status: "Pending" }));
      const collaborationInvite = (await db.select().from(organizationInvitations).where(and(eq(organizationInvitations.organizationId, organization.id), eq(organizationInvitations.invitedUserId, member.id))).limit(1))[0]!;
      await expect(memberCaller.organizer.respondToCollaborationInvitation({ invitationId: collaborationInvite.id, accept: true })).resolves.toMatchObject({ status: "Accepted" });
      await expect(db.select().from(organizationAccess).where(and(eq(organizationAccess.organizationId, organization.id), eq(organizationAccess.userId, member.id))).limit(1)).resolves.toHaveLength(1);
      await expect(captainCaller.notifications.custom.recipients({ organizationId: organization.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(organizerCaller.notifications.custom.recipients({ organizationId: organization.id })).resolves.toEqual(expect.arrayContaining([
        expect.objectContaining({ id: organizer.id, role: "Owner" }),
        expect.objectContaining({ id: member.id, role: "Organizer" }),
      ]));
      await expect(organizerCaller.notifications.custom.send({ organizationId: organization.id, recipientUserId: captain.id, title: "Unauthorized recipient", body: "This message must not be sent outside the organization.", href: "/notifications" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(organizerCaller.notifications.custom.send({ organizationId: organization.id, recipientUserId: member.id, title: "Unsafe destination", body: "This message must reject an external protocol-relative destination.", href: "//example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await organizerCaller.notifications.custom.send({ organizationId: organization.id, recipientUserId: member.id, title: `${runId} private staff note`, body: "QA custom notification validates private organization-scoped delivery.", href: "/operations" });
      await expect(memberCaller.notifications.mine({ limit: 50 })).resolves.toMatchObject({ notifications: expect.arrayContaining([expect.objectContaining({ title: `${runId} private staff note`, href: "/operations" })]) });
      await expect(captainCaller.notifications.mine({ limit: 50 })).resolves.toMatchObject({ notifications: expect.not.arrayContaining([expect.objectContaining({ title: `${runId} private staff note` })]) });
      const organizationSquad = (await db.select().from(squads).where(eq(squads.organizationId, organization.id)).limit(1))[0]!;
      await organizerCaller.organizer.createTryout({ squadId: organizationSquad.id, title: `${runId} IGL Tryout`, description: "Disposable QA listing for a verified IGL application flow.", requiredRole: "IGL", district: "Dhaka", minVerifiedMatches: 0 });
      const tryout = (await db.select().from(tryouts).where(eq(tryouts.squadId, organizationSquad.id)).limit(1))[0]!;
      await expect(memberCaller.organizer.applyToTryout({ tryoutId: tryout.id, note: "QA player application" })).resolves.toMatchObject({ success: true });
      const application = (await db.select().from(tryoutApplications).where(eq(tryoutApplications.tryoutId, tryout.id)).limit(1))[0]!;
      await expect(organizerCaller.organizer.tryoutApplications({ tryoutId: tryout.id })).resolves.toContainEqual(expect.objectContaining({ id: application.id, displayName: "QA Member", status: "Applied" }));
      await expect(captainCaller.organizer.reviewTryoutApplication({ applicationId: application.id, status: "Declined", note: "Unauthorized QA review" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await organizerCaller.organizer.reviewTryoutApplication({ applicationId: application.id, status: "Shortlisted", note: "QA shortlist" });
      await expect(memberCaller.notifications.mine({ limit: 50 })).resolves.toMatchObject({ notifications: expect.arrayContaining([expect.objectContaining({ type: "Tryout", title: "Tryout application shortlisted" })]) });
      await organizerCaller.organizer.createTournament({
        organizationId: organization.id,
        title: `${runId} Open`,
        slug: `${runId}-open`,
        format: "Scrim",
        mapRotation: ["Erangel"],
        killPointValue: 1,
        compensationPointValue: 0,
        evidencePolicy: "QA evidence policy",
        eligibilityRules: "QA eligibility rules",
      });
      const tournament = (await db.select().from(tournaments).where(eq(tournaments.slug, `${runId}-open`)).limit(1))[0]!;
      await expect(captainCaller.publicData.tournamentDetail({ slug: tournament.slug })).resolves.toBeNull();
      await expect(captainCaller.publicData.tournamentOperations({ slug: tournament.slug })).resolves.toBeNull();
      await db.update(tournaments).set({ status: "Registration Open" }).where(eq(tournaments.id, tournament.id));

      await expect(captainCaller.tournamentOps.registerSquad({ tournamentId: tournament.id, squadId: squadResult.squadId })).resolves.toMatchObject({ success: true });
      await expect(captainCaller.account.overview()).resolves.toMatchObject({ summary: { activeSquads: 1, registrationCount: 1 }, squads: expect.arrayContaining([expect.objectContaining({ squadId: squadResult.squadId, squadName: `${runId} Squad`, accessRole: "Captain" })]), registrations: expect.arrayContaining([expect.objectContaining({ tournamentId: tournament.id, squadId: squadResult.squadId, registrationStatus: "Pending" })]) });
      const registration = (await db.select().from(tournamentRegistrations).where(and(eq(tournamentRegistrations.tournamentId, tournament.id), eq(tournamentRegistrations.squadId, squadResult.squadId))).limit(1))[0]!;
      await organizerCaller.tournamentOps.reviewRegistration({ registrationId: registration.id, status: "Approved", assignedLobby: "QA-ALPHA", reviewNote: "QA registration review approved the roster." });
      await expect(organizerCaller.operationsEnhancements.audit.list({ organizationId: organization.id, limit: 30 })).resolves.toContainEqual(expect.objectContaining({ action: "marked-approved", entityType: "TournamentRegistration" }));

      await organizerCaller.workflow.createMatch({ tournamentId: tournament.id, matchNumber: 1, mapName: "Erangel" });
      const match = (await db.select().from(matches).where(eq(matches.tournamentId, tournament.id)).limit(1))[0]!;
      await db.update(matches).set({ status: "Check-in Open" }).where(eq(matches.id, match.id));
      await expect(captainCaller.tournamentOps.checkIn({ tournamentId: tournament.id, squadId: squadResult.squadId })).resolves.toMatchObject({ status: "Ready" });
      await expect(captainCaller.tournamentOps.checkInBoard({ tournamentId: tournament.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(captainCaller.tournamentOps.setCheckInStatus({ tournamentId: tournament.id, squadId: squadResult.squadId, status: "Late", note: "Unauthorized QA status" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(organizerCaller.tournamentOps.checkInBoard({ tournamentId: tournament.id })).resolves.toContainEqual(expect.objectContaining({ squadId: squadResult.squadId, checkIn: expect.objectContaining({ status: "Ready" }) }));
      await organizerCaller.tournamentOps.updateRoomCredentials({ matchId: match.id, lobbyCode: "QA-ALPHA", roomId: "QA-ROOM-001", password: "qa-secret-001" });
      await expect(captainCaller.tournamentOps.roomCredentials({ matchId: match.id, squadId: squadResult.squadId })).resolves.toMatchObject({ roomId: "QA-ROOM-001", password: "qa-secret-001", assignedLobby: "QA-ALPHA" });
      await expect(captainCaller.notifications.mine({ limit: 50 })).resolves.toMatchObject({ notifications: expect.arrayContaining([expect.objectContaining({ type: "Room", title: "Room credentials released" })]) });

      const result = await captainCaller.workflow.submitResult({ matchId: match.id, squadId: squadResult.squadId, placement: 1, eliminations: 6, compensationPoints: 0, penaltyPoints: 0 });
      expect(result.totalPoints).toBe(21);
      const storedResult = (await db.select().from(matchTeamResults).where(and(eq(matchTeamResults.matchId, match.id), eq(matchTeamResults.squadId, squadResult.squadId))).limit(1))[0]!;
      await captainCaller.workflow.contestResult({ resultId: storedResult.id, reason: "QA dispute validates captain ownership and referee review.", evidenceUrl: "https://example.test/qa-evidence" });
      await organizerCaller.organizer.inviteCollaborator({ organizationId: organization.id, userId: referee.id, accessRole: "Referee", note: "QA referee invitation" });
      const invitation = (await refereeCaller.organizer.myCollaborationInvitations()).find(item => item.organizationId === organization.id && item.status === "Pending");
      expect(invitation).toBeDefined();
      await refereeCaller.organizer.respondToCollaborationInvitation({ invitationId: invitation!.id, accept: true });
      await refereeCaller.workflow.reviewResult({ resultId: storedResult.id, nextStatus: "Under Review", reviewNote: "QA referee review started." });
      await refereeCaller.workflow.reviewResult({ resultId: storedResult.id, nextStatus: "Verified", reviewNote: "QA referee verified the isolated result." });
      const verifiedResult = (await db.select().from(matchTeamResults).where(eq(matchTeamResults.id, storedResult.id)).limit(1))[0]!;
      expect(verifiedResult.resultStatus).toBe("Verified");
      const privateReport = await captainCaller.operationsEnhancements.moderation.submit({ subjectType: "Player", subjectId: memberProfile.id, category: "Roster", reason: "QA private moderation report validates administrator-only review and reporter visibility." });
      await expect(memberCaller.operationsEnhancements.moderation.queue()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(administratorCaller.operationsEnhancements.moderation.queue()).resolves.toContainEqual(expect.objectContaining({ id: privateReport.reportId, subjectType: "Player", subjectId: memberProfile.id, category: "Roster", status: "Open" }));
      await administratorCaller.operationsEnhancements.moderation.review({ reportId: privateReport.reportId, status: "Resolved", note: "QA review completed." });
      await expect(captainCaller.operationsEnhancements.moderation.mine()).resolves.toContainEqual(expect.objectContaining({ id: privateReport.reportId, status: "Resolved", reviewerNote: "QA review completed." }));
      await memberCaller.expansion.availability.upsert({ weekday: 5, startMinute: 1080, endMinute: 1320, isActive: true });
      await expect(memberCaller.expansion.availability.mine()).resolves.toContainEqual(expect.objectContaining({ weekday: 5, startMinute: 1080, endMinute: 1320, isActive: true }));
      const recruitment = await memberCaller.expansion.recruitment.create({ listingType: "LFT", headline: `${runId} IGL available`, details: "QA verified player is available for weekend competitive scrims.", desiredRoles: ["IGL"], district: "Dhaka" });
      await expect(captainCaller.expansion.recruitment.updateStatus({ id: recruitment.listingId, status: "Closed" })).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(captainCaller.expansion.public.recruitment({ type: "LFT", role: "IGL" })).resolves.toContainEqual(expect.objectContaining({ id: recruitment.listingId, playerId: memberProfile.id, headline: `${runId} IGL available` }));
      await expect(captainCaller.expansion.progression.createStage({ tournamentId: tournament.id, name: "Unauthorized stage", sequence: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
      const stage = await organizerCaller.expansion.progression.createStage({ tournamentId: tournament.id, name: "QA Grand Final", sequence: 1, description: "QA live progression stage." });
      const bracket = await organizerCaller.expansion.progression.saveEntry({ tournamentId: tournament.id, stageId: stage.stageId, sequence: 1, leftSquadId: squadResult.squadId, status: "Scheduled", note: "QA approved squad pairing." });
      await expect(captainCaller.expansion.public.progression({ slug: tournament.slug })).resolves.toMatchObject({ event: { slug: tournament.slug }, stages: [expect.objectContaining({ id: stage.stageId, entries: [expect.objectContaining({ id: bracket.entryId, leftSquad: { name: `${runId} Squad`, tag: captainTag } })] })] });
      await organizerCaller.expansion.announcements.publish({ tournamentId: tournament.id, audience: "Public", title: `${runId} schedule update`, body: "QA event announcement supplies a verified public match-day update." });
      await expect(captainCaller.expansion.public.announcements({ slug: tournament.slug })).resolves.toContainEqual(expect.objectContaining({ title: `${runId} schedule update`, audience: "Public" }));
      const substitution = await captainCaller.expansion.substitutions.request({ tournamentId: tournament.id, squadId: squadResult.squadId, outgoingPlayerId: captainProfile.id, incomingPlayerId: memberProfile.id, reason: "QA requested approved roster substitution for an unavailable player." });
      await expect(captainCaller.expansion.substitutions.review({ requestId: substitution.requestId, status: "Approved", note: "Unauthorized review" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await organizerCaller.expansion.substitutions.review({ requestId: substitution.requestId, status: "Approved", note: "QA organizer approved the substitution request." });
      const verification = await organizerCaller.expansion.verification.request({ organizationId: organization.id, reason: "QA organizer verification request demonstrates owner-originated identity review.", supportingUrl: "https://example.test/qa-verification" });
      await expect(memberCaller.expansion.verification.queue()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(administratorCaller.expansion.verification.queue()).resolves.toContainEqual(expect.objectContaining({ id: verification.requestId, organizationName: `${runId} Organization` }));
      await administratorCaller.expansion.verification.review({ requestId: verification.requestId, status: "Approved", note: "QA administrator verified this disposable organization." });
      const season = await administratorCaller.expansion.seasons.create({ name: `${runId} Season`, slug: `${runId}-season`, description: "QA season built only from a verified non-Draft tournament." });
      await administratorCaller.expansion.seasons.includeTournament({ seasonId: season.seasonId, tournamentId: tournament.id });
      await administratorCaller.expansion.seasons.recompute({ seasonId: season.seasonId });
      await administratorCaller.expansion.seasons.setStatus({ seasonId: season.seasonId, status: "Active" });
      await expect(captainCaller.expansion.public.seasonStandings({ slug: `${runId}-season` })).resolves.toMatchObject({ season: { id: season.seasonId }, standings: [expect.objectContaining({ squadName: `${runId} Squad`, verifiedMatches: 1, totalPoints: "21.00" })] });
      await expect(captainCaller.publicData.matchDetail({ id: match.id })).resolves.toMatchObject({ id: match.id, matchNumber: 1, mapName: "Erangel", verifiedResults: [{ squadId: squadResult.squadId, squadName: `${runId} Squad`, squadTag: captainTag, placement: 1, eliminations: 6, totalPoints: "21.00" }] });
      expect(await captainCaller.tournamentOps.captainWorkspace()).toMatchObject({ player: { id: captainProfile.id }, squads: [{ id: squadResult.squadId }] });
    } finally {
      const qaUsers = await db.select({ id: users.id }).from(users).where(inArray(users.openId, openIds));
      const userIds = qaUsers.map((user) => user.id);
      const profiles = userIds.length ? await db.select({ id: playerProfiles.id }).from(playerProfiles).where(inArray(playerProfiles.userId, userIds)) : [];
      const profileIds = profiles.map((profile) => profile.id);
      const organizationsForRun = userIds.length ? await db.select({ id: organizations.id }).from(organizations).where(inArray(organizations.ownerUserId, userIds)) : [];
      const organizationIds = organizationsForRun.map((organization) => organization.id);
      const qaSquads = profileIds.length ? await db.select({ id: squads.id }).from(squads).where(inArray(squads.captainPlayerId, profileIds)) : [];
      const organizationSquads = organizationIds.length ? await db.select({ id: squads.id }).from(squads).where(inArray(squads.organizationId, organizationIds)) : [];
      const squadIds = Array.from(new Set([...qaSquads, ...organizationSquads].map((squad) => squad.id)));
      const qaTournaments = organizationIds.length ? await db.select({ id: tournaments.id }).from(tournaments).where(inArray(tournaments.organizationId, organizationIds)) : [];
      const tournamentIds = qaTournaments.map((tournament) => tournament.id);
      const qaMatches = tournamentIds.length ? await db.select({ id: matches.id }).from(matches).where(inArray(matches.tournamentId, tournamentIds)) : [];
      const matchIds = qaMatches.map((match) => match.id);
      const qaResults = matchIds.length ? await db.select({ id: matchTeamResults.id }).from(matchTeamResults).where(inArray(matchTeamResults.matchId, matchIds)) : [];
      const resultIds = qaResults.map((result) => result.id);
      const qaTryouts = squadIds.length ? await db.select({ id: tryouts.id }).from(tryouts).where(inArray(tryouts.squadId, squadIds)) : [];
      const tryoutIds = qaTryouts.map((tryout) => tryout.id);
      const qaSeasons = userIds.length ? await db.select({ id: competitionSeasons.id }).from(competitionSeasons).where(inArray(competitionSeasons.createdByUserId, userIds)) : [];
      const seasonIds = qaSeasons.map((season) => season.id);
      const qaStages = tournamentIds.length ? await db.select({ id: tournamentStages.id }).from(tournamentStages).where(inArray(tournamentStages.tournamentId, tournamentIds)) : [];
      const stageIds = qaStages.map((stage) => stage.id);
      await deleteWhereIds(organizationIds, ids => db.delete(eventTemplates).where(inArray(eventTemplates.organizationId, ids)));
      await deleteWhereIds(organizationIds, ids => db.delete(organizerVerificationRequests).where(inArray(organizerVerificationRequests.organizationId, ids)));
      await deleteWhereIds(organizationIds, ids => db.delete(operationalAuditLogs).where(inArray(operationalAuditLogs.organizationId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(recruitmentListings).where(inArray(recruitmentListings.createdByUserId, ids)));
      await deleteWhereIds(profileIds, ids => db.delete(availabilityWindows).where(inArray(availabilityWindows.playerId, ids)));
      await deleteWhereIds(seasonIds, ids => db.delete(seasonStandings).where(inArray(seasonStandings.seasonId, ids)));
      await deleteWhereIds(seasonIds, ids => db.delete(seasonTournamentEntries).where(inArray(seasonTournamentEntries.seasonId, ids)));
      await deleteWhereIds(seasonIds, ids => db.delete(competitionSeasons).where(inArray(competitionSeasons.id, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(eventAnnouncements).where(inArray(eventAnnouncements.tournamentId, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(rosterSubstitutionRequests).where(inArray(rosterSubstitutionRequests.tournamentId, ids)));
      await deleteWhereIds(stageIds, ids => db.delete(tournamentBracketEntries).where(inArray(tournamentBracketEntries.stageId, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(tournamentStages).where(inArray(tournamentStages.tournamentId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(moderationReports).where(inArray(moderationReports.reporterUserId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(savedFollows).where(inArray(savedFollows.userId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(accountPreferences).where(inArray(accountPreferences.userId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(mutationRateLimits).where(inArray(mutationRateLimits.userId, ids)));
      await deleteWhereIds(resultIds, ids => db.delete(resultDisputes).where(inArray(resultDisputes.resultId, ids)));
      await deleteWhereIds(resultIds, ids => db.delete(matchTeamResults).where(inArray(matchTeamResults.id, ids)));
      await deleteWhereIds(tryoutIds, ids => db.delete(tryoutApplications).where(inArray(tryoutApplications.tryoutId, ids)));
      await deleteWhereIds(tryoutIds, ids => db.delete(tryouts).where(inArray(tryouts.id, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(tournamentCheckIns).where(inArray(tournamentCheckIns.tournamentId, ids)));
      await deleteWhereIds(matchIds, ids => db.delete(matches).where(inArray(matches.id, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(tournamentRegistrations).where(inArray(tournamentRegistrations.tournamentId, ids)));
      await deleteWhereIds(squadIds, ids => db.delete(squadMemberships).where(inArray(squadMemberships.squadId, ids)));
      await deleteWhereIds(squadIds, ids => db.delete(squads).where(inArray(squads.id, ids)));
      await deleteWhereIds(organizationIds, ids => db.delete(organizationInvitations).where(inArray(organizationInvitations.organizationId, ids)));
      await deleteWhereIds(organizationIds, ids => db.delete(organizationAccess).where(inArray(organizationAccess.organizationId, ids)));
      await deleteWhereIds(tournamentIds, ids => db.delete(tournaments).where(inArray(tournaments.id, ids)));
      await deleteWhereIds(organizationIds, ids => db.delete(organizations).where(inArray(organizations.id, ids)));
      await deleteWhereIds(profileIds, ids => db.delete(playerProfiles).where(inArray(playerProfiles.id, ids)));
      await deleteWhereIds(userIds, ids => db.delete(platformNotifications).where(inArray(platformNotifications.userId, ids)));
      await deleteWhereIds(userIds, ids => db.delete(users).where(inArray(users.id, ids)));
    }
  }, 30_000);
});
