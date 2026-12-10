/**
 * Backup do banco SQLite: gera uma cópia consistente com `VACUUM INTO`
 * (segura mesmo com o app gravando ao mesmo tempo) e mantém só as N mais recentes.
 *
 * Uso: node dist/backup.js   (BACKUP_DIR e BACKUP_KEEP opcionais)
 *
 * Atenção: a cópia fica no MESMO disco do banco. Protege contra exclusão
 * acidental e corrupção, não contra perda do disco/servidor; baixe cópias
 * periodicamente para fora do servidor (ver deploy/oracle/README.md).
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

async function main() {
  const url = process.env.DATABASE_URL || "file:./sqlite.db";
  if (!url.startsWith("file:"))
    throw new Error("Backup por arquivo só funciona com DATABASE_URL=file:…");
  const dbFile = path.resolve(url.slice("file:".length));
  const dir = path.resolve(
    process.env.BACKUP_DIR ?? path.join(path.dirname(dbFile), "backups")
  );
  const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 7));
  // Cópias do banco contêm todos os dados pessoais: só o dono lê.
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);

  const stamp = new Date()
    .toISOString()
    .replace(/[:]/g, "-")
    .replace(/\..+$/, "");
  const target = path.join(dir, `nexus-${stamp}.db`);
  const client = createClient({ url });
  // Caminho passado como literal SQL: escapa aspas simples.
  await client.execute(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  client.close();
  fs.chmodSync(target, 0o600);

  const all = fs
    .readdirSync(dir)
    .filter(f => /^nexus-.*\.db$/.test(f))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep)))
    fs.rmSync(path.join(dir, old));

  const kb = Math.round(fs.statSync(target).size / 1024);
  console.log(
    `✔ Backup criado: ${target} (${kb} KB); mantendo os ${keep} mais recentes`
  );
}

main().then(
  () => process.exit(0),
  err => {
    console.error(
      "✖ Backup falhou:",
      err instanceof Error ? err.message : err
    );
    process.exit(1);
  }
);
