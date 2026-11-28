/**
 * Harness de testes de integração com banco SQLite REAL.
 *
 * Diferente dos testes antigos (que mockam o módulo ./db), aqui cada arquivo
 * de teste recebe um arquivo SQLite temporário com todas as migrações do
 * drizzle aplicadas. Assim, bugs de tipo/coluna e de autorização aparecem
 * exatamente como apareceriam em produção.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { users, type User } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";

type Role = "aluno" | "professor" | "admin";

export type CookieJar = { set: Record<string, string>; cleared: string[] };

let dbFile: string | null = null;

/** Cria um banco temporário, aponta DATABASE_URL para ele e aplica migrações. */
export async function setupTestDb() {
  dbFile = path.join(os.tmpdir(), `nexus-test-${nanoid(8)}.db`);
  process.env.DATABASE_URL = `file:${dbFile}`;
  const { getDb, resetDbForTests } = await import("../db");
  resetDbForTests();
  const db = await getDb();
  if (!db) throw new Error("DB de teste indisponível");
  await migrate(db, {
    migrationsFolder: path.resolve(import.meta.dirname, "../../drizzle"),
  });
  return db;
}

export async function teardownTestDb() {
  const { resetDbForTests } = await import("../db");
  resetDbForTests();
  if (dbFile) {
    for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`])
      fs.rmSync(f, { force: true });
  }
}

/** Insere um usuário diretamente no banco (sem passar pela API). */
export async function createUser(
  role: Role,
  overrides: Partial<User> = {}
): Promise<User> {
  const { getDb } = await import("../db");
  const db = (await getDb())!;
  const openId = `local_${nanoid(16)}`;
  await db.insert(users).values({
    openId,
    name: overrides.name ?? `${role}-${nanoid(4)}`,
    email: overrides.email ?? `${nanoid(8)}@teste.dev`,
    role,
    loginMethod: "local",
    passwordHash:
      overrides.passwordHash ??
      "$2b$12$abcdefghijklmnopqrstuuJ7tA4gk1q0Wl7c0yqY8b9bFQp0u1J2y",
    lastSignedIn: new Date().toISOString(),
  });
  const [u] = await db.select().from(users).where(eq(users.openId, openId));
  return u;
}

/** Contexto tRPC com cookies capturados (para inspecionar Set-Cookie). */
export function makeCtx(
  user: User | null,
  jar: CookieJar = { set: {}, cleared: [] }
): TrpcContext {
  return {
    user,
    req: {
      protocol: "https",
      headers: {},
      ip: `10.0.0.${Math.floor(Math.random() * 250)}`,
    } as unknown as TrpcContext["req"],
    res: {
      cookie: (name: string, value: string) => {
        jar.set[name] = value;
      },
      clearCookie: (name: string) => {
        jar.cleared.push(name);
      },
    } as unknown as TrpcContext["res"],
  };
}

export async function callerFor(user: User | null, jar?: CookieJar) {
  const { appRouter } = await import("../routers");
  return appRouter.createCaller(makeCtx(user, jar));
}

/** Varre um objeto recursivamente procurando chaves sensíveis. */
export function findSensitiveKeys(
  value: unknown,
  keys = [
    "passwordHash",
    "failedLoginAttempts",
    "lockedUntil",
    "lastFailedLogin",
    "sessionVersion",
  ]
): string[] {
  const found: string[] = [];
  const seen = new Set<unknown>();
  const walk = (v: unknown, p: string) => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    for (const [k, child] of Object.entries(v as Record<string, unknown>)) {
      if (keys.includes(k)) found.push(`${p}.${k}`);
      walk(child, `${p}.${k}`);
    }
  };
  walk(value, "$");
  return found;
}
