CREATE TABLE `organizationAccess` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`userId` int NOT NULL,
	`accessRole` enum('Player','Captain','Organizer','Referee','Admin') NOT NULL,
	`grantedByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizationAccess_id` PRIMARY KEY(`id`),
	CONSTRAINT `organization_user_access_unique` UNIQUE(`organizationId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `resultDisputes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`resultId` int NOT NULL,
	`openedByUserId` int NOT NULL,
	`reason` text NOT NULL,
	`evidenceUrl` text,
	`resultStatus` enum('Submitted','Under Review','Verified','Contested') NOT NULL DEFAULT 'Contested',
	`decisionNote` text,
	`resolvedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	CONSTRAINT `resultDisputes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `organizationAccess_user_idx` ON `organizationAccess` (`userId`);--> statement-breakpoint
CREATE INDEX `resultDisputes_result_idx` ON `resultDisputes` (`resultId`);--> statement-breakpoint
CREATE INDEX `resultDisputes_status_idx` ON `resultDisputes` (`resultStatus`);