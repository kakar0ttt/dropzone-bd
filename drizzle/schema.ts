import {
  boolean,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

const accessRole = mysqlEnum("accessRole", ["Player", "Captain", "Organizer", "Referee", "Admin"]);
const availabilityStatus = mysqlEnum("availabilityStatus", ["Free Agent", "Signed", "Inactive"]);
const playerRole = mysqlEnum("playerRole", ["IGL", "Slayer", "Support", "Scout", "Flex"]);
const tournamentFormat = mysqlEnum("tournamentFormat", ["Scrim", "Community Cup", "League", "University", "District", "Qualifier"]);
const tournamentStatus = mysqlEnum("tournamentStatus", ["Draft", "Registration Open", "Registration Closed", "Live", "Completed", "Archived"]);
const matchStatus = mysqlEnum("matchStatus", ["Scheduled", "Check-in Open", "Results Submitted", "Verified"]);
const resultStatus = mysqlEnum("resultStatus", ["Submitted", "Under Review", "Verified", "Contested"]);
const membershipStatus = mysqlEnum("membershipStatus", ["Active", "Released", "Pending"]);
const applicationStatus = mysqlEnum("applicationStatus", ["Applied", "Shortlisted", "Accepted", "Declined", "Withdrawn"]);
const scrimTier = mysqlEnum("scrimTier", ["Free Scrim", "Paid Scrim"]);
const scrimPaymentStatus = mysqlEnum("scrimPaymentStatus", ["Not Required", "Pending Payment", "Payment Submitted", "Paid", "Waived", "Failed"]);
const playerLegacyStatus = mysqlEnum("playerLegacyStatus", ["Claimed", "Verified", "Recovery Pending", "Revoked"]);
const screenshotEvidenceStatus = mysqlEnum("screenshotEvidenceStatus", ["Pending", "Parsed", "Needs Review", "Accepted", "Rejected", "Duplicate"]);
const screenshotEvidenceType = mysqlEnum("screenshotEvidenceType", ["Match Result", "Scoreboard", "Profile Stats", "Other"]);
const notificationType = mysqlEnum("notificationType", ["Squad Invite", "Organization Invite", "Registration", "Check-in", "Room", "Result", "Dispute", "Tryout", "System"]);
const checkInStatus = mysqlEnum("checkInStatus", ["Pending", "Ready", "Late", "Absent"]);
const organizationInvitationStatus = mysqlEnum("organizationInvitationStatus", ["Pending", "Accepted", "Declined", "Revoked"]);
const followEntityType = mysqlEnum("followEntityType", ["Player", "Squad", "Tournament", "Tryout"]);
const moderationSubjectType = mysqlEnum("moderationSubjectType", ["Player", "Squad", "Tournament", "Tryout", "Result", "Evidence"]);
const moderationCategory = mysqlEnum("moderationCategory", ["Evidence", "Roster", "Conduct", "Technical", "Other"]);
const moderationStatus = mysqlEnum("moderationStatus", ["Open", "Under Review", "Resolved", "Dismissed"]);
const healthStatus = mysqlEnum("healthStatus", ["Healthy", "Attention", "Failed"]);
const bracketEntryStatus = mysqlEnum("bracketEntryStatus", ["Unassigned", "Scheduled", "Completed", "Cancelled"]);
const substitutionStatus = mysqlEnum("substitutionStatus", ["Pending", "Approved", "Rejected", "Cancelled"]);
const seasonStatus = mysqlEnum("seasonStatus", ["Draft", "Active", "Completed", "Archived"]);
const recruitmentType = mysqlEnum("recruitmentType", ["LFT", "LFO"]);
const recruitmentStatus = mysqlEnum("recruitmentStatus", ["Active", "Paused", "Closed"]);
const announcementAudience = mysqlEnum("announcementAudience", ["Public", "Registered Squads"]);
const adminRoleRequestStatus = mysqlEnum("adminRoleRequestStatus", ["Pending", "Approved", "Declined", "Cancelled"]);

export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    openId: varchar("openId", { length: 64 }).notNull().unique(),
    name: text("name"),
    email: varchar("email", { length: 320 }),
    passwordHash: varchar("passwordHash", { length: 255 }),
    loginMethod: varchar("loginMethod", { length: 64 }),
    role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  },
  table => [uniqueIndex("users_email_unique").on(table.email)],
);

export const playerProfiles = mysqlTable(
  "playerProfiles",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().unique(),
    displayName: varchar("displayName", { length: 80 }).notNull(),
    pubgUid: varchar("pubgUid", { length: 64 }).notNull().unique(),
    bio: text("bio"),
    primaryRole: mysqlEnum("playerRole", ["IGL", "Slayer", "Support", "Scout", "Flex"]).notNull(),
    availability: availabilityStatus.default("Free Agent").notNull(),
    district: varchar("district", { length: 80 }),
    university: varchar("university", { length: 160 }),
    avatarUrl: text("avatarUrl"),
    isUidVerified: boolean("isUidVerified").default(false).notNull(),
    isIdentityVerified: boolean("isIdentityVerified").default(false).notNull(),
    kills: int("kills").default(0).notNull(),
    damage: int("damage").default(0).notNull(),
    assists: int("assists").default(0).notNull(),
    kdRatio: decimal("kdRatio", { precision: 6, scale: 2 }).default("0.00").notNull(),
    survivalRate: decimal("survivalRate", { precision: 6, scale: 2 }).default("0.00").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("playerProfiles_availability_idx").on(table.availability), index("playerProfiles_district_idx").on(table.district)],
);

export const playerLegacies = mysqlTable(
  "playerLegacies",
  {
    id: int("id").autoincrement().primaryKey(),
    playerId: int("playerId").notNull().unique(),
    facebookAppScopedId: varchar("facebookAppScopedId", { length: 160 }).notNull().unique(),
    status: playerLegacyStatus.default("Claimed").notNull(),
    claimedAt: timestamp("claimedAt").defaultNow().notNull(),
    verifiedAt: timestamp("verifiedAt"),
    exceptionReason: text("exceptionReason"),
    reviewedByUserId: int("reviewedByUserId"),
    reviewedAt: timestamp("reviewedAt"),
  },
  table => [index("playerLegacies_status_idx").on(table.status)],
);

export const screenshotEvidence = mysqlTable(
  "screenshotEvidence",
  {
    id: int("id").autoincrement().primaryKey(),
    playerId: int("playerId").notNull(),
    uploadedByUserId: int("uploadedByUserId").notNull(),
    evidenceType: screenshotEvidenceType.default("Match Result").notNull(),
    matchLabel: varchar("matchLabel", { length: 180 }),
    storageKey: text("storageKey").notNull(),
    screenshotUrl: text("screenshotUrl").notNull(),
    evidenceHash: varchar("evidenceHash", { length: 128 }).notNull().unique(),
    extractionStatus: screenshotEvidenceStatus.default("Pending").notNull(),
    extractionConfidence: decimal("extractionConfidence", { precision: 5, scale: 2 }).default("0.00").notNull(),
    extractedKills: int("extractedKills").default(0).notNull(),
    extractedDamage: int("extractedDamage").default(0).notNull(),
    extractedAssists: int("extractedAssists").default(0).notNull(),
    extractedPlacement: int("extractedPlacement"),
    extractedSurvivalSeconds: int("extractedSurvivalSeconds").default(0).notNull(),
    extractionRawText: text("extractionRawText"),
    extractedFields: json("extractedFields").$type<Record<string, unknown>>(),
    reviewNote: text("reviewNote"),
    reviewedByUserId: int("reviewedByUserId"),
    reviewedAt: timestamp("reviewedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("screenshotEvidence_player_idx").on(table.playerId), index("screenshotEvidence_status_idx").on(table.extractionStatus)],
);

export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  description: text("description"),
  ownerUserId: int("ownerUserId").notNull(),
  logoUrl: text("logoUrl"),
  district: varchar("district", { length: 80 }),
  websiteUrl: text("websiteUrl"),
  mediaLinks: json("mediaLinks").$type<string[]>(),
  isVerified: boolean("isVerified").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const organizationAccess = mysqlTable(
  "organizationAccess",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId").notNull(),
    userId: int("userId").notNull(),
    accessRole: accessRole.notNull(),
    grantedByUserId: int("grantedByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("organization_user_access_unique").on(table.organizationId, table.userId), index("organizationAccess_user_idx").on(table.userId)],
);

export const organizationInvitations = mysqlTable(
  "organizationInvitations",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId").notNull(),
    invitedUserId: int("invitedUserId").notNull(),
    accessRole: accessRole.notNull(),
    invitedByUserId: int("invitedByUserId").notNull(),
    status: organizationInvitationStatus.default("Pending").notNull(),
    note: varchar("note", { length: 500 }),
    respondedAt: timestamp("respondedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("organization_invitation_unique").on(table.organizationId, table.invitedUserId), index("organizationInvitations_user_idx").on(table.invitedUserId), index("organizationInvitations_status_idx").on(table.status)],
);

export const platformNotifications = mysqlTable(
  "platformNotifications",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    type: notificationType.notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    body: text("body").notNull(),
    href: varchar("href", { length: 300 }),
    isRead: boolean("isRead").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("platformNotifications_user_read_idx").on(table.userId, table.isRead), index("platformNotifications_created_idx").on(table.createdAt)],
);

export const squads = mysqlTable(
  "squads",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId"),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    tag: varchar("tag", { length: 12 }).notNull(),
    captainPlayerId: int("captainPlayerId"),
    iglPlayerId: int("iglPlayerId"),
    district: varchar("district", { length: 80 }),
    logoUrl: text("logoUrl"),
    bio: text("bio"),
    mediaLinks: json("mediaLinks").$type<string[]>(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("squads_organization_idx").on(table.organizationId), index("squads_district_idx").on(table.district)],
);

export const squadMemberships = mysqlTable(
  "squadMemberships",
  {
    id: int("id").autoincrement().primaryKey(),
    squadId: int("squadId").notNull(),
    playerId: int("playerId").notNull(),
    accessRole: accessRole.default("Player").notNull(),
    competitionRole: playerRole.notNull(),
    designation: varchar("designation", { length: 24 }).default("Starter").notNull(),
    status: membershipStatus.default("Active").notNull(),
    joinedAt: timestamp("joinedAt").defaultNow().notNull(),
    releasedAt: timestamp("releasedAt"),
  },
  table => [uniqueIndex("squad_player_membership_unique").on(table.squadId, table.playerId), index("squadMemberships_player_idx").on(table.playerId)],
);

export const tournaments = mysqlTable(
  "tournaments",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId").notNull(),
    createdByUserId: int("createdByUserId").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    slug: varchar("slug", { length: 200 }).notNull().unique(),
    description: text("description"),
    format: tournamentFormat.notNull(),
    status: tournamentStatus.default("Draft").notNull(),
    bannerUrl: text("bannerUrl"),
    startsAt: timestamp("startsAt"),
    endsAt: timestamp("endsAt"),
    rosterLockAt: timestamp("rosterLockAt"),
    maxSquads: int("maxSquads").default(16).notNull(),
    mapRotation: json("mapRotation").$type<string[]>().notNull(),
    placementPoints: json("placementPoints").$type<Record<string, number>>().notNull(),
    killPointValue: decimal("killPointValue", { precision: 6, scale: 2 }).default("1.00").notNull(),
    compensationPointValue: decimal("compensationPointValue", { precision: 6, scale: 2 }).default("0.00").notNull(),
    eligibilityRules: text("eligibilityRules"),
    evidencePolicy: text("evidencePolicy"),
    scrimTier: scrimTier,
    entryFee: decimal("entryFee", { precision: 10, scale: 2 }).default("0.00").notNull(),
    paymentInstructions: text("paymentInstructions"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("tournaments_status_idx").on(table.status), index("tournaments_organization_idx").on(table.organizationId)],
);

export const tournamentRegistrations = mysqlTable(
  "tournamentRegistrations",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    squadId: int("squadId").notNull(),
    submittedByUserId: int("submittedByUserId").notNull(),
    status: mysqlEnum("registrationStatus", ["Pending", "Approved", "Waitlisted", "Rejected", "Withdrawn"]).default("Pending").notNull(),
    paymentStatus: mysqlEnum("scrimPaymentStatus", ["Not Required", "Pending Payment", "Payment Submitted", "Paid", "Waived", "Failed"]).default("Not Required").notNull(),
    paymentReference: varchar("paymentReference", { length: 160 }),
    assignedLobby: varchar("assignedLobby", { length: 80 }),
    paymentReviewedByUserId: int("paymentReviewedByUserId"),
    paymentReviewedAt: timestamp("paymentReviewedAt"),
    reviewNote: text("reviewNote"),
    registeredAt: timestamp("registeredAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("tournament_squad_registration_unique").on(table.tournamentId, table.squadId)],
);

export const tournamentStages = mysqlTable(
  "tournamentStages",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    sequence: int("sequence").notNull(),
    description: text("description"),
    createdByUserId: int("createdByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("tournamentStage_sequence_unique").on(table.tournamentId, table.sequence), index("tournamentStages_tournament_idx").on(table.tournamentId)],
);

export const tournamentBracketEntries = mysqlTable(
  "tournamentBracketEntries",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    stageId: int("stageId").notNull(),
    sequence: int("sequence").notNull(),
    leftSquadId: int("leftSquadId"),
    rightSquadId: int("rightSquadId"),
    advancingSquadId: int("advancingSquadId"),
    sourceMatchId: int("sourceMatchId"),
    scheduledAt: timestamp("scheduledAt"),
    status: bracketEntryStatus.default("Unassigned").notNull(),
    note: varchar("note", { length: 500 }),
    createdByUserId: int("createdByUserId").notNull(),
    updatedByUserId: int("updatedByUserId"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("bracketEntry_stage_sequence_unique").on(table.stageId, table.sequence), index("bracketEntries_tournament_idx").on(table.tournamentId)],
);

export const rosterSubstitutionRequests = mysqlTable(
  "rosterSubstitutionRequests",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    squadId: int("squadId").notNull(),
    outgoingPlayerId: int("outgoingPlayerId").notNull(),
    incomingPlayerId: int("incomingPlayerId").notNull(),
    reason: text("reason").notNull(),
    status: substitutionStatus.default("Pending").notNull(),
    requestedByUserId: int("requestedByUserId").notNull(),
    reviewedByUserId: int("reviewedByUserId"),
    reviewNote: text("reviewNote"),
    requestedAt: timestamp("requestedAt").defaultNow().notNull(),
    reviewedAt: timestamp("reviewedAt"),
  },
  table => [index("substitutionRequests_tournament_status_idx").on(table.tournamentId, table.status), index("substitutionRequests_squad_idx").on(table.squadId)],
);

export const tournamentCheckIns = mysqlTable(
  "tournamentCheckIns",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    squadId: int("squadId").notNull(),
    status: checkInStatus.default("Pending").notNull(),
    checkedInByUserId: int("checkedInByUserId"),
    checkedInAt: timestamp("checkedInAt"),
    note: varchar("note", { length: 500 }),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("tournament_squad_checkin_unique").on(table.tournamentId, table.squadId), index("tournamentCheckIns_tournament_status_idx").on(table.tournamentId, table.status)],
);

export const matches = mysqlTable(
  "matches",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    matchNumber: int("matchNumber").notNull(),
    stage: varchar("stage", { length: 80 }).default("Main Event").notNull(),
    mapName: varchar("mapName", { length: 80 }).notNull(),
    scheduledAt: timestamp("scheduledAt"),
    status: matchStatus.default("Scheduled").notNull(),
    lobbyCode: varchar("lobbyCode", { length: 80 }),
    roomIdEncrypted: text("roomIdEncrypted"),
    roomPasswordEncrypted: text("roomPasswordEncrypted"),
    roomCredentialsUpdatedByUserId: int("roomCredentialsUpdatedByUserId"),
    roomCredentialsUpdatedAt: timestamp("roomCredentialsUpdatedAt"),
    refereeUserId: int("refereeUserId"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("tournament_match_number_unique").on(table.tournamentId, table.matchNumber), index("matches_status_idx").on(table.status)],
);

export const matchTeamResults = mysqlTable(
  "matchTeamResults",
  {
    id: int("id").autoincrement().primaryKey(),
    matchId: int("matchId").notNull(),
    squadId: int("squadId").notNull(),
    placement: int("placement").notNull(),
    eliminations: int("eliminations").default(0).notNull(),
    placementPoints: decimal("placementPoints", { precision: 8, scale: 2 }).default("0.00").notNull(),
    eliminationPoints: decimal("eliminationPoints", { precision: 8, scale: 2 }).default("0.00").notNull(),
    compensationPoints: decimal("compensationPoints", { precision: 8, scale: 2 }).default("0.00").notNull(),
    penaltyPoints: decimal("penaltyPoints", { precision: 8, scale: 2 }).default("0.00").notNull(),
    totalPoints: decimal("totalPoints", { precision: 8, scale: 2 }).default("0.00").notNull(),
    resultStatus: resultStatus.default("Submitted").notNull(),
    submittedByUserId: int("submittedByUserId"),
    reviewedByUserId: int("reviewedByUserId"),
    reviewNote: text("reviewNote"),
    submittedAt: timestamp("submittedAt").defaultNow().notNull(),
    reviewedAt: timestamp("reviewedAt"),
  },
  table => [uniqueIndex("match_squad_result_unique").on(table.matchId, table.squadId), index("matchTeamResults_status_idx").on(table.resultStatus)],
);

export const resultDisputes = mysqlTable(
  "resultDisputes",
  {
    id: int("id").autoincrement().primaryKey(),
    resultId: int("resultId").notNull(),
    openedByUserId: int("openedByUserId").notNull(),
    reason: text("reason").notNull(),
    evidenceUrl: text("evidenceUrl"),
    status: resultStatus.default("Contested").notNull(),
    decisionNote: text("decisionNote"),
    resolvedByUserId: int("resolvedByUserId"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
  },
  table => [index("resultDisputes_result_idx").on(table.resultId), index("resultDisputes_status_idx").on(table.status)],
);

export const playerMatchStats = mysqlTable(
  "playerMatchStats",
  {
    id: int("id").autoincrement().primaryKey(),
    matchId: int("matchId").notNull(),
    playerId: int("playerId").notNull(),
    squadId: int("squadId").notNull(),
    kills: int("kills").default(0).notNull(),
    damage: int("damage").default(0).notNull(),
    assists: int("assists").default(0).notNull(),
    knocks: int("knocks").default(0).notNull(),
    revives: int("revives").default(0).notNull(),
    survivalSeconds: int("survivalSeconds").default(0).notNull(),
    isVerified: boolean("isVerified").default(false).notNull(),
  },
  table => [uniqueIndex("match_player_stat_unique").on(table.matchId, table.playerId), index("playerMatchStats_player_idx").on(table.playerId)],
);

export const competitionSeasons = mysqlTable(
  "competitionSeasons",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull().unique(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    description: text("description"),
    status: seasonStatus.default("Draft").notNull(),
    startsAt: timestamp("startsAt"),
    endsAt: timestamp("endsAt"),
    createdByUserId: int("createdByUserId").notNull(),
    publishedAt: timestamp("publishedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("competitionSeasons_status_idx").on(table.status)],
);

export const seasonTournamentEntries = mysqlTable(
  "seasonTournamentEntries",
  {
    id: int("id").autoincrement().primaryKey(),
    seasonId: int("seasonId").notNull(),
    tournamentId: int("tournamentId").notNull(),
    addedByUserId: int("addedByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("season_tournament_unique").on(table.seasonId, table.tournamentId), index("seasonTournamentEntries_tournament_idx").on(table.tournamentId)],
);

export const seasonStandings = mysqlTable(
  "seasonStandings",
  {
    id: int("id").autoincrement().primaryKey(),
    seasonId: int("seasonId").notNull(),
    squadId: int("squadId").notNull(),
    verifiedMatches: int("verifiedMatches").default(0).notNull(),
    totalPoints: decimal("totalPoints", { precision: 10, scale: 2 }).default("0.00").notNull(),
    totalEliminations: int("totalEliminations").default(0).notNull(),
    averagePlacement: decimal("averagePlacement", { precision: 8, scale: 2 }),
    rank: int("rank"),
    computedAt: timestamp("computedAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("season_squad_standing_unique").on(table.seasonId, table.squadId), index("seasonStandings_season_rank_idx").on(table.seasonId, table.rank)],
);

export const evidenceFiles = mysqlTable("evidenceFiles", {
  id: int("id").autoincrement().primaryKey(),
  matchId: int("matchId").notNull(),
  resultId: int("resultId"),
  uploadedByUserId: int("uploadedByUserId").notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  fileType: mysqlEnum("fileType", ["End Screen", "Recording", "POV", "Lobby Proof", "Other"]).notNull(),
  reviewStatus: resultStatus.default("Submitted").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const tryouts = mysqlTable(
  "tryouts",
  {
    id: int("id").autoincrement().primaryKey(),
    squadId: int("squadId").notNull(),
    createdByUserId: int("createdByUserId").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description").notNull(),
    requiredRole: playerRole.notNull(),
    district: varchar("district", { length: 80 }),
    minVerifiedMatches: int("minVerifiedMatches").default(0).notNull(),
    closesAt: timestamp("closesAt"),
    isOpen: boolean("isOpen").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("tryouts_open_idx").on(table.isOpen), index("tryouts_squad_idx").on(table.squadId)],
);

export const tryoutApplications = mysqlTable(
  "tryoutApplications",
  {
    id: int("id").autoincrement().primaryKey(),
    tryoutId: int("tryoutId").notNull(),
    playerId: int("playerId").notNull(),
    note: text("note"),
    status: applicationStatus.default("Applied").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("tryout_player_application_unique").on(table.tryoutId, table.playerId)],
);

export const newsArticles = mysqlTable(
  "newsArticles",
  {
    id: int("id").autoincrement().primaryKey(),
    authorUserId: int("authorUserId").notNull(),
    title: varchar("title", { length: 220 }).notNull(),
    slug: varchar("slug", { length: 240 }).notNull().unique(),
    summary: text("summary").notNull(),
    body: text("body"),
    category: mysqlEnum("newsCategory", ["Tournament", "Roster", "Community", "Integrity", "Highlight"]).notNull(),
    coverImageUrl: text("coverImageUrl"),
    publishedAt: timestamp("publishedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("newsArticles_category_idx").on(table.category), index("newsArticles_publishedAt_idx").on(table.publishedAt)],
);

export const availabilityWindows = mysqlTable(
  "availabilityWindows",
  {
    id: int("id").autoincrement().primaryKey(),
    playerId: int("playerId").notNull(),
    weekday: int("weekday").notNull(),
    startMinute: int("startMinute").notNull(),
    endMinute: int("endMinute").notNull(),
    timezone: varchar("timezone", { length: 64 }).default("Asia/Dhaka").notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("availabilityWindows_player_idx").on(table.playerId), uniqueIndex("availabilityWindow_unique").on(table.playerId, table.weekday, table.startMinute, table.endMinute)],
);

export const recruitmentListings = mysqlTable(
  "recruitmentListings",
  {
    id: int("id").autoincrement().primaryKey(),
    listingType: recruitmentType.notNull(),
    playerId: int("playerId"),
    squadId: int("squadId"),
    createdByUserId: int("createdByUserId").notNull(),
    headline: varchar("headline", { length: 160 }).notNull(),
    details: text("details").notNull(),
    desiredRoles: json("desiredRoles").$type<string[]>(),
    district: varchar("district", { length: 80 }),
    status: recruitmentStatus.default("Active").notNull(),
    closesAt: timestamp("closesAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("recruitmentListings_status_type_idx").on(table.status, table.listingType), index("recruitmentListings_player_idx").on(table.playerId), index("recruitmentListings_squad_idx").on(table.squadId)],
);

export const eventAnnouncements = mysqlTable(
  "eventAnnouncements",
  {
    id: int("id").autoincrement().primaryKey(),
    tournamentId: int("tournamentId").notNull(),
    audience: announcementAudience.default("Public").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    body: text("body").notNull(),
    publishedByUserId: int("publishedByUserId").notNull(),
    publishedAt: timestamp("publishedAt").defaultNow().notNull(),
  },
  table => [index("eventAnnouncements_tournament_published_idx").on(table.tournamentId, table.publishedAt)],
);

export const organizerVerificationRequests = mysqlTable(
  "organizerVerificationRequests",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId").notNull(),
    requestedByUserId: int("requestedByUserId").notNull(),
    reason: text("reason").notNull(),
    supportingUrl: text("supportingUrl"),
    status: adminRoleRequestStatus.default("Pending").notNull(),
    reviewedByUserId: int("reviewedByUserId"),
    reviewNote: text("reviewNote"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    reviewedAt: timestamp("reviewedAt"),
  },
  table => [index("organizerVerification_status_idx").on(table.status), uniqueIndex("organizerVerification_org_status_unique").on(table.organizationId, table.status)],
);

export const adminRoleRequests = mysqlTable(
  "adminRoleRequests",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    requestedRole: varchar("requestedRole", { length: 32 }).default("admin").notNull(),
    reason: text("reason").notNull(),
    status: adminRoleRequestStatus.default("Pending").notNull(),
    decidedByUserId: int("decidedByUserId"),
    decisionNote: text("decisionNote"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    decidedAt: timestamp("decidedAt"),
  },
  table => [index("adminRoleRequests_status_idx").on(table.status), index("adminRoleRequests_user_idx").on(table.userId)],
);

export const accountPreferences = mysqlTable(
  "accountPreferences",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull().unique(),
    notifySquadUpdates: boolean("notifySquadUpdates").default(true).notNull(),
    notifyTournamentUpdates: boolean("notifyTournamentUpdates").default(true).notNull(),
    notifyTryoutUpdates: boolean("notifyTryoutUpdates").default(true).notNull(),
    notifyOrganizationUpdates: boolean("notifyOrganizationUpdates").default(true).notNull(),
    onboardingDismissed: boolean("onboardingDismissed").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("accountPreferences_user_idx").on(table.userId)],
);

export const savedFollows = mysqlTable(
  "savedFollows",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    entityType: followEntityType.notNull(),
    entityId: int("entityId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("savedFollow_user_entity_unique").on(table.userId, table.entityType, table.entityId), index("savedFollows_user_idx").on(table.userId)],
);

export const eventTemplates = mysqlTable(
  "eventTemplates",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId").notNull(),
    createdByUserId: int("createdByUserId").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    format: tournamentFormat.notNull(),
    maxSquads: int("maxSquads").default(16).notNull(),
    mapRotation: json("mapRotation").$type<string[]>().notNull(),
    placementPoints: json("placementPoints").$type<Record<string, number>>().notNull(),
    killPointValue: decimal("killPointValue", { precision: 6, scale: 2 }).default("1.00").notNull(),
    compensationPointValue: decimal("compensationPointValue", { precision: 6, scale: 2 }).default("0.00").notNull(),
    eligibilityRules: text("eligibilityRules"),
    evidencePolicy: text("evidencePolicy"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("eventTemplate_org_name_unique").on(table.organizationId, table.name), index("eventTemplates_organization_idx").on(table.organizationId)],
);

export const operationalAuditLogs = mysqlTable(
  "operationalAuditLogs",
  {
    id: int("id").autoincrement().primaryKey(),
    organizationId: int("organizationId"),
    actorUserId: int("actorUserId"),
    entityType: varchar("entityType", { length: 80 }).notNull(),
    entityId: int("entityId"),
    action: varchar("action", { length: 120 }).notNull(),
    summary: varchar("summary", { length: 500 }).notNull(),
    details: json("details").$type<Record<string, unknown>>(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("auditLogs_organization_created_idx").on(table.organizationId, table.createdAt), index("auditLogs_actor_idx").on(table.actorUserId)],
);

export const moderationReports = mysqlTable(
  "moderationReports",
  {
    id: int("id").autoincrement().primaryKey(),
    reporterUserId: int("reporterUserId").notNull(),
    subjectType: moderationSubjectType.notNull(),
    subjectId: int("subjectId").notNull(),
    category: moderationCategory.notNull(),
    reason: text("reason").notNull(),
    status: moderationStatus.default("Open").notNull(),
    reviewerUserId: int("reviewerUserId"),
    reviewerNote: text("reviewerNote"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
  },
  table => [index("moderationReports_status_idx").on(table.status), index("moderationReports_reporter_idx").on(table.reporterUserId)],
);

export const mutationRateLimits = mysqlTable(
  "mutationRateLimits",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    action: varchar("action", { length: 80 }).notNull(),
    windowStartedAt: timestamp("windowStartedAt").defaultNow().notNull(),
    requestCount: int("requestCount").default(0).notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("mutationRateLimit_user_action_unique").on(table.userId, table.action), index("mutationRateLimits_window_idx").on(table.windowStartedAt)],
);

export const platformHealthSettings = mysqlTable("platformHealthSettings", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
  lastStatus: healthStatus,
  lastSummary: json("lastSummary").$type<Record<string, unknown>>(),
  lastRunAt: timestamp("lastRunAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const platformHealthRuns = mysqlTable(
  "platformHealthRuns",
  {
    id: int("id").autoincrement().primaryKey(),
    status: healthStatus.notNull(),
    summary: json("summary").$type<Record<string, unknown>>().notNull(),
    scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
    executedAt: timestamp("executedAt").defaultNow().notNull(),
  },
  table => [index("platformHealthRuns_executed_idx").on(table.executedAt)],
);

export type User = typeof users.$inferSelect;
export type SafeUser = Omit<User, "passwordHash">;
export type InsertUser = typeof users.$inferInsert;
