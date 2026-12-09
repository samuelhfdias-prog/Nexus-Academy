-- ─── Integridade no próprio banco (escrito à mão) ───────────────────────────
-- As regras abaixo já são validadas pela aplicação. Aqui elas passam a valer
-- também contra scripts, bugs futuros e várias instâncias gravando ao mesmo
-- tempo (Turso): o comprovante de participação depende delas.
-- O drizzle-kit não modela gatilhos; eles vivem só nesta migração.
-- Nenhum dado existente é alterado: as regras só atuam em novas gravações.

-- 1) Índices nas chaves estrangeiras que ficaram sem cobertura (apagar um
--    pai obriga o SQLite a procurar filhos; sem índice vira varredura).
CREATE INDEX IF NOT EXISTS `user_skills_skill_idx` ON `user_skills` (`skillId`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `project_skills_skill_idx` ON `project_skills` (`skillId`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `time_entries_task_idx` ON `time_entries` (`taskId`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `time_entries_reviewed_by_idx` ON `time_entries` (`reviewedBy`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `participation_requests_reviewed_by_idx` ON `participation_requests` (`reviewedBy`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `project_tasks_created_by_idx` ON `project_tasks` (`createdBy`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `project_timeline_created_by_idx` ON `project_timeline` (`createdBy`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `project_expenses_created_by_idx` ON `project_expenses` (`createdBy`);--> statement-breakpoint

-- 2) Datas de calendário válidas (AAAA-MM-DD real; "2026-02-30" é recusada).
CREATE TRIGGER IF NOT EXISTS `time_entries_work_date_valid_ins` BEFORE INSERT ON `time_entries`
WHEN date(NEW.`workDate`) IS NOT NEW.`workDate`
BEGIN SELECT RAISE(ABORT, 'workDate inválida (use AAAA-MM-DD)'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `time_entries_work_date_valid_upd` BEFORE UPDATE OF `workDate` ON `time_entries`
WHEN date(NEW.`workDate`) IS NOT NEW.`workDate`
BEGIN SELECT RAISE(ABORT, 'workDate inválida (use AAAA-MM-DD)'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `project_expenses_spent_on_valid_ins` BEFORE INSERT ON `project_expenses`
WHEN date(NEW.`spentOn`) IS NOT NEW.`spentOn`
BEGIN SELECT RAISE(ABORT, 'spentOn inválida (use AAAA-MM-DD)'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `project_expenses_spent_on_valid_upd` BEFORE UPDATE OF `spentOn` ON `project_expenses`
WHEN date(NEW.`spentOn`) IS NOT NEW.`spentOn`
BEGIN SELECT RAISE(ABORT, 'spentOn inválida (use AAAA-MM-DD)'); END;--> statement-breakpoint

-- 3) Teto de 16 h por pessoa/dia (soma de todos os projetos, sem as rejeitadas),
--    atômico no banco: vale mesmo com instâncias concorrentes.
CREATE TRIGGER IF NOT EXISTS `time_entries_daily_cap_ins` BEFORE INSERT ON `time_entries`
WHEN NEW.`status` <> 'rejeitado' AND (
  SELECT COALESCE(SUM(`minutes`), 0) FROM `time_entries`
  WHERE `userId` = NEW.`userId` AND `workDate` = NEW.`workDate` AND `status` <> 'rejeitado'
) + NEW.`minutes` > 960
BEGIN SELECT RAISE(ABORT, 'limite de 16h por dia excedido'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `time_entries_daily_cap_upd` BEFORE UPDATE OF `minutes`, `workDate`, `status`, `userId` ON `time_entries`
WHEN NEW.`status` <> 'rejeitado' AND (
  SELECT COALESCE(SUM(`minutes`), 0) FROM `time_entries`
  WHERE `userId` = NEW.`userId` AND `workDate` = NEW.`workDate` AND `status` <> 'rejeitado' AND `id` <> NEW.`id`
) + NEW.`minutes` > 960
BEGIN SELECT RAISE(ABORT, 'limite de 16h por dia excedido'); END;--> statement-breakpoint

-- 4) Horas aprovadas: conteúdo imutável (status e revisão podem mudar; taskId e
--    reviewedBy ficam de fora porque ON DELETE SET NULL também os atualiza).
CREATE TRIGGER IF NOT EXISTS `time_entries_approved_immutable` BEFORE UPDATE OF `projectId`, `userId`, `workDate`, `minutes`, `description` ON `time_entries`
WHEN OLD.`status` = 'aprovado' AND (
  NEW.`projectId` IS NOT OLD.`projectId` OR NEW.`userId` IS NOT OLD.`userId` OR
  NEW.`workDate` IS NOT OLD.`workDate` OR NEW.`minutes` IS NOT OLD.`minutes` OR
  NEW.`description` IS NOT OLD.`description`)
BEGIN SELECT RAISE(ABORT, 'horas aprovadas não podem ser alteradas'); END;--> statement-breakpoint

-- 5) Ninguém aprova ou rejeita as próprias horas.
CREATE TRIGGER IF NOT EXISTS `time_entries_no_self_review` BEFORE UPDATE OF `status`, `reviewedBy` ON `time_entries`
WHEN NEW.`status` IN ('aprovado', 'rejeitado') AND NEW.`reviewedBy` = NEW.`userId`
BEGIN SELECT RAISE(ABORT, 'não é permitido revisar as próprias horas'); END;--> statement-breakpoint

-- 6) Comprovantes: o instantâneo e seu hash nunca mudam; só se pode revogar
--    (e a revogação é irreversível).
CREATE TRIGGER IF NOT EXISTS `participation_reports_snapshot_immutable` BEFORE UPDATE OF `code`, `userId`, `payload`, `payloadHash`, `issuedAt` ON `participation_reports`
WHEN NEW.`code` IS NOT OLD.`code` OR NEW.`userId` IS NOT OLD.`userId` OR
  NEW.`payload` IS NOT OLD.`payload` OR NEW.`payloadHash` IS NOT OLD.`payloadHash` OR
  NEW.`issuedAt` IS NOT OLD.`issuedAt`
BEGIN SELECT RAISE(ABORT, 'o conteúdo de um comprovante emitido não pode ser alterado'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `participation_reports_revocation_final` BEFORE UPDATE OF `revokedAt` ON `participation_reports`
WHEN OLD.`revokedAt` IS NOT NULL AND NEW.`revokedAt` IS NOT OLD.`revokedAt`
BEGIN SELECT RAISE(ABORT, 'a revogação de um comprovante é irreversível'); END;
