-- ─── Saneamento antes das novas restrições (escrito à mão) ──────────────────
-- Remove duplicatas mantendo o registro mais antigo (menor id), normaliza
-- e-mails e ajusta valores fora do domínio. Sem isso, os índices UNIQUE e os
-- CHECK abaixo falhariam em bancos com dados antigos.
-- Se houver dois usuários com o mesmo e-mail (ignorando maiúsculas), a migração
-- FALHA de propósito e nada é alterado: resolva manualmente com
--   SELECT lower(email), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
DELETE FROM `project_members` WHERE `id` NOT IN (SELECT MIN(`id`) FROM `project_members` GROUP BY `projectId`, `userId`);--> statement-breakpoint
DELETE FROM `user_skills` WHERE `id` NOT IN (SELECT MIN(`id`) FROM `user_skills` GROUP BY `userId`, `skillId`);--> statement-breakpoint
DELETE FROM `project_skills` WHERE `id` NOT IN (SELECT MIN(`id`) FROM `project_skills` GROUP BY `projectId`, `skillId`);--> statement-breakpoint
DELETE FROM `participation_requests` WHERE `status` = 'pendente' AND `id` NOT IN (SELECT MIN(`id`) FROM `participation_requests` WHERE `status` = 'pendente' GROUP BY `projectId`, `userId`);--> statement-breakpoint
UPDATE `users` SET `email` = lower(trim(`email`)) WHERE `email` IS NOT NULL;--> statement-breakpoint
UPDATE `projects` SET `maxMembers` = 100 WHERE `maxMembers` > 100;--> statement-breakpoint
UPDATE `projects` SET `maxMembers` = 1 WHERE `maxMembers` < 1;--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` integer NOT NULL,
	`tokenHash` text NOT NULL,
	`expiresAt` integer NOT NULL,
	`usedAt` integer,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_tokenHash_unique` ON `password_reset_tokens` (`tokenHash`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_user_idx` ON `password_reset_tokens` (`userId`);--> statement-breakpoint
ALTER TABLE `notifications` ADD `link` text;--> statement-breakpoint
CREATE INDEX `notifications_user_id_idx` ON `notifications` (`userId`,`id`);--> statement-breakpoint
CREATE INDEX `notifications_user_read_idx` ON `notifications` (`userId`,`read`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_participation_requests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`userId` integer NOT NULL,
	`message` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`reviewedBy` integer,
	`reviewedAt` text,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "participation_requests_status_check" CHECK("__new_participation_requests"."status" IN ('pendente', 'aprovado', 'rejeitado'))
);
--> statement-breakpoint
INSERT INTO `__new_participation_requests`("id", "projectId", "userId", "message", "status", "reviewedBy", "reviewedAt", "createdAt") SELECT "id", "projectId", "userId", "message", "status", "reviewedBy", "reviewedAt", "createdAt" FROM `participation_requests`;--> statement-breakpoint
DROP TABLE `participation_requests`;--> statement-breakpoint
ALTER TABLE `__new_participation_requests` RENAME TO `participation_requests`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `participation_requests_project_idx` ON `participation_requests` (`projectId`);--> statement-breakpoint
CREATE INDEX `participation_requests_user_idx` ON `participation_requests` (`userId`);--> statement-breakpoint
CREATE INDEX `participation_requests_project_status_idx` ON `participation_requests` (`projectId`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `participation_requests_pending_unique` ON `participation_requests` (`projectId`,`userId`) WHERE status = 'pendente';--> statement-breakpoint
CREATE UNIQUE INDEX `project_members_project_user_unique` ON `project_members` (`projectId`,`userId`);--> statement-breakpoint
CREATE UNIQUE INDEX `project_skills_project_skill_unique` ON `project_skills` (`projectId`,`skillId`);--> statement-breakpoint
CREATE TABLE `__new_projects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`thematicArea` text NOT NULL,
	`status` text DEFAULT 'ativo' NOT NULL,
	`approvalStatus` text DEFAULT 'rascunho' NOT NULL,
	`ownerId` integer NOT NULL,
	`startDate` text NOT NULL,
	`endDate` text,
	`imageUrl` text,
	`tags` text,
	`maxMembers` integer DEFAULT 10,
	`isPublic` integer DEFAULT true NOT NULL,
	`submittedAt` text,
	`reviewedBy` integer,
	`reviewedAt` text,
	`rejectionReason` text,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "projects_status_check" CHECK("__new_projects"."status" IN ('ativo', 'concluido', 'em_pausa')),
	CONSTRAINT "projects_approval_check" CHECK("__new_projects"."approvalStatus" IN ('rascunho', 'pendente_aprovacao', 'aprovado', 'rejeitado')),
	CONSTRAINT "projects_max_members_check" CHECK("__new_projects"."maxMembers" IS NULL OR ("__new_projects"."maxMembers" BETWEEN 1 AND 100))
);
--> statement-breakpoint
INSERT INTO `__new_projects`("id", "title", "description", "thematicArea", "status", "approvalStatus", "ownerId", "startDate", "endDate", "imageUrl", "tags", "maxMembers", "isPublic", "submittedAt", "reviewedBy", "reviewedAt", "rejectionReason", "createdAt", "updatedAt") SELECT "id", "title", "description", "thematicArea", "status", "approvalStatus", "ownerId", "startDate", "endDate", "imageUrl", "tags", "maxMembers", "isPublic", "submittedAt", "reviewedBy", "reviewedAt", "rejectionReason", "createdAt", "updatedAt" FROM `projects`;--> statement-breakpoint
DROP TABLE `projects`;--> statement-breakpoint
ALTER TABLE `__new_projects` RENAME TO `projects`;--> statement-breakpoint
CREATE INDEX `projects_owner_idx` ON `projects` (`ownerId`);--> statement-breakpoint
CREATE INDEX `projects_status_idx` ON `projects` (`status`);--> statement-breakpoint
CREATE INDEX `projects_approval_idx` ON `projects` (`approvalStatus`);--> statement-breakpoint
CREATE INDEX `projects_area_idx` ON `projects` (`thematicArea`);--> statement-breakpoint
CREATE INDEX `projects_reviewed_by_idx` ON `projects` (`reviewedBy`);--> statement-breakpoint
CREATE INDEX `projects_listing_idx` ON `projects` (`isPublic`,`approvalStatus`,`status`,`createdAt`);--> statement-breakpoint
CREATE TABLE `__new_user_skills` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`userId` integer NOT NULL,
	`skillId` integer NOT NULL,
	`level` text DEFAULT 'basico' NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`skillId`) REFERENCES `skills`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_skills_level_check" CHECK("__new_user_skills"."level" IN ('basico', 'intermediario', 'avancado'))
);
--> statement-breakpoint
INSERT INTO `__new_user_skills`("id", "userId", "skillId", "level", "createdAt") SELECT "id", "userId", "skillId", "level", "createdAt" FROM `user_skills`;--> statement-breakpoint
DROP TABLE `user_skills`;--> statement-breakpoint
ALTER TABLE `__new_user_skills` RENAME TO `user_skills`;--> statement-breakpoint
CREATE INDEX `user_skills_user_idx` ON `user_skills` (`userId`);--> statement-breakpoint
CREATE UNIQUE INDEX `user_skills_user_skill_unique` ON `user_skills` (`userId`,`skillId`);--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`openId` text NOT NULL,
	`name` text,
	`email` text,
	`loginMethod` text,
	`role` text DEFAULT 'aluno' NOT NULL,
	`bio` text,
	`avatarUrl` text,
	`institution` text,
	`course` text,
	`semester` integer,
	`birthDate` text,
	`passwordHash` text,
	`failedLoginAttempts` integer DEFAULT 0 NOT NULL,
	`lockedUntil` integer,
	`lastFailedLogin` integer,
	`sessionVersion` integer DEFAULT 0 NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`lastSignedIn` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "users_role_check" CHECK("__new_users"."role" IN ('aluno', 'professor', 'admin'))
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "openId", "name", "email", "loginMethod", "role", "bio", "avatarUrl", "institution", "course", "semester", "birthDate", "passwordHash", "failedLoginAttempts", "lockedUntil", "lastFailedLogin", "sessionVersion", "createdAt", "updatedAt", "lastSignedIn") SELECT "id", "openId", "name", "email", "loginMethod", "role", "bio", "avatarUrl", "institution", "course", "semester", "birthDate", "passwordHash", "failedLoginAttempts", "lockedUntil", "lastFailedLogin", "sessionVersion", "createdAt", "updatedAt", "lastSignedIn" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
CREATE UNIQUE INDEX `users_openId_unique` ON `users` (`openId`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_lower_unique` ON `users` (lower(`email`));--> statement-breakpoint
CREATE TABLE `__new_project_tasks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`assignedTo` integer,
	`createdBy` integer NOT NULL,
	`dueDate` text,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_tasks_status_check" CHECK("__new_project_tasks"."status" IN ('pendente', 'em_andamento', 'concluido'))
);
--> statement-breakpoint
INSERT INTO `__new_project_tasks`("id", "projectId", "title", "description", "status", "assignedTo", "createdBy", "dueDate", "createdAt", "updatedAt") SELECT "id", "projectId", "title", "description", "status", "assignedTo", "createdBy", "dueDate", "createdAt", "updatedAt" FROM `project_tasks`;--> statement-breakpoint
DROP TABLE `project_tasks`;--> statement-breakpoint
ALTER TABLE `__new_project_tasks` RENAME TO `project_tasks`;--> statement-breakpoint
CREATE INDEX `project_tasks_project_idx` ON `project_tasks` (`projectId`);--> statement-breakpoint
CREATE INDEX `project_tasks_assigned_idx` ON `project_tasks` (`assignedTo`);--> statement-breakpoint
CREATE TABLE `__new_project_timeline` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projectId` integer NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`eventDate` text NOT NULL,
	`eventType` text DEFAULT 'outro' NOT NULL,
	`createdBy` integer NOT NULL,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_timeline_type_check" CHECK("__new_project_timeline"."eventType" IN ('marco', 'entrega', 'reuniao', 'publicacao', 'outro'))
);
--> statement-breakpoint
INSERT INTO `__new_project_timeline`("id", "projectId", "title", "description", "eventDate", "eventType", "createdBy", "createdAt") SELECT "id", "projectId", "title", "description", "eventDate", "eventType", "createdBy", "createdAt" FROM `project_timeline`;--> statement-breakpoint
DROP TABLE `project_timeline`;--> statement-breakpoint
ALTER TABLE `__new_project_timeline` RENAME TO `project_timeline`;--> statement-breakpoint
CREATE INDEX `project_timeline_project_idx` ON `project_timeline` (`projectId`);--> statement-breakpoint
CREATE TABLE `__new_student_projects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`thematicArea` text NOT NULL,
	`studentId` integer NOT NULL,
	`status` text DEFAULT 'rascunho' NOT NULL,
	`submittedAt` text,
	`reviewedBy` integer,
	`reviewedAt` text,
	`rejectionReason` text,
	`linkedProjectId` integer,
	`tags` text,
	`suggestedMaxMembers` integer DEFAULT 5,
	`createdAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updatedAt` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`studentId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`linkedProjectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "student_projects_status_check" CHECK("__new_student_projects"."status" IN ('rascunho', 'pendente_aprovacao', 'aprovado', 'rejeitado'))
);
--> statement-breakpoint
INSERT INTO `__new_student_projects`("id", "title", "description", "thematicArea", "studentId", "status", "submittedAt", "reviewedBy", "reviewedAt", "rejectionReason", "linkedProjectId", "tags", "suggestedMaxMembers", "createdAt", "updatedAt") SELECT "id", "title", "description", "thematicArea", "studentId", "status", "submittedAt", "reviewedBy", "reviewedAt", "rejectionReason", "linkedProjectId", "tags", "suggestedMaxMembers", "createdAt", "updatedAt" FROM `student_projects`;--> statement-breakpoint
DROP TABLE `student_projects`;--> statement-breakpoint
ALTER TABLE `__new_student_projects` RENAME TO `student_projects`;--> statement-breakpoint
CREATE INDEX `student_projects_student_idx` ON `student_projects` (`studentId`);--> statement-breakpoint
CREATE INDEX `student_projects_status_idx` ON `student_projects` (`status`);--> statement-breakpoint
CREATE INDEX `student_projects_area_idx` ON `student_projects` (`thematicArea`);--> statement-breakpoint
CREATE INDEX `student_projects_reviewed_by_idx` ON `student_projects` (`reviewedBy`);--> statement-breakpoint
CREATE INDEX `student_projects_linked_idx` ON `student_projects` (`linkedProjectId`);