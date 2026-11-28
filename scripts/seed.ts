/**
 * Seed inicial (idempotente): cria o primeiro administrador e as competências básicas.
 *
 * Por que existe: o cadastro público só cria alunos (correção de segurança da
 * Fase 1), e o antigo caminho para virar admin (OAuth do Manus) foi removido.
 *
 * Uso:
 *   SEED_ADMIN_EMAIL=admin@fatec.sp.gov.br SEED_ADMIN_PASSWORD='uma frase longa e única' pnpm db:seed
 *
 * - Se o e-mail já existe, apenas garante que o papel seja admin (não troca a senha).
 * - A senha passa pela mesma política do cadastro (mínimo 12 e não pode ser comum).
 */
import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { SKILL_CATEGORIES } from "../shared/const";
import { skills, users } from "../drizzle/schema";
import { hashPassword, validatePasswordStrength } from "../server/auth-local";
import { getDb } from "../server/db";

const BASE_SKILLS: {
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

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email) {
    const [existing] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email}`)
      .limit(1);
    if (existing) {
      if (existing.role !== "admin") {
        await db
          .update(users)
          .set({
            role: "admin",
            sessionVersion: sql`${users.sessionVersion} + 1`,
          })
          .where(eq(users.id, existing.id));
        console.log(`✔ ${email} promovido a admin`);
      } else {
        console.log(`• ${email} já é admin`);
      }
    } else {
      if (!password)
        throw new Error("Defina SEED_ADMIN_PASSWORD para criar o admin");
      const check = validatePasswordStrength(password, { email });
      if (!check.isValid)
        throw new Error(`Senha recusada: ${check.errors.join(" ")}`);
      await db.insert(users).values({
        openId: `local_${nanoid(32)}`,
        email,
        name: process.env.SEED_ADMIN_NAME ?? "Administrador",
        role: "admin",
        loginMethod: "local",
        passwordHash: await hashPassword(password),
        lastSignedIn: new Date().toISOString(),
      });
      console.log(`✔ admin ${email} criado`);
    }
  } else {
    console.log("• SEED_ADMIN_EMAIL não definido: nenhum admin criado");
  }

  const res = await db
    .insert(skills)
    .values(BASE_SKILLS)
    .onConflictDoNothing({ target: skills.name })
    .returning();
  console.log(
    `✔ ${res.length} competência(s) nova(s) (${BASE_SKILLS.length - res.length} já existiam)`
  );
}

main().then(
  () => process.exit(0),
  err => {
    console.error("✖ Seed falhou:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
);
