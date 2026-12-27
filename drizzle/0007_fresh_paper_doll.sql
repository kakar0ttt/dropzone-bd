CREATE TABLE `accountPreferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`notifySquadUpdates` boolean NOT NULL DEFAULT true,
	`notifyTournamentUpdates` boolean NOT NULL DEFAULT true,
	`notifyTryoutUpdates` boolean NOT NULL DEFAULT true,
	`notifyOrganizationUpdates` boolean NOT NULL DEFAULT true,
	`onboardingDismissed` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `accountPreferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `accountPreferences_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `eventTemplates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`createdByUserId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`tournamentFormat` enum('Scrim','Community Cup','League','University','District','Qualifier') NOT NULL,
	`maxSquads` int NOT NULL DEFAULT 16,
	`mapRotation` json NOT NULL,
	`placementPoints` json NOT NULL,
	`killPointValue` decimal(6,2) NOT NULL DEFAULT '1.00',
	`compensationPointValue` decimal(6,2) NOT NULL DEFAULT '0.00',
	`eligibilityRules` text,
	`evidencePolicy` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `eventTemplates_id` PRIMARY KEY(`id`),
	CONSTRAINT `eventTemplate_org_name_unique` UNIQUE(`organizationId`,`name`)
);
--> statement-breakpoint
CREATE TABLE `moderationReports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reporterUserId` int NOT NULL,
	`moderationSubjectType` enum('Player','Squad','Tournament','Tryout','Result','Evidence') NOT NULL,
	`subjectId` int NOT NULL,
	`moderationCategory` enum('Evidence','Roster','Conduct','Technical','Other') NOT NULL,
	`reason` text NOT NULL,
	`moderationStatus` enum('Open','Under Review','Resolved','Dismissed') NOT NULL DEFAULT 'Open',
	`reviewerUserId` int,
	`reviewerNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`resolvedAt` timestamp,
	CONSTRAINT `moderationReports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mutationRateLimits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`action` varchar(80) NOT NULL,
	`windowStartedAt` timestamp NOT NULL DEFAULT (now()),
	`requestCount` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `mutationRateLimits_id` PRIMARY KEY(`id`),
	CONSTRAINT `mutationRateLimit_user_action_unique` UNIQUE(`userId`,`action`)
);
--> statement-breakpoint
CREATE TABLE `operationalAuditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int,
	`actorUserId` int,
	`entityType` varchar(80) NOT NULL,
	`entityId` int,
	`action` varchar(120) NOT NULL,
	`summary` varchar(500) NOT NULL,
	`details` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `operationalAuditLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `platformHealthRuns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`healthStatus` enum('Healthy','Attention','Failed') NOT NULL,
	`summary` json NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`executedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `platformHealthRuns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `platformHealthSettings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(64) NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`healthStatus` enum('Healthy','Attention','Failed'),
	`lastSummary` json,
	`lastRunAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `platformHealthSettings_id` PRIMARY KEY(`id`),
	CONSTRAINT `platformHealthSettings_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `savedFollows` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`followEntityType` enum('Player','Squad','Tournament','Tryout') NOT NULL,
	`entityId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `savedFollows_id` PRIMARY KEY(`id`),
	CONSTRAINT `savedFollow_user_entity_unique` UNIQUE(`userId`,`followEntityType`,`entityId`)
);
--> statement-breakpoint
CREATE INDEX `accountPreferences_user_idx` ON `accountPreferences` (`userId`);--> statement-breakpoint
CREATE INDEX `eventTemplates_organization_idx` ON `eventTemplates` (`organizationId`);--> statement-breakpoint
CREATE INDEX `moderationReports_status_idx` ON `moderationReports` (`moderationStatus`);--> statement-breakpoint
CREATE INDEX `moderationReports_reporter_idx` ON `moderationReports` (`reporterUserId`);--> statement-breakpoint
CREATE INDEX `mutationRateLimits_window_idx` ON `mutationRateLimits` (`windowStartedAt`);--> statement-breakpoint
CREATE INDEX `auditLogs_organization_created_idx` ON `operationalAuditLogs` (`organizationId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `auditLogs_actor_idx` ON `operationalAuditLogs` (`actorUserId`);--> statement-breakpoint
CREATE INDEX `platformHealthRuns_executed_idx` ON `platformHealthRuns` (`executedAt`);--> statement-breakpoint
CREATE INDEX `savedFollows_user_idx` ON `savedFollows` (`userId`);