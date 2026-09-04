CREATE TABLE `calls` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `title` text NOT NULL,
  `summary` text NOT NULL,
  `description` text NOT NULL,
  `category` text NOT NULL,
  `status` text DEFAULT 'rascunho' NOT NULL,
  `thematicArea` text,
  `startsAt` text NOT NULL,
  `endsAt` text NOT NULL,
  `submissionUrl` text,
  `contactEmail` text,
  `maxSlots` integer,
  `createdBy` integer NOT NULL,
  `deletedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  `updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `calls_status_idx` ON `calls` (`status`);
--> statement-breakpoint
CREATE INDEX `calls_category_idx` ON `calls` (`category`);
--> statement-breakpoint
CREATE INDEX `calls_period_idx` ON `calls` (`startsAt`, `endsAt`);
--> statement-breakpoint
CREATE INDEX `calls_created_by_idx` ON `calls` (`createdBy`);
--> statement-breakpoint
CREATE TABLE `call_applications` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `callId` integer NOT NULL,
  `userId` integer NOT NULL,
  `message` text,
  `status` text DEFAULT 'enviada' NOT NULL,
  `reviewNote` text,
  `reviewedBy` integer,
  `reviewedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  `updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`callId`) REFERENCES `calls`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `call_applications_call_idx` ON `call_applications` (`callId`);
--> statement-breakpoint
CREATE INDEX `call_applications_user_idx` ON `call_applications` (`userId`);
--> statement-breakpoint
CREATE INDEX `call_applications_status_idx` ON `call_applications` (`status`);
--> statement-breakpoint
CREATE UNIQUE INDEX `call_applications_call_user_unique` ON `call_applications` (`callId`, `userId`);
