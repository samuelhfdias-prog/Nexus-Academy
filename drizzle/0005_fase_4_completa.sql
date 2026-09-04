ALTER TABLE `users` ADD `orcid` text;--> statement-breakpoint
ALTER TABLE `users` ADD `lattesUrl` text;--> statement-breakpoint
ALTER TABLE `users` ADD `researchGateUrl` text;--> statement-breakpoint
ALTER TABLE `users` ADD `publicProfile` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `weeklyDigestEnabled` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `lastDigestSentAt` text;--> statement-breakpoint
CREATE TABLE `project_attachments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `projectId` integer NOT NULL,
  `uploadedBy` integer NOT NULL,
  `kind` text DEFAULT 'outro' NOT NULL,
  `title` text NOT NULL,
  `fileName` text NOT NULL,
  `contentType` text NOT NULL,
  `fileSize` integer DEFAULT 0 NOT NULL,
  `fileData` text NOT NULL,
  `deletedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `project_attachments_project_idx` ON `project_attachments` (`projectId`);--> statement-breakpoint
CREATE INDEX `project_attachments_kind_idx` ON `project_attachments` (`kind`);--> statement-breakpoint
CREATE INDEX `project_attachments_uploaded_by_idx` ON `project_attachments` (`uploadedBy`);--> statement-breakpoint
CREATE TABLE `project_reports` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `projectId` integer NOT NULL,
  `kind` text NOT NULL,
  `title` text NOT NULL,
  `content` text,
  `dueDate` text NOT NULL,
  `status` text DEFAULT 'pendente' NOT NULL,
  `submittedBy` integer,
  `submittedAt` text,
  `reviewedBy` integer,
  `reviewedAt` text,
  `reviewNote` text,
  `deletedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  `updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`submittedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
  FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE INDEX `project_reports_project_idx` ON `project_reports` (`projectId`);--> statement-breakpoint
CREATE INDEX `project_reports_due_idx` ON `project_reports` (`dueDate`);--> statement-breakpoint
CREATE INDEX `project_reports_status_idx` ON `project_reports` (`status`);--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `userId` integer NOT NULL,
  `tokenHash` text NOT NULL UNIQUE,
  `expiresAt` text NOT NULL,
  `usedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `password_reset_user_idx` ON `password_reset_tokens` (`userId`);--> statement-breakpoint
CREATE INDEX `password_reset_expires_idx` ON `password_reset_tokens` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `email_outbox` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `toEmail` text NOT NULL,
  `subject` text NOT NULL,
  `body` text NOT NULL,
  `status` text DEFAULT 'pendente' NOT NULL,
  `sentAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);--> statement-breakpoint
CREATE INDEX `email_outbox_to_idx` ON `email_outbox` (`toEmail`);--> statement-breakpoint
CREATE TABLE `project_invitations` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `projectId` integer NOT NULL,
  `invitedBy` integer NOT NULL,
  `invitedUserId` integer,
  `invitedEmail` text NOT NULL,
  `message` text,
  `status` text DEFAULT 'pendente' NOT NULL,
  `respondedAt` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`invitedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`invitedUserId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE INDEX `project_invitations_project_idx` ON `project_invitations` (`projectId`);--> statement-breakpoint
CREATE INDEX `project_invitations_user_idx` ON `project_invitations` (`invitedUserId`);--> statement-breakpoint
CREATE INDEX `project_invitations_email_idx` ON `project_invitations` (`invitedEmail`);--> statement-breakpoint
CREATE TABLE `review_comments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `entity` text NOT NULL,
  `entityId` integer NOT NULL,
  `authorId` integer NOT NULL,
  `visibility` text DEFAULT 'aluno' NOT NULL,
  `message` text NOT NULL,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `review_comments_entity_idx` ON `review_comments` (`entity`, `entityId`);--> statement-breakpoint
CREATE INDEX `review_comments_author_idx` ON `review_comments` (`authorId`);--> statement-breakpoint
CREATE TABLE `project_reviewers` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `projectId` integer NOT NULL,
  `reviewerId` integer NOT NULL,
  `assignedBy` integer NOT NULL,
  `status` text DEFAULT 'ativo' NOT NULL,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`reviewerId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`assignedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `project_reviewers_project_idx` ON `project_reviewers` (`projectId`);--> statement-breakpoint
CREATE INDEX `project_reviewers_user_idx` ON `project_reviewers` (`reviewerId`);--> statement-breakpoint
CREATE UNIQUE INDEX `project_reviewers_project_user_unique` ON `project_reviewers` (`projectId`, `reviewerId`);--> statement-breakpoint
CREATE TABLE `research_groups` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `description` text,
  `coordinatorId` integer,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  `updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`coordinatorId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE INDEX `research_groups_name_idx` ON `research_groups` (`name`);--> statement-breakpoint
CREATE INDEX `research_groups_coordinator_idx` ON `research_groups` (`coordinatorId`);--> statement-breakpoint
CREATE TABLE `research_lines` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `groupId` integer NOT NULL,
  `name` text NOT NULL,
  `thematicArea` text NOT NULL,
  `description` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  `updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`groupId`) REFERENCES `research_groups`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `research_lines_group_idx` ON `research_lines` (`groupId`);--> statement-breakpoint
CREATE INDEX `research_lines_area_idx` ON `research_lines` (`thematicArea`);
