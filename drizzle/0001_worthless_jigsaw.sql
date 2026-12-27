CREATE TABLE `evidenceFiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`matchId` int NOT NULL,
	`resultId` int,
	`uploadedByUserId` int NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileType` enum('End Screen','Recording','POV','Lobby Proof','Other') NOT NULL,
	`resultStatus` enum('Submitted','Under Review','Verified','Contested') NOT NULL DEFAULT 'Submitted',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `evidenceFiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `matchTeamResults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`matchId` int NOT NULL,
	`squadId` int NOT NULL,
	`placement` int NOT NULL,
	`eliminations` int NOT NULL DEFAULT 0,
	`placementPoints` decimal(8,2) NOT NULL DEFAULT '0.00',
	`eliminationPoints` decimal(8,2) NOT NULL DEFAULT '0.00',
	`compensationPoints` decimal(8,2) NOT NULL DEFAULT '0.00',
	`penaltyPoints` decimal(8,2) NOT NULL DEFAULT '0.00',
	`totalPoints` decimal(8,2) NOT NULL DEFAULT '0.00',
	`resultStatus` enum('Submitted','Under Review','Verified','Contested') NOT NULL DEFAULT 'Submitted',
	`submittedByUserId` int,
	`reviewedByUserId` int,
	`reviewNote` text,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	`reviewedAt` timestamp,
	CONSTRAINT `matchTeamResults_id` PRIMARY KEY(`id`),
	CONSTRAINT `match_squad_result_unique` UNIQUE(`matchId`,`squadId`)
);
--> statement-breakpoint
CREATE TABLE `matches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`matchNumber` int NOT NULL,
	`stage` varchar(80) NOT NULL DEFAULT 'Main Event',
	`mapName` varchar(80) NOT NULL,
	`scheduledAt` timestamp,
	`matchStatus` enum('Scheduled','Check-in Open','Results Submitted','Verified') NOT NULL DEFAULT 'Scheduled',
	`lobbyCode` varchar(80),
	`refereeUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `matches_id` PRIMARY KEY(`id`),
	CONSTRAINT `tournament_match_number_unique` UNIQUE(`tournamentId`,`matchNumber`)
);
--> statement-breakpoint
CREATE TABLE `newsArticles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`authorUserId` int NOT NULL,
	`title` varchar(220) NOT NULL,
	`slug` varchar(240) NOT NULL,
	`summary` text NOT NULL,
	`body` text,
	`newsCategory` enum('Tournament','Roster','Community','Integrity','Highlight') NOT NULL,
	`coverImageUrl` text,
	`publishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `newsArticles_id` PRIMARY KEY(`id`),
	CONSTRAINT `newsArticles_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`description` text,
	`ownerUserId` int NOT NULL,
	`logoUrl` text,
	`district` varchar(80),
	`websiteUrl` text,
	`mediaLinks` json,
	`isVerified` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `playerMatchStats` (
	`id` int AUTO_INCREMENT NOT NULL,
	`matchId` int NOT NULL,
	`playerId` int NOT NULL,
	`squadId` int NOT NULL,
	`kills` int NOT NULL DEFAULT 0,
	`damage` int NOT NULL DEFAULT 0,
	`assists` int NOT NULL DEFAULT 0,
	`knocks` int NOT NULL DEFAULT 0,
	`revives` int NOT NULL DEFAULT 0,
	`survivalSeconds` int NOT NULL DEFAULT 0,
	`isVerified` boolean NOT NULL DEFAULT false,
	CONSTRAINT `playerMatchStats_id` PRIMARY KEY(`id`),
	CONSTRAINT `match_player_stat_unique` UNIQUE(`matchId`,`playerId`)
);
--> statement-breakpoint
CREATE TABLE `playerProfiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`displayName` varchar(80) NOT NULL,
	`pubgUid` varchar(64) NOT NULL,
	`bio` text,
	`playerRole` enum('IGL','Slayer','Support','Scout','Flex') NOT NULL,
	`availabilityStatus` enum('Free Agent','Signed','Inactive') NOT NULL DEFAULT 'Free Agent',
	`district` varchar(80),
	`university` varchar(160),
	`avatarUrl` text,
	`isUidVerified` boolean NOT NULL DEFAULT false,
	`isIdentityVerified` boolean NOT NULL DEFAULT false,
	`kills` int NOT NULL DEFAULT 0,
	`damage` int NOT NULL DEFAULT 0,
	`assists` int NOT NULL DEFAULT 0,
	`kdRatio` decimal(6,2) NOT NULL DEFAULT '0.00',
	`survivalRate` decimal(6,2) NOT NULL DEFAULT '0.00',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `playerProfiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `playerProfiles_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `playerProfiles_pubgUid_unique` UNIQUE(`pubgUid`)
);
--> statement-breakpoint
CREATE TABLE `squadMemberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`squadId` int NOT NULL,
	`playerId` int NOT NULL,
	`accessRole` enum('Player','Captain','Organizer','Referee','Admin') NOT NULL DEFAULT 'Player',
	`playerRole` enum('IGL','Slayer','Support','Scout','Flex') NOT NULL,
	`designation` varchar(24) NOT NULL DEFAULT 'Starter',
	`membershipStatus` enum('Active','Released','Pending') NOT NULL DEFAULT 'Active',
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	`releasedAt` timestamp,
	CONSTRAINT `squadMemberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `squad_player_membership_unique` UNIQUE(`squadId`,`playerId`)
);
--> statement-breakpoint
CREATE TABLE `squads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int,
	`name` varchar(120) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`tag` varchar(12) NOT NULL,
	`captainPlayerId` int,
	`iglPlayerId` int,
	`district` varchar(80),
	`logoUrl` text,
	`bio` text,
	`mediaLinks` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `squads_id` PRIMARY KEY(`id`),
	CONSTRAINT `squads_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `tournamentRegistrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`squadId` int NOT NULL,
	`submittedByUserId` int NOT NULL,
	`registrationStatus` enum('Pending','Approved','Waitlisted','Rejected','Withdrawn') NOT NULL DEFAULT 'Pending',
	`registeredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tournamentRegistrations_id` PRIMARY KEY(`id`),
	CONSTRAINT `tournament_squad_registration_unique` UNIQUE(`tournamentId`,`squadId`)
);
--> statement-breakpoint
CREATE TABLE `tournaments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`createdByUserId` int NOT NULL,
	`title` varchar(180) NOT NULL,
	`slug` varchar(200) NOT NULL,
	`description` text,
	`tournamentFormat` enum('Scrim','Community Cup','League','University','District','Qualifier') NOT NULL,
	`tournamentStatus` enum('Draft','Registration Open','Registration Closed','Live','Completed','Archived') NOT NULL DEFAULT 'Draft',
	`bannerUrl` text,
	`startsAt` timestamp,
	`endsAt` timestamp,
	`rosterLockAt` timestamp,
	`maxSquads` int NOT NULL DEFAULT 16,
	`mapRotation` json NOT NULL,
	`placementPoints` json NOT NULL,
	`killPointValue` decimal(6,2) NOT NULL DEFAULT '1.00',
	`compensationPointValue` decimal(6,2) NOT NULL DEFAULT '0.00',
	`eligibilityRules` text,
	`evidencePolicy` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tournaments_id` PRIMARY KEY(`id`),
	CONSTRAINT `tournaments_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `tryoutApplications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tryoutId` int NOT NULL,
	`playerId` int NOT NULL,
	`note` text,
	`applicationStatus` enum('Applied','Shortlisted','Accepted','Declined','Withdrawn') NOT NULL DEFAULT 'Applied',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tryoutApplications_id` PRIMARY KEY(`id`),
	CONSTRAINT `tryout_player_application_unique` UNIQUE(`tryoutId`,`playerId`)
);
--> statement-breakpoint
CREATE TABLE `tryouts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`squadId` int NOT NULL,
	`createdByUserId` int NOT NULL,
	`title` varchar(180) NOT NULL,
	`description` text NOT NULL,
	`playerRole` enum('IGL','Slayer','Support','Scout','Flex') NOT NULL,
	`district` varchar(80),
	`minVerifiedMatches` int NOT NULL DEFAULT 0,
	`closesAt` timestamp,
	`isOpen` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tryouts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `matchTeamResults_status_idx` ON `matchTeamResults` (`resultStatus`);--> statement-breakpoint
CREATE INDEX `matches_status_idx` ON `matches` (`matchStatus`);--> statement-breakpoint
CREATE INDEX `newsArticles_category_idx` ON `newsArticles` (`newsCategory`);--> statement-breakpoint
CREATE INDEX `newsArticles_publishedAt_idx` ON `newsArticles` (`publishedAt`);--> statement-breakpoint
CREATE INDEX `playerMatchStats_player_idx` ON `playerMatchStats` (`playerId`);--> statement-breakpoint
CREATE INDEX `playerProfiles_availability_idx` ON `playerProfiles` (`availabilityStatus`);--> statement-breakpoint
CREATE INDEX `playerProfiles_district_idx` ON `playerProfiles` (`district`);--> statement-breakpoint
CREATE INDEX `squadMemberships_player_idx` ON `squadMemberships` (`playerId`);--> statement-breakpoint
CREATE INDEX `squads_organization_idx` ON `squads` (`organizationId`);--> statement-breakpoint
CREATE INDEX `squads_district_idx` ON `squads` (`district`);--> statement-breakpoint
CREATE INDEX `tournaments_status_idx` ON `tournaments` (`tournamentStatus`);--> statement-breakpoint
CREATE INDEX `tournaments_organization_idx` ON `tournaments` (`organizationId`);--> statement-breakpoint
CREATE INDEX `tryouts_open_idx` ON `tryouts` (`isOpen`);--> statement-breakpoint
CREATE INDEX `tryouts_squad_idx` ON `tryouts` (`squadId`);