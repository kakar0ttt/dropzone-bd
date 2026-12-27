ALTER TABLE `matches` ADD `roomIdEncrypted` text;--> statement-breakpoint
ALTER TABLE `matches` ADD `roomPasswordEncrypted` text;--> statement-breakpoint
ALTER TABLE `matches` ADD `roomCredentialsUpdatedByUserId` int;--> statement-breakpoint
ALTER TABLE `matches` ADD `roomCredentialsUpdatedAt` timestamp;