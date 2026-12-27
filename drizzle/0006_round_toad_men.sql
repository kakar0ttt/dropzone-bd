CREATE TABLE `organizationInvitations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`invitedUserId` int NOT NULL,
	`accessRole` enum('Player','Captain','Organizer','Referee','Admin') NOT NULL,
	`invitedByUserId` int NOT NULL,
	`organizationInvitationStatus` enum('Pending','Accepted','Declined','Revoked') NOT NULL DEFAULT 'Pending',
	`note` varchar(500),
	`respondedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizationInvitations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organization_invitation_unique` UNIQUE(`organizationId`,`invitedUserId`)
);
--> statement-breakpoint
CREATE TABLE `platformNotifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`notificationType` enum('Squad Invite','Organization Invite','Registration','Check-in','Room','Result','Dispute','Tryout','System') NOT NULL,
	`title` varchar(180) NOT NULL,
	`body` text NOT NULL,
	`href` varchar(300),
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `platformNotifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tournamentCheckIns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tournamentId` int NOT NULL,
	`squadId` int NOT NULL,
	`checkInStatus` enum('Pending','Ready','Late','Absent') NOT NULL DEFAULT 'Pending',
	`checkedInByUserId` int,
	`checkedInAt` timestamp,
	`note` varchar(500),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tournamentCheckIns_id` PRIMARY KEY(`id`),
	CONSTRAINT `tournament_squad_checkin_unique` UNIQUE(`tournamentId`,`squadId`)
);
--> statement-breakpoint
CREATE INDEX `organizationInvitations_user_idx` ON `organizationInvitations` (`invitedUserId`);--> statement-breakpoint
CREATE INDEX `organizationInvitations_status_idx` ON `organizationInvitations` (`organizationInvitationStatus`);--> statement-breakpoint
CREATE INDEX `platformNotifications_user_read_idx` ON `platformNotifications` (`userId`,`isRead`);--> statement-breakpoint
CREATE INDEX `platformNotifications_created_idx` ON `platformNotifications` (`createdAt`);--> statement-breakpoint
CREATE INDEX `tournamentCheckIns_tournament_status_idx` ON `tournamentCheckIns` (`tournamentId`,`checkInStatus`);