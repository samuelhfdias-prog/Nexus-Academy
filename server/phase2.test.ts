/**
 * Testes da Fase 2 — integridade de dados, transações, notificações,
 * política de senhas, redefinição de senha e saúde do serviço.
 * Rodam contra SQLite real (ver server/test/harness.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  notifications,
  participationRequests,
  projectMembers,
  projectSkills,
  projectTasks,
  projects,
  skills,
  studentProjects,
  userSkills,
  users,
  type User,
} from "../drizzle/schema";
import { COOKIE_NAME } from "../shared/const";
import {
  callerFor,
  createUser,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";

const STRONG = "trem azul na serra da mantiqueira";
let db: Awaited<ReturnType<typeof setupTestDb>>;

beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

async function makeProject(
  owner: User,
  overrides: Partial<typeof projects.$inferInsert> = {}
) {
  const [row] = await db
    .insert(projects)
    .values({
      title: "Projeto",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: owner.id,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
      ...overrides,
    })
    .returning();
  return row;
}

// ─── Integridade no banco ─────────────────────────────────────────────────────
describe("Integridade · restrições no banco", () => {
  it("não permite membro duplicado no mesmo projeto", async () => {
    const owner = await createUser("professor");
    const s = await createUser("aluno");
    const p = await makeProject(owner);
    await db.insert(projectMembers).values({ projectId: p.id, userId: s.id });
    await expect(
      db.insert(projectMembers).values({ projectId: p.id, userId: s.id })
    ).rejects.toBeTruthy();
  });

  it("não permite competência duplicada no perfil nem no projeto", async () => {
    const owner = await createUser("professor");
    const p = await makeProject(owner);
    const [sk] = await db
      .insert(skills)
      .values({ name: `skill-${Date.now()}` })
      .returning();
    await db.insert(userSkills).values({ userId: owner.id, skillId: sk.id });
    await expect(
      db.insert(userSkills).values({ userId: owner.id, skillId: sk.id })
    ).rejects.toBeTruthy();
    await db.insert(projectSkills).values({ projectId: p.id, skillId: sk.id });
    await expect(
      db.insert(projectSkills).values({ projectId: p.id, skillId: sk.id })
    ).rejects.toBeTruthy();
  });

  it("permite só uma solicitação PENDENTE por usuário/projeto (histórico continua permitido)", async () => {
    const owner = await createUser("professor");
    const s = await createUser("aluno");
    const p = await makeProject(owner);
    await db
      .insert(participationRequests)
      .values({ projectId: p.id, userId: s.id, status: "rejeitado" });
    await db
      .insert(participationRequests)
      .values({ projectId: p.id, userId: s.id, status: "pendente" });
    await expect(
      db
        .insert(participationRequests)
        .values({ projectId: p.id, userId: s.id, status: "pendente" })
    ).rejects.toBeTruthy();
  });

  it("rejeita status fora do domínio (CHECK)", async () => {
    const owner = await createUser("professor");
    await expect(
      makeProject(owner, { status: "hackeado" as never })
    ).rejects.toBeTruthy();
    await expect(
      makeProject(owner, { approvalStatus: "talvez" as never })
    ).rejects.toBeTruthy();
    await expect(
      db
        .insert(users)
        .values({ openId: `x_${Date.now()}`, role: "superadmin" as never })
    ).rejects.toBeTruthy();
  });

  it("e-mail é único (sem diferenciar maiúsculas)", async () => {
    await createUser("aluno", { email: "unico@teste.dev" });
    await expect(
      createUser("aluno", { email: "UNICO@teste.dev" })
    ).rejects.toBeTruthy();
  });

  it("excluir competência remove vínculos em cascata", async () => {
    const admin = await createUser("admin");
    const owner = await createUser("professor");
    const p = await makeProject(owner);
    const [sk] = await db
      .insert(skills)
      .values({ name: `cascata-${Date.now()}` })
      .returning();
    await db.insert(userSkills).values({ userId: owner.id, skillId: sk.id });
    await db.insert(projectSkills).values({ projectId: p.id, skillId: sk.id });
    await (await callerFor(admin)).skills.delete({ skillId: sk.id });
    expect(
      await db.select().from(userSkills).where(eq(userSkills.skillId, sk.id))
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(projectSkills)
        .where(eq(projectSkills.skillId, sk.id))
    ).toHaveLength(0);
  });
});

// ─── Transações ───────────────────────────────────────────────────────────────
describe("Transações · aprovação de proposta de aluno", () => {
  async function pendingProposal() {
    const student = await createUser("aluno");
    const [proposal] = await db
      .insert(studentProjects)
      .values({
        title: "Proposta",
        description: "Descrição da proposta de aluno",
        thematicArea: "IoT",
        studentId: student.id,
        status: "pendente_aprovacao",
      })
      .returning();
    return { student, proposal };
  }

  it("aprovar cria projeto, vincula a proposta e adiciona o aluno como proponente", async () => {
    const prof = await createUser("professor");
    const { student, proposal } = await pendingProposal();
    const res = await (
      await callerFor(prof)
    ).studentProjects.review({
      studentProjectId: proposal.id,
      approved: true,
      becomeAdvisor: true,
    });
    const [sp] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, proposal.id));
    expect(sp.status).toBe("aprovado");
    expect(sp.linkedProjectId).toBe(res.linkedProjectId);
    const [proj] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, sp.linkedProjectId!));
    expect(proj.ownerId).toBe(prof.id);
    const members = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, proj.id));
    expect(members.map(m => [m.userId, m.memberRole])).toContainEqual([
      student.id,
      "proponente",
    ]);
  });

  it("duas aprovações simultâneas criam um único projeto", async () => {
    const p1 = await createUser("professor");
    const p2 = await createUser("professor");
    const { proposal } = await pendingProposal();
    const results = await Promise.allSettled([
      (await callerFor(p1)).studentProjects.review({
        studentProjectId: proposal.id,
        approved: true,
      }),
      (await callerFor(p2)).studentProjects.review({
        studentProjectId: proposal.id,
        approved: true,
      }),
    ]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    const created = await db
      .select()
      .from(projects)
      .where(eq(projects.title, "Proposta"));
    const linked = created.filter(
      p => p.description === "Descrição da proposta de aluno"
    );
    const [sp] = await db
      .select()
      .from(studentProjects)
      .where(eq(studentProjects.id, proposal.id));
    expect(linked.filter(p => p.id === sp.linkedProjectId)).toHaveLength(1);
  });

  it("becomeAdvisor é atômico: troca de dono e inclusão do aluno acontecem juntas", async () => {
    const student = await createUser("aluno");
    const prof = await createUser("professor");
    const p = await makeProject(student);
    await (await callerFor(prof)).projects.becomeAdvisor({ projectId: p.id });
    const [row] = await db.select().from(projects).where(eq(projects.id, p.id));
    const mem = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, p.id),
          eq(projectMembers.userId, student.id)
        )
      );
    expect(row.ownerId).toBe(prof.id);
    expect(mem).toHaveLength(1);
  });
});

// ─── Consultas ────────────────────────────────────────────────────────────────
describe("Consultas · tarefas", () => {
  it("tarefa traz criador e responsável corretos (antes o criador era o responsável)", async () => {
    const owner = await createUser("professor", { name: "Prof Criador" });
    const member = await createUser("aluno", { name: "Aluno Responsável" });
    const p = await makeProject(owner);
    await db
      .insert(projectMembers)
      .values({ projectId: p.id, userId: member.id });
    await db
      .insert(projectTasks)
      .values({
        projectId: p.id,
        title: "T",
        createdBy: owner.id,
        assignedTo: member.id,
      });
    const [t] = await (
      await callerFor(owner)
    ).projectTasks.list({ projectId: p.id });
    expect(t.creator?.name).toBe("Prof Criador");
    expect(t.assignee?.name).toBe("Aluno Responsável");
  });
});

// ─── Notificações ─────────────────────────────────────────────────────────────
describe("Notificações", () => {
  async function seed(user: User, n: number) {
    for (let i = 0; i < n; i++) {
      await db
        .insert(notifications)
        .values({
          userId: user.id,
          title: `N${i}`,
          message: "m",
          link: `/projetos/${i}`,
        });
    }
  }

  it("pagina por cursor, sem repetir nem pular itens", async () => {
    const u = await createUser("aluno");
    await seed(u, 25);
    const c = await callerFor(u);
    const page1 = await c.notifications.list({ limit: 10 });
    const page2 = await c.notifications.list({
      limit: 10,
      cursor: page1.nextCursor!,
    });
    const page3 = await c.notifications.list({
      limit: 10,
      cursor: page2.nextCursor!,
    });
    const ids = [...page1.items, ...page2.items, ...page3.items].map(n => n.id);
    expect(new Set(ids).size).toBe(25);
    expect(page3.nextCursor).toBeNull();
    expect(page1.items[0].link).toBe("/projetos/24");
  });

  it("contador de não lidas e marcação individual", async () => {
    const u = await createUser("aluno");
    await seed(u, 3);
    const c = await callerFor(u);
    expect(await c.notifications.unreadCount()).toBe(3);
    const { items } = await c.notifications.list({ limit: 10 });
    await c.notifications.markAsRead({ id: items[0].id });
    expect(await c.notifications.unreadCount()).toBe(2);
    await c.notifications.markAllAsRead();
    expect(await c.notifications.unreadCount()).toBe(0);
  });

  it("não marca notificação de outro usuário", async () => {
    const a = await createUser("aluno");
    const b = await createUser("aluno");
    await seed(a, 1);
    const [n] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, a.id));
    await expect(
      (await callerFor(b)).notifications.markAsRead({ id: n.id })
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const [after] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.id, n.id));
    expect(after.read).toBe(false);
  });

  it("aprovação de solicitação gera notificação com link para o projeto", async () => {
    const owner = await createUser("professor");
    const s = await createUser("aluno");
    const p = await makeProject(owner);
    await (await callerFor(s)).requests.create({ projectId: p.id });
    const [r] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.projectId, p.id));
    await (
      await callerFor(owner)
    ).requests.review({ id: r.id, projectId: p.id, status: "aprovado" });
    const { items } = await (
      await callerFor(s)
    ).notifications.list({ limit: 5 });
    expect(items[0].link).toBe(`/projetos/${p.id}`);
  });
});

// ─── Política de senhas (NIST SP 800-63B) ─────────────────────────────────────
describe("Política de senhas", () => {
  it("regras compartilhadas: mínimo 12, sem exigir composição", async () => {
    const { checkPasswordPolicy } = await import("../shared/password");
    expect(checkPasswordPolicy("curta").ok).toBe(false);
    expect(checkPasswordPolicy("trem azul na serra").ok).toBe(true); // sem maiúscula/número/símbolo
    expect(checkPasswordPolicy("aaaaaaaaaaaaaa").ok).toBe(false); // um único caractere repetido
    expect(
      checkPasswordPolicy("maria.silva@x.com.br", {
        email: "maria.silva@x.com.br",
      }).ok
    ).toBe(false);
  });

  it("servidor rejeita senha comum/vazada mesmo longa", async () => {
    const { validatePasswordStrength } = await import("./auth-local");
    expect(validatePasswordStrength("1234567890qwerty").isValid).toBe(false);
    expect(validatePasswordStrength("passwordpassword").isValid).toBe(false);
    expect(validatePasswordStrength(STRONG).isValid).toBe(true);
  });

  it("checkPasswordStrength não é mais uma mutation pública", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys(appRouter._def.procedures);
    expect(procedures).toContain("auth.login");
    expect(procedures).not.toContain("auth.checkPasswordStrength");
  });
});

// ─── Redefinição de senha ─────────────────────────────────────────────────────
describe("Redefinição de senha", () => {
  async function registered(email: string) {
    await (
      await callerFor(null)
    ).auth.register({ email, password: STRONG, name: "Reset" });
    const [u] = await db.select().from(users).where(eq(users.email, email));
    return u;
  }

  it("resposta idêntica para e-mail existente e inexistente; só o existente recebe link", async () => {
    const { mailOutboxForTests } = await import("./_core/mailer");
    await registered("reset1@teste.dev");
    mailOutboxForTests.length = 0;
    const anon = await callerFor(null);
    const a = await anon.auth.requestPasswordReset({
      email: "reset1@teste.dev",
    });
    const b = await anon.auth.requestPasswordReset({
      email: "ninguem@teste.dev",
    });
    expect(a).toEqual(b);
    expect(mailOutboxForTests).toHaveLength(1);
    expect(mailOutboxForTests[0].to).toBe("reset1@teste.dev");
    expect(mailOutboxForTests[0].text).toMatch(/\/redefinir-senha\?token=/);
  });

  it("token funciona uma vez, troca a senha, revoga sessões e desbloqueia a conta", async () => {
    const { mailOutboxForTests } = await import("./_core/mailer");
    const { sdk } = await import("./_core/sdk");
    const u = await registered("reset2@teste.dev");
    const oldToken = await sdk.createSessionToken(u);
    await db
      .update(users)
      .set({
        failedLoginAttempts: 9,
        lockedUntil: new Date(Date.now() + 60_000),
      })
      .where(eq(users.id, u.id));

    mailOutboxForTests.length = 0;
    await (
      await callerFor(null)
    ).auth.requestPasswordReset({ email: "reset2@teste.dev" });
    const token = new URL(
      mailOutboxForTests[0].text.match(/https?:\/\/\S+/)![0]
    ).searchParams.get("token")!;

    const NEW = "outra frase bem comprida agora";
    await (await callerFor(null)).auth.resetPassword({ token, password: NEW });
    await expect(
      (await callerFor(null)).auth.resetPassword({ token, password: NEW })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    await expect(
      sdk.authenticateRequest({
        headers: { cookie: `${COOKIE_NAME}=${oldToken}` },
      } as never)
    ).rejects.toBeTruthy();
    const login = await (
      await callerFor(null)
    ).auth.login({ email: "reset2@teste.dev", password: NEW });
    expect(login.success).toBe(true);
  });

  it("token expirado ou inventado é recusado; o banco guarda só o hash", async () => {
    const { mailOutboxForTests } = await import("./_core/mailer");
    const { passwordResetTokens } = await import("../drizzle/schema");
    await registered("reset3@teste.dev");
    mailOutboxForTests.length = 0;
    await (
      await callerFor(null)
    ).auth.requestPasswordReset({ email: "reset3@teste.dev" });
    const token = new URL(
      mailOutboxForTests[0].text.match(/https?:\/\/\S+/)![0]
    ).searchParams.get("token")!;

    const rows = await db.select().from(passwordResetTokens);
    expect(rows.some(r => r.tokenHash === token)).toBe(false);

    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) });
    await expect(
      (await callerFor(null)).auth.resetPassword({
        token,
        password: "frase nova e longa demais",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      (await callerFor(null)).auth.resetPassword({
        token: "a".repeat(43),
        password: "frase nova e longa demais",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("admin gera link de redefinição para um usuário (sem SMTP configurado)", async () => {
    const admin = await createUser("admin");
    const u = await registered("reset4@teste.dev");
    const res = await (
      await callerFor(admin)
    ).admin.createPasswordResetLink({ userId: u.id });
    expect(res.url).toMatch(/\/redefinir-senha\?token=/);
    const aluno = await createUser("aluno");
    await expect(
      (await callerFor(aluno)).admin.createPasswordResetLink({ userId: u.id })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

// ─── Saúde do serviço ─────────────────────────────────────────────────────────
describe("/healthz", () => {
  it("responde 200 com status do banco", async () => {
    const { createApp } = await import("./_core/app");
    const { server } = await createApp({ serveClient: false });
    await new Promise<void>(r => server.listen(0, r));
    const { port } = server.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${port}/healthz`);
    const body = await res.json();
    server.close();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ status: "ok", db: "ok" });
  });
});
