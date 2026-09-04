import { createClient } from "@libsql/client";
import { eq, sql } from "drizzle-orm";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { participationRequests, projectMembers, projects, users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb, resetDbForTests } from "./db";
import { appRouter } from "./routers";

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
  const client = createClient({ url: process.env.DATABASE_URL ?? "" });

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
      openId: `fase6_${role}_${crypto.randomUUID()}`,
      email,
      name: `Usuário ${role}`,
      role,
      loginMethod: "local",
      lastSignedIn: new Date().toISOString(),
    })
    .returning({ id: users.id });

  if (!created) throw new Error("Não foi possível criar usuário de teste");
  return created.id;
}

async function createContext(userId: number): Promise<TrpcContext> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

  if (!user) throw new Error("Usuário de teste não encontrado");

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "nexus-academic-fase6-"));
  process.env.DATABASE_URL = toLibsqlFileUrl(path.join(tempDir, "sqlite.db"));
  resetDbForTests();

  await runMigrationFile("0000_opposite_deadpool.sql");
  await runMigrationFile("0001_integrity.sql");
  await runMigrationFile("0002_projects_fts.sql");
  await runMigrationFile("0003_modelo_dados.sql");
  await runMigrationFile("0004_editais_chamadas.sql");
  await runMigrationFile("0005_fase_4_completa.sql");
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

describe("bateria de segurança da fase 6", () => {
  it("bloqueia aluno em rotas exclusivas de professor e admin", async () => {
    const alunoId = await createUser("aluno", "aluno.bloqueado@fatec.sp.gov.br");
    const caller = appRouter.createCaller(await createContext(alunoId));

    await expect(caller.studentProjects.listPending()).rejects.toThrow();
    await expect(caller.calls.manageList({ page: 1, limit: 20 })).rejects.toThrow();
    await expect(caller.requests.allPending()).rejects.toThrow();
    await expect(caller.admin.users({ page: 1, limit: 20 })).rejects.toThrow();
  });

  it("impede que usuário altere projeto de terceiro", async () => {
    const professorId = await createUser(
      "professor",
      "professor.dono.fase6@fatec.sp.gov.br"
    );
    const outroProfessorId = await createUser(
      "professor",
      "professor.terceiro.fase6@fatec.sp.gov.br"
    );
    const ownerCaller = appRouter.createCaller(await createContext(professorId));
    const strangerCaller = appRouter.createCaller(
      await createContext(outroProfessorId)
    );

    const { projectId } = await ownerCaller.projects.create({
      title: "Projeto privado de segurança",
      description: "Projeto criado para validar bloqueio de edição por terceiro.",
      thematicArea: "Inteligência Artificial",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: false,
    });

    await expect(
      strangerCaller.projects.update({
        id: projectId,
        title: "Alteração indevida",
      })
    ).rejects.toThrow("Você não tem permissão para alterar este projeto.");
  });

  it("não exibe projeto privado, pausado ou pendente na vitrine pública", async () => {
    const professorId = await createUser(
      "professor",
      "professor.publico.fase6@fatec.sp.gov.br"
    );
    const caller = appRouter.createCaller(await createContext(professorId));

    await caller.projects.create({
      title: "Projeto visível ao visitante",
      description: "Projeto público aprovado e ativo para listagem pública.",
      thematicArea: "Ciência de Dados",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: true,
    });
    await caller.projects.create({
      title: "Projeto privado escondido",
      description: "Projeto privado não deve aparecer na vitrine pública.",
      thematicArea: "Ciência de Dados",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: false,
    });
    await caller.projects.create({
      title: "Projeto pausado escondido",
      description: "Projeto pausado não deve aparecer sem filtro explícito.",
      thematicArea: "Ciência de Dados",
      status: "em_pausa",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: true,
    });

    const db = await getDb();
    await db.insert(projects).values({
      ownerId: professorId,
      title: "Projeto pendente escondido",
      description: "Projeto aguardando revisão não entra na vitrine pública.",
      thematicArea: "Ciência de Dados",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: true,
      status: "ativo",
      approvalStatus: "pendente_aprovacao",
    });

    const publicCaller = appRouter.createCaller(createPublicContext());
    const result = await publicCaller.projects.list({ page: 1, limit: 20 });

    expect(result.total).toBe(1);
    expect(result.data.map(row => row.project.title)).toEqual([
      "Projeto visível ao visitante",
    ]);
  });

  it("rejeita leitura direta de projeto privado por visitante", async () => {
    const professorId = await createUser(
      "professor",
      "professor.privado.fase6@fatec.sp.gov.br"
    );
    const caller = appRouter.createCaller(await createContext(professorId));
    const { projectId } = await caller.projects.create({
      title: "Projeto reservado",
      description: "Projeto privado para validar acesso direto por URL.",
      thematicArea: "Robótica",
      startDate: "2026-03-01",
      maxMembers: 4,
      isPublic: false,
    });

    const publicCaller = appRouter.createCaller(createPublicContext());

    await expect(publicCaller.projects.byId({ id: projectId })).rejects.toThrow(
      "Este projeto é privado ou está em pausa."
    );
  });

  it("não deixa o limite de membros ser estourado por solicitação aprovada", async () => {
    const professorId = await createUser(
      "professor",
      "professor.limite.fase6@fatec.sp.gov.br"
    );
    const alunoInscritoId = await createUser(
      "aluno",
      "aluno.inscrito.fase6@fatec.sp.gov.br"
    );
    const alunoExcedenteId = await createUser(
      "aluno",
      "aluno.excedente.fase6@fatec.sp.gov.br"
    );
    const professorCaller = appRouter.createCaller(await createContext(professorId));
    const alunoCaller = appRouter.createCaller(await createContext(alunoExcedenteId));

    const { projectId } = await professorCaller.projects.create({
      title: "Projeto com uma vaga",
      description: "Projeto usado para validar limite de participantes.",
      thematicArea: "IoT",
      startDate: "2026-03-01",
      maxMembers: 1,
      isPublic: true,
    });
    await alunoCaller.requests.create({
      projectId,
      message: "Tenho interesse em participar quando houver vaga.",
    });
    await professorCaller.projects.addMember({
      projectId,
      userId: alunoInscritoId,
    });

    const db = await getDb();
    const [request] = await db
      .select()
      .from(participationRequests)
      .where(
        sql`${participationRequests.projectId} = ${projectId} AND ${participationRequests.userId} = ${alunoExcedenteId}`
      )
      .limit(1);

    if (!request) throw new Error("Solicitação de teste não criada");

    await expect(
      professorCaller.requests.review({
        id: request.id,
        projectId,
        status: "aprovado",
      })
    ).rejects.toThrow("Este projeto já atingiu o limite de participantes.");

    const members = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId));

    expect(members).toHaveLength(1);
  });
});
