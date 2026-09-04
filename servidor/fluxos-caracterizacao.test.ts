import { createClient } from "@libsql/client";
import { eq, sql } from "drizzle-orm";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  notifications,
  participationRequests,
  projectMembers,
  projects,
  studentProjects,
  users,
} from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { loginUser, registerUser } from "./auth-local";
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

async function criarUsuario(
  role: "aluno" | "professor" | "admin",
  email: string
) {
  const db = await getDb();
  const [created] = await db
    .insert(users)
    .values({
      openId: `fluxo_${role}_${crypto.randomUUID()}`,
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

async function contextoDoUsuario(userId: number): Promise<TrpcContext> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

  if (!user) throw new Error("Usuário de teste não encontrado");

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

beforeEach(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "nexus-academic-fluxos-"));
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

describe("fluxos de caracterização", () => {
  it("login local autentica usuário registrado com senha válida", async () => {
    const email = "aluno.login@fatec.sp.gov.br";
    const password = "SenhaForte@123";

    const cadastro = await registerUser(
      email,
      password,
      "Aluno Login",
      "aluno"
    );
    const login = await loginUser(email, password);

    expect(cadastro.success).toBe(true);
    expect(login.success).toBe(true);
    expect(login.user).toMatchObject({
      email,
      name: "Aluno Login",
      role: "aluno",
    });
  });

  it("professor cadastra projeto oficial já aprovado", async () => {
    const professorId = await criarUsuario(
      "professor",
      "professor.criador@fatec.sp.gov.br"
    );
    const caller = appRouter.createCaller(await contextoDoUsuario(professorId));

    const result = await caller.projects.create({
      title: "Projeto de visão computacional",
      description: "Pesquisa aplicada para controle de qualidade em linha.",
      thematicArea: "Inteligência Artificial",
      startDate: "2026-03-01",
      maxMembers: 6,
    });

    const db = await getDb();
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, result.projectId))
      .limit(1);

    expect(result.success).toBe(true);
    expect(project).toMatchObject({
      ownerId: professorId,
      approvalStatus: "aprovado",
      status: "ativo",
      isPublic: true,
      maxMembers: 6,
    });
  });

  it("aluno cria proposta em rascunho e submete para revisão", async () => {
    const alunoId = await criarUsuario("aluno", "aluno.proposta@fatec.sp.gov.br");
    const caller = appRouter.createCaller(await contextoDoUsuario(alunoId));

    const created = await caller.studentProjects.create({
      title: "Protótipo IoT para laboratório",
      description: "Proposta para monitorar equipamentos de laboratório.",
      thematicArea: "IoT",
      tags: ["IoT", "Laboratório"],
      suggestedMaxMembers: 4,
    });

    let db = await getDb();
    const [draft] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, created.studentProjectId))
      .limit(1);
    expect(draft?.status).toBe("rascunho");

    const submitted = await caller.studentProjects.submit({
      studentProjectId: created.studentProjectId,
    });

    db = await getDb();
    const [proposal] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, created.studentProjectId))
      .limit(1);

    expect(submitted.success).toBe(true);
    expect(proposal?.status).toBe("pendente_aprovacao");
    expect(proposal?.submittedAt).toBeTruthy();
  });

  it("professor aprova proposta de aluno e gera projeto oficial", async () => {
    const alunoId = await criarUsuario("aluno", "aluno.aprovado@fatec.sp.gov.br");
    const professorId = await criarUsuario(
      "professor",
      "professor.aprovador@fatec.sp.gov.br"
    );
    const alunoCaller = appRouter.createCaller(await contextoDoUsuario(alunoId));
    const professorCaller = appRouter.createCaller(
      await contextoDoUsuario(professorId)
    );

    const created = await alunoCaller.studentProjects.create({
      title: "Sistema de irrigação inteligente",
      description: "Pesquisa aplicada com sensores para agricultura.",
      thematicArea: "Agronegócio",
      tags: ["Sensores"],
      suggestedMaxMembers: 5,
    });
    await alunoCaller.studentProjects.submit({
      studentProjectId: created.studentProjectId,
    });

    const reviewed = await professorCaller.studentProjects.review({
      studentProjectId: created.studentProjectId,
      approved: true,
      becomeAdvisor: true,
      maxMembers: 5,
    });

    const db = await getDb();
    const [proposal] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, created.studentProjectId))
      .limit(1);
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, reviewed.linkedProjectId))
      .limit(1);
    const [member] = await db
      .select()
      .from(projectMembers)
      .where(
        sql`${projectMembers.projectId} = ${reviewed.linkedProjectId} AND ${projectMembers.userId} = ${alunoId}`
      )
      .limit(1);
    const [notification] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, alunoId))
      .limit(1);

    expect(reviewed.success).toBe(true);
    expect(proposal).toMatchObject({
      status: "aprovado",
      reviewedBy: professorId,
      linkedProjectId: reviewed.linkedProjectId,
    });
    expect(project).toMatchObject({
      ownerId: professorId,
      approvalStatus: "aprovado",
      status: "ativo",
    });
    expect(member).toMatchObject({
      userId: alunoId,
      memberRole: "proponente",
    });
    expect(notification?.title).toBe("Proposta Aprovada");
  });

  it("dono do projeto aprova solicitação pendente e aluno vira membro", async () => {
    const alunoId = await criarUsuario(
      "aluno",
      "aluno.solicitante@fatec.sp.gov.br"
    );
    const professorId = await criarUsuario(
      "professor",
      "professor.dono@fatec.sp.gov.br"
    );
    const professorCaller = appRouter.createCaller(
      await contextoDoUsuario(professorId)
    );
    const alunoCaller = appRouter.createCaller(await contextoDoUsuario(alunoId));
    const projectResult = await professorCaller.projects.create({
      title: "Laboratório de prototipagem",
      description: "Projeto com vagas para estudantes desenvolverem protótipos.",
      thematicArea: "Robótica",
      startDate: "2026-04-01",
      maxMembers: 3,
    });
    const requested = await alunoCaller.requests.create({
      projectId: projectResult.projectId,
      message: "Tenho interesse em participar do projeto.",
    });

    expect(requested.success).toBe(true);

    const db = await getDb();
    const [createdRequest] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.userId, alunoId))
      .limit(1);

    if (!createdRequest) {
      throw new Error("Solicitação de participação não foi criada");
    }

    const reviewed = await professorCaller.requests.review({
      id: createdRequest.id,
      projectId: projectResult.projectId,
      status: "aprovado",
    });

    const [request] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.id, createdRequest.id))
      .limit(1);
    const [member] = await db
      .select()
      .from(projectMembers)
      .where(
        sql`${projectMembers.projectId} = ${projectResult.projectId} AND ${projectMembers.userId} = ${alunoId}`
      )
      .limit(1);
    const [notification] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, alunoId))
      .limit(1);

    expect(reviewed.success).toBe(true);
    expect(request).toMatchObject({
      status: "aprovado",
      reviewedBy: professorId,
    });
    expect(member).toMatchObject({
      projectId: projectResult.projectId,
      userId: alunoId,
    });
    expect(notification?.title).toBe("Solicitação Aprovada");
  });

  it("dono do projeto não consegue solicitar participação no próprio projeto", async () => {
    const professorId = await criarUsuario(
      "professor",
      "professor.sem-auto-solicitacao@fatec.sp.gov.br"
    );
    const professorCaller = appRouter.createCaller(
      await contextoDoUsuario(professorId)
    );
    const projectResult = await professorCaller.projects.create({
      title: "Pesquisa em manufatura digital",
      description: "Projeto público para desenvolvimento de protótipos industriais.",
      thematicArea: "Robótica",
      startDate: "2026-05-01",
      maxMembers: 3,
    });

    await expect(
      professorCaller.requests.create({
        projectId: projectResult.projectId,
        message: "Quero participar do meu próprio projeto.",
      })
    ).rejects.toThrow("Você já é responsável por este projeto.");
  });

  it("não permite adicionar membro acima do limite do projeto", async () => {
    const professorId = await criarUsuario(
      "professor",
      "professor.lotacao@fatec.sp.gov.br"
    );
    const primeiroAlunoId = await criarUsuario(
      "aluno",
      "primeiro.aluno@fatec.sp.gov.br"
    );
    const segundoAlunoId = await criarUsuario(
      "aluno",
      "segundo.aluno@fatec.sp.gov.br"
    );
    const professorCaller = appRouter.createCaller(
      await contextoDoUsuario(professorId)
    );
    const projectResult = await professorCaller.projects.create({
      title: "Projeto com uma vaga",
      description: "Projeto usado para validar limite máximo de participantes.",
      thematicArea: "Desenvolvimento Web",
      startDate: "2026-06-01",
      maxMembers: 1,
    });

    await professorCaller.projects.addMember({
      projectId: projectResult.projectId,
      userId: primeiroAlunoId,
    });

    await expect(
      professorCaller.projects.addMember({
        projectId: projectResult.projectId,
        userId: segundoAlunoId,
      })
    ).rejects.toThrow("Este projeto já atingiu o limite de participantes.");

    const db = await getDb();
    const [{ total }] = await db
      .select({ total: sql<number>`count(*)` })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectResult.projectId));

    expect(Number(total)).toBe(1);
  });

  it("não aprova solicitação quando o projeto fica sem vagas", async () => {
    const professorId = await criarUsuario(
      "professor",
      "professor.revisao-lotada@fatec.sp.gov.br"
    );
    const solicitanteId = await criarUsuario(
      "aluno",
      "solicitante.lotado@fatec.sp.gov.br"
    );
    const membroId = await criarUsuario(
      "aluno",
      "membro.lotado@fatec.sp.gov.br"
    );
    const professorCaller = appRouter.createCaller(
      await contextoDoUsuario(professorId)
    );
    const solicitanteCaller = appRouter.createCaller(
      await contextoDoUsuario(solicitanteId)
    );
    const projectResult = await professorCaller.projects.create({
      title: "Projeto quase lotado",
      description: "Projeto usado para validar aprovação sem vaga disponível.",
      thematicArea: "Ciência de Dados",
      startDate: "2026-07-01",
      maxMembers: 1,
    });

    await solicitanteCaller.requests.create({
      projectId: projectResult.projectId,
      message: "Quero entrar quando abrir uma vaga.",
    });

    const db = await getDb();
    const [request] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.userId, solicitanteId))
      .limit(1);

    if (!request) {
      throw new Error("Solicitação de teste não foi criada");
    }

    await professorCaller.projects.addMember({
      projectId: projectResult.projectId,
      userId: membroId,
    });

    await expect(
      professorCaller.requests.review({
        id: request.id,
        projectId: projectResult.projectId,
        status: "aprovado",
      })
    ).rejects.toThrow("Este projeto já atingiu o limite de participantes.");

    const [updatedRequest] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.id, request.id))
      .limit(1);
    const [{ total }] = await db
      .select({ total: sql<number>`count(*)` })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectResult.projectId));

    expect(updatedRequest?.status).toBe("pendente");
    expect(Number(total)).toBe(1);
  });

  it("notifica o dono ao aprovar, rejeitar e retornar projeto para edição", async () => {
    const ownerId = await criarUsuario(
      "professor",
      "professor.dono-aprovacao@fatec.sp.gov.br"
    );
    const reviewerId = await criarUsuario(
      "professor",
      "professor.revisor-aprovacao@fatec.sp.gov.br"
    );
    const ownerCaller = appRouter.createCaller(await contextoDoUsuario(ownerId));
    const reviewerCaller = appRouter.createCaller(
      await contextoDoUsuario(reviewerId)
    );
    const db = await getDb();

    const [projectToApprove] = await db
      .insert(projects)
      .values({
        title: "Projeto para aprovar",
        description: "Projeto usado para validar notificação de aprovação.",
        thematicArea: "Educação",
        ownerId,
        startDate: "2026-08-01",
        approvalStatus: "pendente_aprovacao",
        status: "ativo",
        isPublic: true,
      })
      .returning({ id: projects.id });
    const [projectToReject] = await db
      .insert(projects)
      .values({
        title: "Projeto para rejeitar",
        description: "Projeto usado para validar notificação de rejeição.",
        thematicArea: "Saúde",
        ownerId,
        startDate: "2026-08-01",
        approvalStatus: "pendente_aprovacao",
        status: "ativo",
        isPublic: true,
      })
      .returning({ id: projects.id });
    const [projectToResubmit] = await db
      .insert(projects)
      .values({
        title: "Projeto para editar",
        description: "Projeto usado para validar notificação de retorno.",
        thematicArea: "Sustentabilidade",
        ownerId,
        startDate: "2026-08-01",
        approvalStatus: "rejeitado",
        status: "ativo",
        isPublic: true,
        rejectionReason: "Detalhar melhor a metodologia.",
      })
      .returning({ id: projects.id });

    if (!projectToApprove || !projectToReject || !projectToResubmit) {
      throw new Error("Projetos de aprovação não foram criados");
    }

    await reviewerCaller.projectApproval.approve({
      projectId: projectToApprove.id,
    });
    await reviewerCaller.projectApproval.reject({
      projectId: projectToReject.id,
      reason: "Detalhe melhor os objetivos específicos.",
    });
    await ownerCaller.projectApproval.resubmit({
      projectId: projectToResubmit.id,
    });

    const ownerNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, ownerId));
    const titles = ownerNotifications.map(notification => notification.title);

    expect(titles).toContain("Projeto Aprovado");
    expect(titles).toContain("Projeto Rejeitado");
    expect(titles).toContain("Projeto Retornado para Edição");
  });
});
