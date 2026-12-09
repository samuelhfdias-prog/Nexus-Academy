CREATE TABLE `participation_reports` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`userId` integer NOT NULL,
	`payload` text NOT NULL,
	`payloadHash` text NOT NULL,
	`issuedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`revokedAt` text,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `participation_reports_code_unique` ON `participation_reports` (`code`);--> statement-breakpoint
CREATE INDEX `participation_reports_user_idx` ON `participation_reports` (`userId`);--> statement-breakpoint
CREATE TABLE `project_budgets` (
	`projectId` integer PRIMARY KEY NOT NULL,
	`budgetCents` integer NOT NULL,
	`updatedBy` integer,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "project_budgets_nonneg" CHECK("project_budgets"."budgetCents" >= 0)
);
--> statement-breakpoint
CREATE TABLE `project_expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`category` text NOT NULL,
	`description` text NOT NULL,
	`supplier` text,
	`amountCents` integer NOT NULL,
	`spentOn` text NOT NULL,
	`notes` text,
	`createdBy` integer,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "project_expenses_amount_positive" CHECK("project_expenses"."amountCents" > 0),
	CONSTRAINT "project_expenses_category_check" CHECK("project_expenses"."category" IN ('material', 'equipamento', 'software', 'servicos', 'viagem', 'bolsa', 'outros'))
);
--> statement-breakpoint
CREATE INDEX `project_expenses_project_date_idx` ON `project_expenses` (`projectId`,`spentOn`);--> statement-breakpoint
CREATE TABLE `time_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`userId` integer NOT NULL,
	`taskId` integer,
	`workDate` text NOT NULL,
	`minutes` integer NOT NULL,
	`description` text NOT NULL,
	`status` text DEFAULT 'pendente' NOT NULL,
	`reviewedBy` integer,
	`reviewedAt` text,
	`reviewNote` text,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`taskId`) REFERENCES `project_tasks`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "time_entries_minutes_range" CHECK("time_entries"."minutes" BETWEEN 1 AND 960),
	CONSTRAINT "time_entries_status_check" CHECK("time_entries"."status" IN ('pendente', 'aprovado', 'rejeitado'))
);
--> statement-breakpoint
CREATE INDEX `time_entries_project_status_idx` ON `time_entries` (`projectId`,`status`);--> statement-breakpoint
CREATE INDEX `time_entries_user_date_idx` ON `time_entries` (`userId`,`workDate`);