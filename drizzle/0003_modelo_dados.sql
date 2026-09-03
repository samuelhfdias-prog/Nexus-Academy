ALTER TABLE `projects` ADD `deletedAt` text;
--> statement-breakpoint
ALTER TABLE `student_projects` ADD `deletedAt` text;
--> statement-breakpoint
ALTER TABLE `project_tasks` ADD `deletedAt` text;
--> statement-breakpoint
CREATE TABLE `tags` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `normalizedName` text NOT NULL,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tags_normalized_name_unique` ON `tags` (`normalizedName`);
--> statement-breakpoint
CREATE INDEX `tags_name_idx` ON `tags` (`name`);
--> statement-breakpoint
CREATE TABLE `project_tags` (
  `projectId` integer NOT NULL,
  `tagId` integer NOT NULL,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`tagId`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_tags_project_idx` ON `project_tags` (`projectId`);
--> statement-breakpoint
CREATE INDEX `project_tags_tag_idx` ON `project_tags` (`tagId`);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_tags_project_tag_unique` ON `project_tags` (`projectId`, `tagId`);
--> statement-breakpoint
CREATE TABLE `audit_log` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `entity` text NOT NULL,
  `entityId` integer,
  `action` text NOT NULL,
  `actorId` integer,
  `payload` text,
  `createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_log_entity_idx` ON `audit_log` (`entity`, `entityId`);
--> statement-breakpoint
CREATE INDEX `audit_log_actor_idx` ON `audit_log` (`actorId`);
--> statement-breakpoint
CREATE INDEX `audit_log_created_at_idx` ON `audit_log` (`createdAt`);
--> statement-breakpoint
CREATE INDEX `projects_lookup_idx` ON `projects` (`approvalStatus`, `isPublic`, `status`, `createdAt`);
--> statement-breakpoint
UPDATE `users`
SET
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END,
  `updatedAt` = CASE WHEN length(`updatedAt`) = 10 THEN `updatedAt` || 'T00:00:00.000Z' WHEN instr(`updatedAt`, 'T') = 0 THEN replace(`updatedAt`, ' ', 'T') || '.000Z' ELSE `updatedAt` END,
  `lastSignedIn` = CASE WHEN length(`lastSignedIn`) = 10 THEN `lastSignedIn` || 'T00:00:00.000Z' WHEN instr(`lastSignedIn`, 'T') = 0 THEN replace(`lastSignedIn`, ' ', 'T') || '.000Z' ELSE `lastSignedIn` END;
--> statement-breakpoint
UPDATE `projects`
SET
  `startDate` = CASE WHEN length(`startDate`) = 10 THEN `startDate` || 'T00:00:00.000Z' WHEN instr(`startDate`, 'T') = 0 THEN replace(`startDate`, ' ', 'T') || '.000Z' ELSE `startDate` END,
  `endDate` = CASE WHEN `endDate` IS NULL THEN NULL WHEN length(`endDate`) = 10 THEN `endDate` || 'T00:00:00.000Z' WHEN instr(`endDate`, 'T') = 0 THEN replace(`endDate`, ' ', 'T') || '.000Z' ELSE `endDate` END,
  `submittedAt` = CASE WHEN `submittedAt` IS NULL THEN NULL WHEN length(`submittedAt`) = 10 THEN `submittedAt` || 'T00:00:00.000Z' WHEN instr(`submittedAt`, 'T') = 0 THEN replace(`submittedAt`, ' ', 'T') || '.000Z' ELSE `submittedAt` END,
  `reviewedAt` = CASE WHEN `reviewedAt` IS NULL THEN NULL WHEN length(`reviewedAt`) = 10 THEN `reviewedAt` || 'T00:00:00.000Z' WHEN instr(`reviewedAt`, 'T') = 0 THEN replace(`reviewedAt`, ' ', 'T') || '.000Z' ELSE `reviewedAt` END,
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END,
  `updatedAt` = CASE WHEN length(`updatedAt`) = 10 THEN `updatedAt` || 'T00:00:00.000Z' WHEN instr(`updatedAt`, 'T') = 0 THEN replace(`updatedAt`, ' ', 'T') || '.000Z' ELSE `updatedAt` END;
--> statement-breakpoint
UPDATE `student_projects`
SET
  `submittedAt` = CASE WHEN `submittedAt` IS NULL THEN NULL WHEN length(`submittedAt`) = 10 THEN `submittedAt` || 'T00:00:00.000Z' WHEN instr(`submittedAt`, 'T') = 0 THEN replace(`submittedAt`, ' ', 'T') || '.000Z' ELSE `submittedAt` END,
  `reviewedAt` = CASE WHEN `reviewedAt` IS NULL THEN NULL WHEN length(`reviewedAt`) = 10 THEN `reviewedAt` || 'T00:00:00.000Z' WHEN instr(`reviewedAt`, 'T') = 0 THEN replace(`reviewedAt`, ' ', 'T') || '.000Z' ELSE `reviewedAt` END,
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END,
  `updatedAt` = CASE WHEN length(`updatedAt`) = 10 THEN `updatedAt` || 'T00:00:00.000Z' WHEN instr(`updatedAt`, 'T') = 0 THEN replace(`updatedAt`, ' ', 'T') || '.000Z' ELSE `updatedAt` END;
--> statement-breakpoint
UPDATE `project_members`
SET `joinedAt` = CASE WHEN length(`joinedAt`) = 10 THEN `joinedAt` || 'T00:00:00.000Z' WHEN instr(`joinedAt`, 'T') = 0 THEN replace(`joinedAt`, ' ', 'T') || '.000Z' ELSE `joinedAt` END;
--> statement-breakpoint
UPDATE `participation_requests`
SET
  `reviewedAt` = CASE WHEN `reviewedAt` IS NULL THEN NULL WHEN length(`reviewedAt`) = 10 THEN `reviewedAt` || 'T00:00:00.000Z' WHEN instr(`reviewedAt`, 'T') = 0 THEN replace(`reviewedAt`, ' ', 'T') || '.000Z' ELSE `reviewedAt` END,
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END;
--> statement-breakpoint
UPDATE `project_timeline`
SET
  `eventDate` = CASE WHEN length(`eventDate`) = 10 THEN `eventDate` || 'T00:00:00.000Z' WHEN instr(`eventDate`, 'T') = 0 THEN replace(`eventDate`, ' ', 'T') || '.000Z' ELSE `eventDate` END,
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END;
--> statement-breakpoint
UPDATE `notifications`
SET `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END;
--> statement-breakpoint
UPDATE `project_tasks`
SET
  `dueDate` = CASE WHEN `dueDate` IS NULL THEN NULL WHEN length(`dueDate`) = 10 THEN `dueDate` || 'T00:00:00.000Z' WHEN instr(`dueDate`, 'T') = 0 THEN replace(`dueDate`, ' ', 'T') || '.000Z' ELSE `dueDate` END,
  `createdAt` = CASE WHEN length(`createdAt`) = 10 THEN `createdAt` || 'T00:00:00.000Z' WHEN instr(`createdAt`, 'T') = 0 THEN replace(`createdAt`, ' ', 'T') || '.000Z' ELSE `createdAt` END,
  `updatedAt` = CASE WHEN length(`updatedAt`) = 10 THEN `updatedAt` || 'T00:00:00.000Z' WHEN instr(`updatedAt`, 'T') = 0 THEN replace(`updatedAt`, ' ', 'T') || '.000Z' ELSE `updatedAt` END;
--> statement-breakpoint
INSERT OR IGNORE INTO `tags` (`name`, `normalizedName`)
SELECT DISTINCT trim(json_each.value), lower(trim(json_each.value))
FROM `projects`, json_each(`projects`.`tags`)
WHERE json_valid(`projects`.`tags`) AND trim(json_each.value) <> '';
--> statement-breakpoint
INSERT OR IGNORE INTO `project_tags` (`projectId`, `tagId`)
SELECT `projects`.`id`, `tags`.`id`
FROM `projects`, json_each(`projects`.`tags`)
INNER JOIN `tags` ON `tags`.`normalizedName` = lower(trim(json_each.value))
WHERE json_valid(`projects`.`tags`) AND trim(json_each.value) <> '';
--> statement-breakpoint
DROP TRIGGER IF EXISTS `projects_fts_ai`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `projects_fts_ad`;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `projects_fts_au`;
--> statement-breakpoint
DROP TABLE IF EXISTS `projects_fts`;
--> statement-breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS `projects_fts` USING fts5(
  `title`,
  `description`,
  `tags`,
  content='projects',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER `projects_fts_ai` AFTER INSERT ON `projects` WHEN new.`deletedAt` IS NULL BEGIN
  INSERT INTO `projects_fts`(rowid, `title`, `description`, `tags`)
  VALUES (new.`id`, new.`title`, new.`description`, coalesce(new.`tags`, ''));
END;
--> statement-breakpoint
CREATE TRIGGER `projects_fts_ad` AFTER DELETE ON `projects` BEGIN
  INSERT INTO `projects_fts`(`projects_fts`, rowid, `title`, `description`, `tags`)
  VALUES('delete', old.`id`, old.`title`, old.`description`, coalesce(old.`tags`, ''));
END;
--> statement-breakpoint
CREATE TRIGGER `projects_fts_au` AFTER UPDATE ON `projects` BEGIN
  INSERT INTO `projects_fts`(`projects_fts`, rowid, `title`, `description`, `tags`)
  VALUES('delete', old.`id`, old.`title`, old.`description`, coalesce(old.`tags`, ''));
  INSERT INTO `projects_fts`(rowid, `title`, `description`, `tags`)
  SELECT new.`id`, new.`title`, new.`description`, coalesce(new.`tags`, '')
  WHERE new.`deletedAt` IS NULL;
END;
--> statement-breakpoint
INSERT INTO `projects_fts`(`projects_fts`) VALUES('rebuild');
