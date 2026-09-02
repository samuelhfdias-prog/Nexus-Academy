UPDATE `users`
SET `email` = lower(trim(`email`))
WHERE `email` IS NOT NULL;
--> statement-breakpoint
UPDATE `users`
SET `email` = NULL
WHERE `email` IS NOT NULL
  AND `id` NOT IN (
    SELECT min(`id`)
    FROM `users`
    WHERE `email` IS NOT NULL
    GROUP BY `email`
  );
--> statement-breakpoint
DELETE FROM `user_skills`
WHERE `id` IN (
  SELECT `id`
  FROM (
    SELECT
      `id`,
      row_number() OVER (
        PARTITION BY `userId`, `skillId`
        ORDER BY `id`
      ) AS `duplicate_rank`
    FROM `user_skills`
  )
  WHERE `duplicate_rank` > 1
);
--> statement-breakpoint
DELETE FROM `project_skills`
WHERE `id` IN (
  SELECT `id`
  FROM (
    SELECT
      `id`,
      row_number() OVER (
        PARTITION BY `projectId`, `skillId`
        ORDER BY `id`
      ) AS `duplicate_rank`
    FROM `project_skills`
  )
  WHERE `duplicate_rank` > 1
);
--> statement-breakpoint
DELETE FROM `project_members`
WHERE `id` IN (
  SELECT `id`
  FROM (
    SELECT
      `id`,
      row_number() OVER (
        PARTITION BY `projectId`, `userId`
        ORDER BY `id`
      ) AS `duplicate_rank`
    FROM `project_members`
  )
  WHERE `duplicate_rank` > 1
);
--> statement-breakpoint
DELETE FROM `participation_requests`
WHERE `status` = 'pendente'
  AND `id` IN (
    SELECT `id`
    FROM (
      SELECT
        `id`,
        row_number() OVER (
          PARTITION BY `projectId`, `userId`
          ORDER BY `id`
        ) AS `duplicate_rank`
      FROM `participation_requests`
      WHERE `status` = 'pendente'
    )
    WHERE `duplicate_rank` > 1
  );
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`) WHERE `email` IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `user_skills_user_skill_unique` ON `user_skills` (`userId`, `skillId`);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_skills_project_skill_unique` ON `project_skills` (`projectId`, `skillId`);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_members_project_user_unique` ON `project_members` (`projectId`, `userId`);
--> statement-breakpoint
CREATE UNIQUE INDEX `participation_requests_pending_unique` ON `participation_requests` (`projectId`, `userId`) WHERE `status` = 'pendente';
