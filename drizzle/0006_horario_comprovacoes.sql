ALTER TABLE `project_expenses` ADD `documentNumber` text;--> statement-breakpoint
ALTER TABLE `project_expenses` ADD `receiptUrl` text;--> statement-breakpoint
ALTER TABLE `time_entries` ADD `startTime` text;--> statement-breakpoint
ALTER TABLE `time_entries` ADD `evidenceUrl` text;--> statement-breakpoint
-- ─── Regras escritas à mão (o drizzle-kit não modela gatilhos) ──────────────
-- Como na 0005, valem também contra scripts e várias instâncias gravando ao
-- mesmo tempo. Nenhum dado existente é alterado.

-- 1) Horário de início: HH:MM real e a atividade não pode passar da meia-noite.
CREATE TRIGGER IF NOT EXISTS `time_entries_start_time_valid_ins` BEFORE INSERT ON `time_entries`
WHEN NEW.`startTime` IS NOT NULL AND (
  length(NEW.`startTime`) <> 5 OR time(NEW.`startTime`) IS NOT NEW.`startTime` || ':00' OR
  CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER) + NEW.`minutes` > 1440)
BEGIN SELECT RAISE(ABORT, 'startTime inválido (use HH:MM; a atividade não pode passar da meia-noite)'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `time_entries_start_time_valid_upd` BEFORE UPDATE OF `startTime`, `minutes` ON `time_entries`
WHEN NEW.`startTime` IS NOT NULL AND (
  length(NEW.`startTime`) <> 5 OR time(NEW.`startTime`) IS NOT NEW.`startTime` || ':00' OR
  CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER) + NEW.`minutes` > 1440)
BEGIN SELECT RAISE(ABORT, 'startTime inválido (use HH:MM; a atividade não pode passar da meia-noite)'); END;--> statement-breakpoint

-- 2) A mesma pessoa não pode estar em duas atividades no mesmo horário
--    (registros rejeitados não contam).
CREATE TRIGGER IF NOT EXISTS `time_entries_no_overlap_ins` BEFORE INSERT ON `time_entries`
WHEN NEW.`startTime` IS NOT NULL AND NEW.`status` <> 'rejeitado' AND EXISTS (
  SELECT 1 FROM `time_entries` o
  WHERE o.`userId` = NEW.`userId` AND o.`workDate` = NEW.`workDate` AND o.`status` <> 'rejeitado'
    AND o.`startTime` IS NOT NULL
    AND CAST(substr(o.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(o.`startTime`, 4, 2) AS INTEGER)
        < CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER) + NEW.`minutes`
    AND CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER)
        < CAST(substr(o.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(o.`startTime`, 4, 2) AS INTEGER) + o.`minutes`)
BEGIN SELECT RAISE(ABORT, 'horário sobreposto a outro registro da mesma pessoa'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `time_entries_no_overlap_upd` BEFORE UPDATE OF `startTime`, `minutes`, `workDate`, `status`, `userId` ON `time_entries`
WHEN NEW.`startTime` IS NOT NULL AND NEW.`status` <> 'rejeitado' AND EXISTS (
  SELECT 1 FROM `time_entries` o
  WHERE o.`id` <> NEW.`id` AND o.`userId` = NEW.`userId` AND o.`workDate` = NEW.`workDate` AND o.`status` <> 'rejeitado'
    AND o.`startTime` IS NOT NULL
    AND CAST(substr(o.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(o.`startTime`, 4, 2) AS INTEGER)
        < CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER) + NEW.`minutes`
    AND CAST(substr(NEW.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(NEW.`startTime`, 4, 2) AS INTEGER)
        < CAST(substr(o.`startTime`, 1, 2) AS INTEGER) * 60 + CAST(substr(o.`startTime`, 4, 2) AS INTEGER) + o.`minutes`)
BEGIN SELECT RAISE(ABORT, 'horário sobreposto a outro registro da mesma pessoa'); END;--> statement-breakpoint

-- 3) Horas aprovadas: horário e comprovação também ficam imutáveis
--    (complementa time_entries_approved_immutable da 0005).
CREATE TRIGGER IF NOT EXISTS `time_entries_approved_evidence_immutable` BEFORE UPDATE OF `startTime`, `evidenceUrl` ON `time_entries`
WHEN OLD.`status` = 'aprovado' AND (
  NEW.`startTime` IS NOT OLD.`startTime` OR NEW.`evidenceUrl` IS NOT OLD.`evidenceUrl`)
BEGIN SELECT RAISE(ABORT, 'horas aprovadas não podem ser alteradas'); END;--> statement-breakpoint

-- 4) Links de comprovação só http(s): nada de javascript:, data: etc.
CREATE TRIGGER IF NOT EXISTS `time_entries_evidence_url_valid_ins` BEFORE INSERT ON `time_entries`
WHEN NEW.`evidenceUrl` IS NOT NULL AND (length(NEW.`evidenceUrl`) > 500 OR (
  lower(substr(NEW.`evidenceUrl`, 1, 8)) <> 'https://' AND lower(substr(NEW.`evidenceUrl`, 1, 7)) <> 'http://'))
BEGIN SELECT RAISE(ABORT, 'evidenceUrl deve começar com http:// ou https://'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `time_entries_evidence_url_valid_upd` BEFORE UPDATE OF `evidenceUrl` ON `time_entries`
WHEN NEW.`evidenceUrl` IS NOT NULL AND (length(NEW.`evidenceUrl`) > 500 OR (
  lower(substr(NEW.`evidenceUrl`, 1, 8)) <> 'https://' AND lower(substr(NEW.`evidenceUrl`, 1, 7)) <> 'http://'))
BEGIN SELECT RAISE(ABORT, 'evidenceUrl deve começar com http:// ou https://'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `project_expenses_receipt_url_valid_ins` BEFORE INSERT ON `project_expenses`
WHEN NEW.`receiptUrl` IS NOT NULL AND (length(NEW.`receiptUrl`) > 500 OR (
  lower(substr(NEW.`receiptUrl`, 1, 8)) <> 'https://' AND lower(substr(NEW.`receiptUrl`, 1, 7)) <> 'http://'))
BEGIN SELECT RAISE(ABORT, 'receiptUrl deve começar com http:// ou https://'); END;--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `project_expenses_receipt_url_valid_upd` BEFORE UPDATE OF `receiptUrl` ON `project_expenses`
WHEN NEW.`receiptUrl` IS NOT NULL AND (length(NEW.`receiptUrl`) > 500 OR (
  lower(substr(NEW.`receiptUrl`, 1, 8)) <> 'https://' AND lower(substr(NEW.`receiptUrl`, 1, 7)) <> 'http://'))
BEGIN SELECT RAISE(ABORT, 'receiptUrl deve começar com http:// ou https://'); END;--> statement-breakpoint

-- 5) Índice para os indicadores (horas por mês/situação em todo o campus).
CREATE INDEX IF NOT EXISTS `time_entries_status_date_idx` ON `time_entries` (`status`, `workDate`);
