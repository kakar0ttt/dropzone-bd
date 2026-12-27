CREATE TABLE `playerLegacies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`playerId` int NOT NULL,
	`facebookAppScopedId` varchar(160) NOT NULL,
	`playerLegacyStatus` enum('Claimed','Verified','Recovery Pending','Revoked') NOT NULL DEFAULT 'Claimed',
	`claimedAt` timestamp NOT NULL DEFAULT (now()),
	`verifiedAt` timestamp,
	`exceptionReason` text,
	`reviewedByUserId` int,
	`reviewedAt` timestamp,
	CONSTRAINT `playerLegacies_id` PRIMARY KEY(`id`),
	CONSTRAINT `playerLegacies_playerId_unique` UNIQUE(`playerId`),
	CONSTRAINT `playerLegacies_facebookAppScopedId_unique` UNIQUE(`facebookAppScopedId`)
);
--> statement-breakpoint
CREATE TABLE `screenshotEvidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`playerId` int NOT NULL,
	`uploadedByUserId` int NOT NULL,
	`screenshotEvidenceType` enum('Match Result','Scoreboard','Profile Stats','Other') NOT NULL DEFAULT 'Match Result',
	`matchLabel` varchar(180),
	`storageKey` text NOT NULL,
	`screenshotUrl` text NOT NULL,
	`evidenceHash` varchar(128) NOT NULL,
	`screenshotEvidenceStatus` enum('Pending','Parsed','Needs Review','Accepted','Rejected','Duplicate') NOT NULL DEFAULT 'Pending',
	`extractionConfidence` decimal(5,2) NOT NULL DEFAULT '0.00',
	`extractedKills` int NOT NULL DEFAULT 0,
	`extractedDamage` int NOT NULL DEFAULT 0,
	`extractedAssists` int NOT NULL DEFAULT 0,
	`extractedPlacement` int,
	`extractedSurvivalSeconds` int NOT NULL DEFAULT 0,
	`extractionRawText` text,
	`extractedFields` json,
	`reviewNote` text,
	`reviewedByUserId` int,
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `screenshotEvidence_id` PRIMARY KEY(`id`),
	CONSTRAINT `screenshotEvidence_evidenceHash_unique` UNIQUE(`evidenceHash`)
);
--> statement-breakpoint
CREATE INDEX `playerLegacies_status_idx` ON `playerLegacies` (`playerLegacyStatus`);--> statement-breakpoint
CREATE INDEX `screenshotEvidence_player_idx` ON `screenshotEvidence` (`playerId`);--> statement-breakpoint
CREATE INDEX `screenshotEvidence_status_idx` ON `screenshotEvidence` (`screenshotEvidenceStatus`);