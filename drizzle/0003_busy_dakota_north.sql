ALTER TABLE `tournamentRegistrations` ADD `scrimPaymentStatus` enum('Not Required','Pending Payment','Payment Submitted','Paid','Waived','Failed') DEFAULT 'Not Required' NOT NULL;--> statement-breakpoint
ALTER TABLE `tournamentRegistrations` ADD `paymentReference` varchar(160);--> statement-breakpoint
ALTER TABLE `tournamentRegistrations` ADD `assignedLobby` varchar(80);--> statement-breakpoint
ALTER TABLE `tournamentRegistrations` ADD `paymentReviewedByUserId` int;--> statement-breakpoint
ALTER TABLE `tournamentRegistrations` ADD `paymentReviewedAt` timestamp;--> statement-breakpoint
ALTER TABLE `tournaments` ADD `scrimTier` enum('Free Scrim','Paid Scrim');--> statement-breakpoint
ALTER TABLE `tournaments` ADD `entryFee` decimal(10,2) DEFAULT '0.00' NOT NULL;--> statement-breakpoint
ALTER TABLE `tournaments` ADD `paymentInstructions` text;