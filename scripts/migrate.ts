/**
 * Aplica as migrações pendentes usando só dependências de produção
 * (drizzle-orm), sem o drizzle-kit. Usado no início do contêiner.
 *
 * Seguro de rodar a cada deploy: migrações já aplicadas são ignoradas, e cada
 * migração roda numa transação (se falhar, nada é alterado).
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { getDb } from "../server/db";

async function main() {
  const url = process.env.DATABASE_URL || "file:./sqlite.db";
  if (url.startsWith("file:")) {
    // Garante que a pasta do arquivo exista (ex.: o disco persistente montado em /data).
    fs.mkdirSync(path.dirname(path.resolve(url.slice("file:".length))), {
      recursive: true,
    });
  }
  const migrationsFolder =
    process.env.MIGRATIONS_DIR ??
    path.resolve(import.meta.dirname, "../drizzle");
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  await migrate(db, { migrationsFolder });
  console.log(`✔ Migrações aplicadas (${migrationsFolder})`);
}

main().then(
  () => process.exit(0),
  err => {
    console.error(
      "✖ Migração falhou; nada foi alterado:",
      err instanceof Error ? err.message : err
    );
    process.exit(1);
  }
);
