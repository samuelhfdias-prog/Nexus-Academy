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
import { getDb } from "../server/db";
import { BASE_SKILLS, ensureUser, seedBaseSkills } from "../server/seed-core";

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    const r = await ensureUser(db, {
      email,
      password: process.env.SEED_ADMIN_PASSWORD,
      name: process.env.SEED_ADMIN_NAME ?? "Administrador",
      role: "admin",
    });
    console.log(
      r.created
        ? `✔ admin ${email} criado`
        : r.promoted
          ? `✔ ${email} promovido a admin`
          : `• ${email} já é admin`
    );
  } else {
    console.log("• SEED_ADMIN_EMAIL não definido: nenhum admin criado");
  }

  const n = await seedBaseSkills(db);
  console.log(
    `✔ ${n} competência(s) nova(s) (${BASE_SKILLS.length - n} já existiam)`
  );
}

main().then(
  () => process.exit(0),
  err => {
    console.error("✖ Seed falhou:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
);
