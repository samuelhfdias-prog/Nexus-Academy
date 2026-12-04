/**
 * Lógica de seed reutilizável (script `pnpm db:seed` e modo demonstração).
 */
import { eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { SKILL_CATEGORIES } from "@shared/const";
import { skills, users } from "../drizzle/schema";
import { hashPassword, validatePasswordStrength } from "./auth-local";
import type { Db } from "./db/client";

export const BASE_SKILLS: {
  name: string;
  category: (typeof SKILL_CATEGORIES)[number];
}[] = [
  { name: "Python", category: "Programação" },
  { name: "JavaScript/TypeScript", category: "Programação" },
  { name: "Java", category: "Programação" },
  { name: "SQL", category: "Dados" },
  { name: "Análise de Dados", category: "Dados" },
  { name: "Machine Learning", category: "Dados" },
  { name: "UI/UX Design", category: "Design" },
  { name: "Gestão de Projetos", category: "Gestão" },
  { name: "Arduino/Eletrônica", category: "Hardware" },
  { name: "Redes de Computadores", category: "Redes" },
  { name: "Segurança da Informação", category: "Segurança" },
  { name: "Docker", category: "DevOps" },
];

type Role = "aluno" | "professor" | "admin";

/**
 * Garante que o usuário exista com o papel indicado (idempotente).
 * Se já existe, só ajusta o papel (não troca a senha).
 */
export async function ensureUser(
  db: Db,
  opts: { email: string; password?: string; name: string; role: Role }
): Promise<{ id: number; created: boolean; promoted: boolean }> {
  const email = opts.email.trim().toLowerCase();
  const [existing] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  if (existing) {
    if (existing.role !== opts.role) {
      await db
        .update(users)
        .set({
          role: opts.role,
          sessionVersion: sql`${users.sessionVersion} + 1`,
        })
        .where(eq(users.id, existing.id));
      return { id: existing.id, created: false, promoted: true };
    }
    return { id: existing.id, created: false, promoted: false };
  }
  if (!opts.password) throw new Error(`Defina a senha para criar ${email}`);
  const check = validatePasswordStrength(opts.password, { email });
  if (!check.isValid)
    throw new Error(`Senha recusada: ${check.errors.join(" ")}`);
  const [row] = await db
    .insert(users)
    .values({
      openId: `local_${nanoid(32)}`,
      email,
      name: opts.name,
      role: opts.role,
      loginMethod: "local",
      passwordHash: await hashPassword(opts.password),
      lastSignedIn: new Date().toISOString(),
    })
    .returning({ id: users.id });
  return { id: row.id, created: true, promoted: false };
}

/** Insere as competências básicas que ainda não existem. Retorna quantas entraram. */
export async function seedBaseSkills(db: Db): Promise<number> {
  const res = await db
    .insert(skills)
    .values(BASE_SKILLS)
    .onConflictDoNothing({ target: skills.name })
    .returning();
  return res.length;
}
