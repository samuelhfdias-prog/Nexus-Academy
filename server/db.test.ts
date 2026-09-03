import { createClient } from "@libsql/client";
import { sql } from "drizzle-orm";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { projects, studentProjects, users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import {
  createProject,
  createStudentProject,
  getDb,
  getProjects,
  resetDbForTests,
} from "./db";

let tempDir = "";
const originalDatabaseUrl = process.env.DATABASE_URL;

function toLibsqlFileUrl(filePath: string) {
  return `file:${filePath.replace(/\\/g, "/")}`;
}

async function runMigrationFile(fileName: string) {
  const migrationSql = await readFile(
    path.join(process.cwd(), "drizzle", fileName),
    "utf8"
  );
  const client = createClient({ url: process.env.DATABASE_URL! });

  try {
    for (const statement of migrationSql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed) {
        await client.execute(trimmed);
      }
    }
  } finally {
    client.close();
  }
}

async function createUser(
  role: "aluno" | "professor" | "admin",
  email: string
) {
  const db = await getDb();
  const [created] = await db
    .insert(users)
    .values({
      openId: `test_${role}_${crypto.randomUUID()}`,
      email,
      name: `Usuário ${role}`,
      role,
      loginMethod: "local",
      lastSignedIn: new Date().toISOString(),
    })
    .returning({ id: users.id });

  if (!created) throw new Error("Failed to seed user");
  return created.id;
}

function createContext(
  userId: number,
  role: "aluno" | "professor" | "admin"
): TrpcContext {
  const now = new Date().toISOString();

  return {
    user: {
      id: userId,
      openId: `ctx_${userId}`,
      email: `ctx-${userId}@fatec.sp.gov.br`,
      name: "Usuário de teste",
      loginMethod: "local",
      role,
      bio: null,
      avatarUrl: null,
      institution: null,
      course: null,
      semester: null,
      birthDate: null,
      passwordHash: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastFailedLogin: null,
      createdAt: now,
      updatedAt: now,
      lastSignedIn: now,
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "nexus-academic-"));
  process.env.DATABASE_URL = toLibsqlFileUrl(path.join(tempDir, "sqlite.db"));
  resetDbForTests();

  await runMigrationFile("0000_opposite_deadpool.sql");
  await runMigrationFile("0001_integrity.sql");
  resetDbForTests();
});

afterEach(async () => {
  resetDbForTests();
  process.env.DATABASE_URL = originalDatabaseUrl;
  await new Promise(resolve => setTimeout(resolve, 25));
  await rm(tempDir, { recursive: true, force: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "EBUSY" && error.code !== "EPERM") {
        throw error;
      }
    }
  );
});

describe("database foundation", () => {
  it("propaga falha de banco em vez de retornar lista vazia", async () => {
    process.env.DATABASE_URL = toLibsqlFileUrl(
      path.join(tempDir, "missing", "sqlite.db")
    );
    resetDbForTests();

    await expect(getProjects()).rejects.toThrow();
  });

  it("não mostra projetos pendentes na listagem pública", async () => {
    const ownerId = await createUser("professor", "professor@fatec.sp.gov.br");

    await createProject({
      title: "Projeto aprovado",
      description: "Projeto público e aprovado para exibição.",
      thematicArea: "Inteligência Artificial",
      approvalStatus: "aprovado",
      status: "ativo",
      ownerId,
      startDate: "2026-01-01",
      isPublic: true,
    });

    await createProject({
      title: "Projeto pendente",
      description: "Projeto ainda aguardando aprovação.",
      thematicArea: "Ciência de Dados",
      approvalStatus: "pendente_aprovacao",
      status: "ativo",
      ownerId,
      startDate: "2026-01-01",
      isPublic: true,
    });

    const result = await getProjects();

    expect(result.total).toBe(1);
    expect(result.data.map(row => row.project.title)).toEqual([
      "Projeto aprovado",
    ]);
  });

  it("busca projetos normalizando acentos e letras maiúsculas", async () => {
    const ownerId = await createUser(
      "professor",
      "professor.busca@fatec.sp.gov.br"
    );

    await createProject({
      title: "Pesquisa em Inovação Acadêmica",
      description: "Projeto público para testar busca por texto normalizado.",
      thematicArea: "Educação",
      approvalStatus: "aprovado",
      status: "ativo",
      ownerId,
      startDate: "2026-01-01",
      isPublic: true,
      tags: JSON.stringify(["Edital", "Bolsa"]),
    });

    await createProject({
      title: "Robótica para manufatura",
      description: "Projeto público fora do termo pesquisado.",
      thematicArea: "Robótica",
      approvalStatus: "aprovado",
      status: "ativo",
      ownerId,
      startDate: "2026-01-01",
      isPublic: true,
    });

    const result = await getProjects({ search: "INOVACAO academica" });

    expect(result.total).toBe(1);
    expect(result.data[0]?.project.title).toBe("Pesquisa em Inovação Acadêmica");
  });

  it("faz rollback quando aprovar proposta falha no meio do fluxo", async () => {
    const studentId = await createUser("aluno", "aluno@fatec.sp.gov.br");
    const professorId = await createUser(
      "professor",
      "orientador@fatec.sp.gov.br"
    );
    const studentProjectId = await createStudentProject({
      title: "Protótipo agro inteligente",
      description: "Proposta de pesquisa aplicada para monitoramento agrícola.",
      thematicArea: "Agronegócio",
      studentId,
      status: "pendente_aprovacao",
      submittedAt: new Date().toISOString(),
      suggestedMaxMembers: 5,
    });

    const db = await getDb();
    await db.run(
      sql.raw(`
      CREATE TRIGGER fail_project_member_insert
      BEFORE INSERT ON project_members
      BEGIN
        SELECT RAISE(FAIL, 'forced member failure');
      END;
    `)
    );

    const caller = appRouter.createCaller(
      createContext(professorId, "professor")
    );

    await expect(
      caller.studentProjects.review({
        studentProjectId,
        approved: true,
        becomeAdvisor: true,
        maxMembers: 5,
      })
    ).rejects.toThrow();

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(projects);
    const [proposal] = await db
      .select()
      .from(studentProjects)
      .where(sql`${studentProjects.id} = ${studentProjectId}`)
      .limit(1);

    expect(Number(count)).toBe(0);
    expect(proposal?.status).toBe("pendente_aprovacao");
    expect(proposal?.linkedProjectId).toBeNull();
  });
});
