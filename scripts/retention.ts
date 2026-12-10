/**
 * Rotina de retenção e descarte (LGPD): apaga IP de registros com mais de 6
 * meses, notificações e pedidos recusados antigos, tokens vencidos etc.
 * Os prazos estão em shared/privacy.ts. O app já a dispara a cada 12 h (no
 * login); este script serve para agendar na VM (cron/systemd timer).
 *
 * Uso: node dist/retention.js
 */
import "dotenv/config";
import { runRetention } from "../server/services/retentionService";

runRetention()
  .then(result => {
    console.log(JSON.stringify({ ok: true, ...result }));
    process.exit(0);
  })
  .catch(err => {
    console.error(
      "Falha na retenção:",
      err instanceof Error ? err.message : err
    );
    process.exit(1);
  });
