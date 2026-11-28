/**
 * Prepara um banco SQLite novo para os testes E2E: aplica as migrações reais e
 * cria admin, professora, um projeto aprovado e competências.
 * Roda antes do servidor (ver webServer em playwright.config.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { nanoid } from "nanoid";
import { projects, skills, users } from "../drizzle/schema";
import { hashPassword } from "../server/auth-local";
import { getDb } from "../server/db";
import { ADMIN, PROFESSOR, PROJECT_TITLE } from "./fixtures";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url?.startsWith("file:") || !url.includes(".tmp")) {
    throw new Error(
      `DATABASE_URL de E2E inesperado (${url}); recuso apagar outro banco.`
    );
  }
  const file = url.slice("file:".length);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const f of [file, `${file}-wal`, `${file}-shm`])
    fs.rmSync(f, { force: true });

  const db = (await getDb())!;
  await migrate(db, {
    migrationsFolder: path.resolve(import.meta.dirname, "../drizzle"),
  });

  const ids: Record<string, number> = {};
  for (const [key, u, role] of [
    ["admin", ADMIN, "admin"],
    ["prof", PROFESSOR, "professor"],
  ] as const) {
    const [row] = await db
      .insert(users)
      .values({
        openId: `local_${nanoid(24)}`,
        email: u.email,
        name: u.name,
        role,
        loginMethod: "local",
        passwordHash: await hashPassword(u.password),
        lastSignedIn: new Date().toISOString(),
      })
      .returning({ id: users.id });
    ids[key] = row.id;
  }

  await db.insert(projects).values({
    title: PROJECT_TITLE,
    description:
      "Sensores de umidade de baixo custo para irrigação automática da horta da FATEC.",
    thematicArea: "IoT",
    ownerId: ids.prof,
    startDate: "2026-02-01",
    approvalStatus: "aprovado",
    maxMembers: 5,
  });
  await db.insert(skills).values([
    { name: "Python", category: "Programação" },
    { name: "Arduino/Eletrônica", category: "Hardware" },
  ]);
  console.log("[e2e] banco preparado:", file);
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
