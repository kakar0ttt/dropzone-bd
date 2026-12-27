import { and, count, desc, eq, inArray, isNotNull, like, ne, or } from "drizzle-orm";
import { z } from "zod";
import { matches, matchTeamResults, newsArticles, organizations, playerLegacies, playerMatchStats, playerProfiles, screenshotEvidence, squadMemberships, squads, tournamentCheckIns, tournamentRegistrations, tournaments, tryouts } from "../../drizzle/schema";
import { getDb } from "../db";
import { publicProcedure, router } from "../_core/trpc";
import { calculateEvidenceRankings } from "../../shared/playerRanking";

export const publicDataRouter = router({
  search: publicProcedure.input(z.object({ query: z.string().trim().min(1).max(80), limit: z.number().int().min(1).max(30).default(6) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    const term = `%${input.query.replace(/[\\%_]/g, "\\$&")}%`;
    const [players, activeSquads, events, openTryouts, articles, acceptedEvidence] = await Promise.all([
      db.select({ id: playerProfiles.id, displayName: playerProfiles.displayName, primaryRole: playerProfiles.primaryRole, district: playerProfiles.district, kills: playerProfiles.kills }).from(playerProfiles).where(like(playerProfiles.displayName, term)).limit(input.limit),
      db.select({ id: squads.id, name: squads.name, tag: squads.tag, slug: squads.slug, district: squads.district, organizationName: organizations.name }).from(squads).leftJoin(organizations, eq(squads.organizationId, organizations.id)).where(and(eq(squads.isActive, true), or(like(squads.name, term), like(squads.tag, term)))).limit(input.limit),
      db.select({ id: tournaments.id, title: tournaments.title, slug: tournaments.slug, format: tournaments.format, status: tournaments.status, scrimTier: tournaments.scrimTier, startsAt: tournaments.startsAt, organizationName: organizations.name }).from(tournaments).leftJoin(organizations, eq(tournaments.organizationId, organizations.id)).where(and(ne(tournaments.status, "Draft"), like(tournaments.title, term))).limit(input.limit),
      db.select({ id: tryouts.id, title: tryouts.title, requiredRole: tryouts.requiredRole, district: tryouts.district, squadName: squads.name, squadTag: squads.tag }).from(tryouts).innerJoin(squads, eq(tryouts.squadId, squads.id)).where(and(eq(tryouts.isOpen, true), like(tryouts.title, term))).limit(input.limit),
      db.select({ id: newsArticles.id, title: newsArticles.title, category: newsArticles.category, summary: newsArticles.summary }).from(newsArticles).where(and(isNotNull(newsArticles.publishedAt), like(newsArticles.title, term))).limit(input.limit),
      db.select({ playerId: screenshotEvidence.playerId, playerName: playerProfiles.displayName, status: screenshotEvidence.extractionStatus, kills: screenshotEvidence.extractedKills, damage: screenshotEvidence.extractedDamage, assists: screenshotEvidence.extractedAssists, placement: screenshotEvidence.extractedPlacement, survivalSeconds: screenshotEvidence.extractedSurvivalSeconds }).from(screenshotEvidence).leftJoin(playerProfiles, eq(screenshotEvidence.playerId, playerProfiles.id)).leftJoin(playerLegacies, eq(screenshotEvidence.playerId, playerLegacies.playerId)).where(and(eq(screenshotEvidence.extractionStatus, "Accepted"), inArray(playerLegacies.status, ["Claimed", "Verified"])))
    ]);
    const rankings = calculateEvidenceRankings(acceptedEvidence.map(row => ({ playerId: row.playerId, playerName: row.playerName ?? "Unknown player", status: row.status, kills: row.kills, damage: row.damage, assists: row.assists, placement: row.placement, survivalSeconds: row.survivalSeconds })));
    const rankByPlayerId = new Map(rankings.map(item => [item.playerId, item.rank]));
    const playerIds = players.map(player => player.id);
    const memberships = playerIds.length ? await db.select({ playerId: squadMemberships.playerId, squadName: squads.name, squadTag: squads.tag, squadSlug: squads.slug }).from(squadMemberships).innerJoin(squads, eq(squadMemberships.squadId, squads.id)).where(and(inArray(squadMemberships.playerId, playerIds), eq(squadMemberships.status, "Active"), eq(squads.isActive, true))).orderBy(desc(squadMemberships.joinedAt)) : [];
    const squadByPlayerId = new Map<number, { squadName: string; squadTag: string; squadSlug: string }>();
    memberships.forEach(membership => { if (!squadByPlayerId.has(membership.playerId)) squadByPlayerId.set(membership.playerId, membership); });
    const searchResults = [
      ...players.map(player => { const squad = squadByPlayerId.get(player.id); const rank = rankByPlayerId.get(player.id); return { id: player.id, type: "Player" as const, title: player.displayName, context: squad ? `Squad · ${squad.squadTag} ${squad.squadName}` : "Squad · Free Agent", details: `Overall rank ${rank ? `#${rank}` : "pending"} · ${player.primaryRole} · ${player.district ?? "Bangladesh"}`, href: `/players/${player.id}`, priority: 0 }; }),
      ...activeSquads.map(squad => ({ id: squad.id, type: "Squad" as const, title: squad.name, context: `Tag · ${squad.tag}`, details: `${squad.district ?? "Bangladesh"} · ${squad.organizationName ?? "Independent squad"}`, href: `/teams/${squad.slug}`, priority: 1 })),
      ...events.map(event => ({ id: event.id, type: event.format === "Scrim" ? "Scrim" as const : "Tournament" as const, title: event.title, context: `${event.format === "Scrim" ? (event.scrimTier ?? "Scrim") : event.format} · ${event.status}`, details: `${event.organizationName ?? "Independent organizer"}${event.startsAt ? ` · ${new Date(event.startsAt).toLocaleDateString()}` : ""}`, href: event.format === "Scrim" ? `/scrims/${event.slug}` : `/tournaments/${event.slug}`, priority: 2 })),
      ...openTryouts.map(tryout => ({ id: tryout.id, type: "Tryout" as const, title: tryout.title, context: `Squad · ${tryout.squadTag} ${tryout.squadName}`, details: `${tryout.requiredRole} · ${tryout.district ?? "Bangladesh"}`, href: "/tryouts", priority: 3 })),
      ...articles.map(article => ({ id: article.id, type: "Update" as const, title: article.title, context: `Community update · ${article.category}`, details: article.summary.slice(0, 110), href: "/news", priority: 4 })),
    ];
    const normalizedQuery = input.query.toLocaleLowerCase();
    return searchResults.sort((a, b) => (a.title.toLocaleLowerCase() === normalizedQuery ? -1 : b.title.toLocaleLowerCase() === normalizedQuery ? 1 : a.priority - b.priority) || a.title.localeCompare(b.title)).slice(0, input.limit);
  }),
  players: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(40), role: z.enum(["IGL", "Slayer", "Support", "Scout", "Flex"]).optional(), district: z.string().trim().min(1).max(80).optional(), availability: z.enum(["Free Agent", "Signed", "Inactive"]).optional() }).default({ limit: 40 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select({ id: playerProfiles.id, displayName: playerProfiles.displayName, bio: playerProfiles.bio, primaryRole: playerProfiles.primaryRole, availability: playerProfiles.availability, district: playerProfiles.district, university: playerProfiles.university, avatarUrl: playerProfiles.avatarUrl, isUidVerified: playerProfiles.isUidVerified, isIdentityVerified: playerProfiles.isIdentityVerified, kills: playerProfiles.kills, damage: playerProfiles.damage, assists: playerProfiles.assists, kdRatio: playerProfiles.kdRatio, survivalRate: playerProfiles.survivalRate }).from(playerProfiles).where(and(input.role ? eq(playerProfiles.primaryRole, input.role) : undefined, input.district ? eq(playerProfiles.district, input.district) : undefined, input.availability ? eq(playerProfiles.availability, input.availability) : undefined)).orderBy(desc(playerProfiles.kills)).limit(input.limit);
  }),
  playerMatchHistory: publicProcedure.input(z.object({ playerId: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select({ matchId: matches.id, matchNumber: matches.matchNumber, mapName: matches.mapName, scheduledAt: matches.scheduledAt, tournamentTitle: tournaments.title, tournamentSlug: tournaments.slug, squadName: squads.name, squadSlug: squads.slug, kills: playerMatchStats.kills, damage: playerMatchStats.damage, assists: playerMatchStats.assists }).from(playerMatchStats).innerJoin(matches, eq(playerMatchStats.matchId, matches.id)).innerJoin(tournaments, eq(matches.tournamentId, tournaments.id)).innerJoin(squads, eq(playerMatchStats.squadId, squads.id)).where(and(eq(playerMatchStats.playerId, input.playerId), eq(playerMatchStats.isVerified, true), ne(tournaments.status, "Draft"))).orderBy(desc(matches.scheduledAt)).limit(50);
  }),
  playerDetail: publicProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const player = await db.select({ id: playerProfiles.id, displayName: playerProfiles.displayName, bio: playerProfiles.bio, primaryRole: playerProfiles.primaryRole, availability: playerProfiles.availability, district: playerProfiles.district, university: playerProfiles.university, avatarUrl: playerProfiles.avatarUrl, isUidVerified: playerProfiles.isUidVerified, isIdentityVerified: playerProfiles.isIdentityVerified, kills: playerProfiles.kills, damage: playerProfiles.damage, assists: playerProfiles.assists, kdRatio: playerProfiles.kdRatio, survivalRate: playerProfiles.survivalRate }).from(playerProfiles).where(eq(playerProfiles.id, input.id)).limit(1);
    if (!player[0]) return null;
    const squadsForPlayer = await db.select({ id: squads.id, name: squads.name, slug: squads.slug, tag: squads.tag, accessRole: squadMemberships.accessRole, competitionRole: squadMemberships.competitionRole, designation: squadMemberships.designation }).from(squadMemberships).innerJoin(squads, eq(squads.id, squadMemberships.squadId)).where(and(eq(squadMemberships.playerId, player[0].id), eq(squadMemberships.status, "Active"), eq(squads.isActive, true))).orderBy(desc(squadMemberships.joinedAt));
    return { ...player[0], squads: squadsForPlayer };
  }),
  squads: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(40), district: z.string().trim().min(1).max(80).optional() }).default({ limit: 40 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(squads).where(and(eq(squads.isActive, true), input.district ? eq(squads.district, input.district) : undefined)).orderBy(desc(squads.createdAt)).limit(input.limit);
  }),
  squadComparison: publicProcedure.input(z.object({ leftSlug: z.string().min(1).max(160), rightSlug: z.string().min(1).max(160) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    if (input.leftSlug === input.rightSlug) throw new Error("Select two different squads to compare.");
    const squadsToCompare = await db.select({ id: squads.id, name: squads.name, tag: squads.tag, slug: squads.slug, district: squads.district }).from(squads).where(and(inArray(squads.slug, [input.leftSlug, input.rightSlug]), eq(squads.isActive, true)));
    if (squadsToCompare.length !== 2) return null;
    const ids = squadsToCompare.map((squad) => squad.id);
    const [roster, results] = await Promise.all([
      db.select({ squadId: squadMemberships.squadId }).from(squadMemberships).where(and(inArray(squadMemberships.squadId, ids), eq(squadMemberships.status, "Active"))),
      db.select({ squadId: matchTeamResults.squadId, placement: matchTeamResults.placement, eliminations: matchTeamResults.eliminations, totalPoints: matchTeamResults.totalPoints }).from(matchTeamResults).innerJoin(matches, eq(matchTeamResults.matchId, matches.id)).innerJoin(tournaments, eq(matches.tournamentId, tournaments.id)).where(and(inArray(matchTeamResults.squadId, ids), eq(matchTeamResults.resultStatus, "Verified"), ne(tournaments.status, "Draft"))),
    ]);
    const summary = (squad: typeof squadsToCompare[number]) => {
      const squadResults = results.filter((result) => result.squadId === squad.id);
      const totalPlacement = squadResults.reduce((total, result) => total + result.placement, 0);
      return { ...squad, activeRoster: roster.filter((member) => member.squadId === squad.id).length, verifiedMatches: squadResults.length, totalEliminations: squadResults.reduce((total, result) => total + result.eliminations, 0), totalPoints: squadResults.reduce((total, result) => total + Number(result.totalPoints), 0), averagePlacement: squadResults.length ? Number((totalPlacement / squadResults.length).toFixed(2)) : null };
    };
    return { left: summary(squadsToCompare.find((squad) => squad.slug === input.leftSlug)!), right: summary(squadsToCompare.find((squad) => squad.slug === input.rightSlug)!) };
  }),
  squadDetail: publicProcedure.input(z.object({ slug: z.string().min(1).max(200) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const squad = await db.select().from(squads).where(and(eq(squads.slug, input.slug), eq(squads.isActive, true))).limit(1);
    if (!squad[0]) return null;
    const organization = squad[0].organizationId ? await db.select({ name: organizations.name, isVerified: organizations.isVerified }).from(organizations).where(eq(organizations.id, squad[0].organizationId)).limit(1) : [];
    const roster = await db.select({ id: playerProfiles.id, displayName: playerProfiles.displayName, primaryRole: playerProfiles.primaryRole, availability: playerProfiles.availability, accessRole: squadMemberships.accessRole, competitionRole: squadMemberships.competitionRole, designation: squadMemberships.designation }).from(squadMemberships).innerJoin(playerProfiles, eq(playerProfiles.id, squadMemberships.playerId)).where(and(eq(squadMemberships.squadId, squad[0].id), eq(squadMemberships.status, "Active"))).orderBy(squadMemberships.joinedAt);
    const registrationCount = await db.select({ count: count() }).from(tournamentRegistrations).where(and(eq(tournamentRegistrations.squadId, squad[0].id), eq(tournamentRegistrations.status, "Approved")));
    return { ...squad[0], organizationName: organization[0]?.name ?? null, organizationVerified: organization[0]?.isVerified ?? false, roster, approvedRegistrations: registrationCount[0]?.count ?? 0 };
  }),
  tournaments: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(40) }).default({ limit: 40 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(tournaments).where(ne(tournaments.status, "Draft")).orderBy(desc(tournaments.createdAt)).limit(input.limit);
  }),
  tournamentDetail: publicProcedure.input(z.object({ slug: z.string().min(1).max(200) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const event = await db.select().from(tournaments).where(and(eq(tournaments.slug, input.slug), ne(tournaments.status, "Draft"))).limit(1);
    if (!event[0]) return null;
    const registrationCount = await db.select({ count: count() }).from(tournamentRegistrations).where(eq(tournamentRegistrations.tournamentId, event[0].id));
    const eventMatches = await db.select({ id: matches.id, matchNumber: matches.matchNumber, mapName: matches.mapName, stage: matches.stage, scheduledAt: matches.scheduledAt, status: matches.status }).from(matches).where(eq(matches.tournamentId, event[0].id)).orderBy(matches.matchNumber);
    return { ...event[0], registrationCount: registrationCount[0]?.count ?? 0, matches: eventMatches };
  }),
  tournamentOperations: publicProcedure.input(z.object({ slug: z.string().min(1).max(200) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const event = await db.select({ id: tournaments.id, title: tournaments.title, slug: tournaments.slug, format: tournaments.format, status: tournaments.status, startsAt: tournaments.startsAt, rosterLockAt: tournaments.rosterLockAt, maxSquads: tournaments.maxSquads, organizationName: organizations.name }).from(tournaments).leftJoin(organizations, eq(tournaments.organizationId, organizations.id)).where(and(eq(tournaments.slug, input.slug), ne(tournaments.status, "Draft"))).limit(1);
    if (!event[0]) return null;
    const [registrationRows, checkIns, eventMatches] = await Promise.all([
      db.select({ status: tournamentRegistrations.status }).from(tournamentRegistrations).where(eq(tournamentRegistrations.tournamentId, event[0].id)),
      db.select({ status: tournamentCheckIns.status }).from(tournamentCheckIns).where(eq(tournamentCheckIns.tournamentId, event[0].id)),
      db.select({ id: matches.id, matchNumber: matches.matchNumber, stage: matches.stage, mapName: matches.mapName, scheduledAt: matches.scheduledAt, status: matches.status }).from(matches).where(eq(matches.tournamentId, event[0].id)).orderBy(matches.matchNumber),
    ]);
    const approved = registrationRows.filter((registration) => registration.status === "Approved").length;
    return { ...event[0], registrations: { approved, pending: registrationRows.filter((registration) => registration.status === "Pending").length, capacity: event[0].maxSquads }, checkIn: { ready: checkIns.filter((checkIn) => checkIn.status === "Ready").length, late: checkIns.filter((checkIn) => checkIn.status === "Late").length, absent: checkIns.filter((checkIn) => checkIn.status === "Absent").length, pending: Math.max(0, approved - checkIns.filter((checkIn) => checkIn.status === "Ready" || checkIn.status === "Late" || checkIn.status === "Absent").length) }, matches: eventMatches };
  }),
  matchDetail: publicProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const match = await db.select({ id: matches.id, matchNumber: matches.matchNumber, stage: matches.stage, mapName: matches.mapName, scheduledAt: matches.scheduledAt, status: matches.status, tournamentId: tournaments.id, tournamentTitle: tournaments.title, tournamentSlug: tournaments.slug, tournamentFormat: tournaments.format }).from(matches).innerJoin(tournaments, eq(matches.tournamentId, tournaments.id)).where(eq(matches.id, input.id)).limit(1);
    if (!match[0]) return null;
    const verifiedResults = await db.select({ squadId: squads.id, squadName: squads.name, squadSlug: squads.slug, squadTag: squads.tag, placement: matchTeamResults.placement, eliminations: matchTeamResults.eliminations, placementPoints: matchTeamResults.placementPoints, eliminationPoints: matchTeamResults.eliminationPoints, totalPoints: matchTeamResults.totalPoints }).from(matchTeamResults).innerJoin(squads, eq(squads.id, matchTeamResults.squadId)).where(and(eq(matchTeamResults.matchId, match[0].id), eq(matchTeamResults.resultStatus, "Verified"))).orderBy(matchTeamResults.placement);
    return { ...match[0], verifiedResults };
  }),
  tryouts: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(40) }).default({ limit: 40 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(tryouts).where(eq(tryouts.isOpen, true)).orderBy(desc(tryouts.createdAt)).limit(input.limit);
  }),
  tryoutDetail: publicProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return null;
    const listing = await db.select({ id: tryouts.id, title: tryouts.title, description: tryouts.description, requiredRole: tryouts.requiredRole, district: tryouts.district, minVerifiedMatches: tryouts.minVerifiedMatches, closesAt: tryouts.closesAt, squadName: squads.name, squadTag: squads.tag, squadSlug: squads.slug, organizationName: organizations.name }).from(tryouts).innerJoin(squads, eq(tryouts.squadId, squads.id)).leftJoin(organizations, eq(squads.organizationId, organizations.id)).where(and(eq(tryouts.id, input.id), eq(tryouts.isOpen, true))).limit(1);
    return listing[0] ?? null;
  }),
  news: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(20) }).default({ limit: 20 })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) return [];
    return db.select().from(newsArticles).orderBy(desc(newsArticles.publishedAt)).limit(input.limit);
  }),
});
