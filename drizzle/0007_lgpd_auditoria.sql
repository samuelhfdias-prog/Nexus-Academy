CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`actorId` integer,
	`action` text NOT NULL,
	`targetType` text,
	`targetId` integer,
	`projectId` integer,
	`ip` text,
	`meta` text,
	FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_log_at_idx` ON `audit_log` (`at`);--> statement-breakpoint
CREATE INDEX `audit_log_actor_idx` ON `audit_log` (`actorId`,`at`);--> statement-breakpoint
CREATE INDEX `audit_log_action_idx` ON `audit_log` (`action`,`at`);--> statement-breakpoint
ALTER TABLE `users` ADD `privacyVersion` text;--> statement-breakpoint
ALTER TABLE `users` ADD `privacyAcceptedAt` text;--> statement-breakpoint
ALTER TABLE `users` ADD `deletedAt` text;--> statement-breakpoint
-- Trilha de auditoria imutável: nenhum campo muda, exceto apagar o IP
-- (retenção) ou o autor virar NULL se a conta for removida fisicamente.
CREATE TRIGGER IF NOT EXISTS `audit_log_immutable` BEFORE UPDATE OF `id`, `at`, `action`, `targetType`, `targetId`, `projectId`, `meta` ON `audit_log`
BEGIN
  SELECT RAISE(ABORT, 'Registro de auditoria não pode ser alterado');
END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `audit_log_ip_only_erased` BEFORE UPDATE OF `ip` ON `audit_log`
WHEN NEW.`ip` IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'O IP da auditoria só pode ser apagado');
END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `audit_log_actor_only_erased` BEFORE UPDATE OF `actorId` ON `audit_log`
WHEN NEW.`actorId` IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'O autor da auditoria não pode ser trocado');
END;--> statement-breakpoint
-- Exclusão só depois do prazo de guarda (5 anos).
CREATE TRIGGER IF NOT EXISTS `audit_log_retention_only` BEFORE DELETE ON `audit_log`
WHEN OLD.`at` >= datetime('now', '-5 years')
BEGIN
  SELECT RAISE(ABORT, 'Registro de auditoria dentro do prazo de guarda');
END;--> statement-breakpoint
-- Minimização (LGPD art. 6º, III): a data de nascimento não serve a nenhuma
-- funcionalidade e deixa de ser coletada; os valores existentes são apagados.
UPDATE `users` SET `birthDate` = NULL WHERE `birthDate` IS NOT NULL;
