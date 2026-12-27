CREATE TABLE `adminRoleRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`requestedRole` varchar(32) NOT NULL DEFAULT 'admin',
	`reason` text NOT NULL,
	`adminRoleRequestStatus` enum('Pending','Approved','Declined','Cancelled') NOT NULL DEFAULT 'Pending',
	`decidedByUserId` int,
	`decisionNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`decidedAt` timestamp,
	CONSTRAINT `adminRoleRequests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `availabilityWindows` (
	`id` int AUTO_INCREMENT NOT NULL,
	`playerId` int NOT NULL,
	`weekday` int NOT NULL,
	`startMinute` int NOT NULL,
	`endMinute` int NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'Asia/Dhaka',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `availabilityWindows_id` PRIMARY KEY(`id`),
	CONSTRAINT `availabilityWindow_unique` UNIQUE(`playerId`,`weekday`,`startMinute`,`endMinute`)
);
--> statement-breakpoint
CREATE TABLE `competitionSeasons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`description` text,
	`seasonStatus` enum('Draft','Active','Completed','Archived') NOT NULL DEFAULT 'Draft',
	`startsAt` timestamp,
	`endsAt` timestamp,
	`createdByUserId` int NOT NULL,
	`publishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `competitionSeasons_id` PRIMARY KEY(`id`),
	CONSTRAINT `competitionSeasons_name_unique` UNIQUE(`name`),
	CONSTRAINT `competitionSeasons_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `eventAnnouncements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`announcementAudience` enum('Public','Registered Squads') NOT NULL DEFAULT 'Public',
	`title` varchar(180) NOT NULL,
	`body` text NOT NULL,
	`publishedByUserId` int NOT NULL,
	`publishedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `eventAnnouncements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizerVerificationRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`requestedByUserId` int NOT NULL,
	`reason` text NOT NULL,
	`supportingUrl` text,
	`adminRoleRequestStatus` enum('Pending','Approved','Declined','Cancelled') NOT NULL DEFAULT 'Pending',
	`reviewedByUserId` int,
	`reviewNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	CONSTRAINT `organizerVerificationRequests_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizerVerification_org_status_unique` UNIQUE(`organizationId`,`adminRoleRequestStatus`)
);
--> statement-breakpoint
CREATE TABLE `recruitmentListings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recruitmentType` enum('LFT','LFO') NOT NULL,
	`playerId` int,
	`squadId` int,
	`createdByUserId` int NOT NULL,
	`headline` varchar(160) NOT NULL,
	`details` text NOT NULL,
	`desiredRoles` json,
	`district` varchar(80),
	`recruitmentStatus` enum('Active','Paused','Closed') NOT NULL DEFAULT 'Active',
	`closesAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `recruitmentListings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rosterSubstitutionRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`squadId` int NOT NULL,
	`outgoingPlayerId` int NOT NULL,
	`incomingPlayerId` int NOT NULL,
	`reason` text NOT NULL,
	`substitutionStatus` enum('Pending','Approved','Rejected','Cancelled') NOT NULL DEFAULT 'Pending',
	`requestedByUserId` int NOT NULL,
	`reviewedByUserId` int,
	`reviewNote` text,
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	CONSTRAINT `rosterSubstitutionRequests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `seasonStandings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`seasonId` int NOT NULL,
	`squadId` int NOT NULL,
	`verifiedMatches` int NOT NULL DEFAULT 0,
	`totalPoints` decimal(10,2) NOT NULL DEFAULT '0.00',
	`totalEliminations` int NOT NULL DEFAULT 0,
	`averagePlacement` decimal(8,2),
	`rank` int,
	`computedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `seasonStandings_id` PRIMARY KEY(`id`),
	CONSTRAINT `season_squad_standing_unique` UNIQUE(`seasonId`,`squadId`)
);
--> statement-breakpoint
CREATE TABLE `seasonTournamentEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`seasonId` int NOT NULL,
	`tournamentId` int NOT NULL,
	`addedByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `seasonTournamentEntries_id` PRIMARY KEY(`id`),
	CONSTRAINT `season_tournament_unique` UNIQUE(`seasonId`,`tournamentId`)
);
--> statement-breakpoint
CREATE TABLE `tournamentBracketEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`stageId` int NOT NULL,
	`sequence` int NOT NULL,
	`leftSquadId` int,
	`rightSquadId` int,
	`advancingSquadId` int,
	`sourceMatchId` int,
	`scheduledAt` timestamp,
	`bracketEntryStatus` enum('Unassigned','Scheduled','Completed','Cancelled') NOT NULL DEFAULT 'Unassigned',
	`note` varchar(500),
	`createdByUserId` int NOT NULL,
	`updatedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tournamentBracketEntries_id` PRIMARY KEY(`id`),
	CONSTRAINT `bracketEntry_stage_sequence_unique` UNIQUE(`stageId`,`sequence`)
);
--> statement-breakpoint
CREATE TABLE `tournamentStages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`sequence` int NOT NULL,
	`description` text,
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tournamentStages_id` PRIMARY KEY(`id`),
	CONSTRAINT `tournamentStage_sequence_unique` UNIQUE(`tournamentId`,`sequence`)
);
--> statement-breakpoint
ALTER TABLE `tournamentRegistrations` ADD `reviewNote` text;--> statement-breakpoint
CREATE INDEX `adminRoleRequests_status_idx` ON `adminRoleRequests` (`adminRoleRequestStatus`);--> statement-breakpoint
CREATE INDEX `adminRoleRequests_user_idx` ON `adminRoleRequests` (`userId`);--> statement-breakpoint
CREATE INDEX `availabilityWindows_player_idx` ON `availabilityWindows` (`playerId`);--> statement-breakpoint
CREATE INDEX `competitionSeasons_status_idx` ON `competitionSeasons` (`seasonStatus`);--> statement-breakpoint
CREATE INDEX `eventAnnouncements_tournament_published_idx` ON `eventAnnouncements` (`tournamentId`,`publishedAt`);--> statement-breakpoint
CREATE INDEX `organizerVerification_status_idx` ON `organizerVerificationRequests` (`adminRoleRequestStatus`);--> statement-breakpoint
CREATE INDEX `recruitmentListings_status_type_idx` ON `recruitmentListings` (`recruitmentStatus`,`recruitmentType`);--> statement-breakpoint
CREATE INDEX `recruitmentListings_player_idx` ON `recruitmentListings` (`playerId`);--> statement-breakpoint
CREATE INDEX `recruitmentListings_squad_idx` ON `recruitmentListings` (`squadId`);--> statement-breakpoint
CREATE INDEX `substitutionRequests_tournament_status_idx` ON `rosterSubstitutionRequests` (`tournamentId`,`substitutionStatus`);--> statement-breakpoint
CREATE INDEX `substitutionRequests_squad_idx` ON `rosterSubstitutionRequests` (`squadId`);--> statement-breakpoint
CREATE INDEX `seasonStandings_season_rank_idx` ON `seasonStandings` (`seasonId`,`rank`);--> statement-breakpoint
CREATE INDEX `seasonTournamentEntries_tournament_idx` ON `seasonTournamentEntries` (`tournamentId`);--> statement-breakpoint
CREATE INDEX `bracketEntries_tournament_idx` ON `tournamentBracketEntries` (`tournamentId`);--> statement-breakpoint
CREATE INDEX `tournamentStages_tournament_idx` ON `tournamentStages` (`tournamentId`);