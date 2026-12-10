/**
 * Testes de regressão de segurança (Fase 1).
 *
 * Cada bloco reproduz um ataque encontrado na auditoria (S1–S14) contra um
 * banco SQLite real. Se algum destes testes voltar a falhar, a vulnerabilidade
 * correspondente reapareceu.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { SignJWT } from "jose";
import { TRPCError } from "@trpc/server";
import {
  callerFor,
  createUser,
  findSensitiveKeys,
  makeCtx,
  setupTestDb,
  teardownTestDb,
  type CookieJar,
} from "./test/harness";
import { PRIVACY_OK } from "./test/privacy";
import {
  participationRequests,
  projectMembers,
  projectTasks,
  projects,
  users,
  type User,
} from "../drizzle/schema";
import { COOKIE_NAME } from "../shared/const";

const STRONG = "Xy7#kLm2pQ9!vB";
let db: Awaited<ReturnType<typeof setupTestDb>>;

beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(async () => {
  await teardownTestDb();
});

async function expectTrpcError(p: Promise<unknown>, code: TRPCError["code"]) {
  await expect(p).rejects.toMatchObject({ code });
}

async function makeProject(
  owner: User,
  overrides: Partial<typeof projects.$inferInsert> = {}
) {
  const [row] = await db
    .insert(projects)
    .values({
      title: "Projeto de teste",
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

// ─── S1: escalada de privilégio no cadastro ───────────────────────────────────
describe("S1 · cadastro não permite escolher papel", () => {
  it("ignora role=professor enviado pelo cliente e cria aluno", async () => {
    const anon = await callerFor(null);
    const res = await anon.auth.register({
      email: "evil@teste.dev",
      password: STRONG,
      name: "Evil",
      ...PRIVACY_OK,
      // @ts-expect-error — o campo não existe mais no input
      role: "professor",
    });
    expect(res.user.role).toBe("aluno");
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, "evil@teste.dev"));
    expect(row.role).toBe("aluno");
  });
});

// ─── S2/S3: vazamento de hash e dados pessoais ────────────────────────────────
describe("S2/S3 · nenhuma resposta expõe campos sensíveis", () => {
  it("auth.me não devolve passwordHash nem contadores de login", async () => {
    const u = await createUser("aluno");
    const me = await (await callerFor(u)).auth.me();
    expect(me?.id).toBe(u.id);
    expect(findSensitiveKeys(me)).toEqual([]);
    expect(me).not.toHaveProperty("openId");
  });

  it("login e register não devolvem campos sensíveis", async () => {
    const anon = await callerFor(null);
    const reg = await anon.auth.register({
      email: "s2@teste.dev",
      password: STRONG,
      name: "S2",
      ...PRIVACY_OK,
    });
    expect(findSensitiveKeys(reg)).toEqual([]);
    const login = await (
      await callerFor(null)
    ).auth.login({ email: "s2@teste.dev", password: STRONG });
    expect(findSensitiveKeys(login)).toEqual([]);
  });

  it("profile.get de terceiro não expõe hash, e-mail nem data de nascimento", async () => {
    const victim = await createUser("aluno", {
      birthDate: "2000-01-01",
    } as Partial<User>);
    const other = await createUser("professor");
    const res = await (
      await callerFor(other)
    ).profile.get({ userId: victim.id });
    expect(findSensitiveKeys(res)).toEqual([]);
    expect(res.user).not.toHaveProperty("email");
    expect(res.user).not.toHaveProperty("birthDate");
  });

  it("profile.get do próprio usuário mostra e-mail mas não o hash", async () => {
    const u = await createUser("aluno");
    const res = await (await callerFor(u)).profile.get({});
    expect(res.isSelf).toBe(true);
    if (!res.isSelf) throw new Error("esperava o próprio perfil");
    expect(res.user.email).toBe(u.email);
    expect(findSensitiveKeys(res)).toEqual([]);
  });

  it("admin.users não devolve hashes", async () => {
    const admin = await createUser("admin");
    await createUser("aluno");
    const res = await (
      await callerFor(admin)
    ).admin.users({ page: 1, limit: 50 });
    expect(res.data.length).toBeGreaterThan(0);
    expect(findSensitiveKeys(res)).toEqual([]);
  });

  it("projects.byId não expõe e-mail de dono nem de membros a visitantes", async () => {
    const owner = await createUser("professor");
    const p = await makeProject(owner);
    const res = await (await callerFor(null)).projects.byId({ id: p.id });
    expect(res.owner).not.toHaveProperty("email");
  });
});

// ─── S5: segredo de sessão ────────────────────────────────────────────────────
describe("S5 · configuração de ambiente", () => {
  it("falha em produção sem JWT_SECRET", async () => {
    const { loadEnv } = await import("./_core/env");
    expect(() => loadEnv({ NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
  });
  it("falha em produção com JWT_SECRET curto", async () => {
    const { loadEnv } = await import("./_core/env");
    expect(() =>
      loadEnv({ NODE_ENV: "production", JWT_SECRET: "curto" })
    ).toThrow(/JWT_SECRET/);
  });
  it("aceita segredo forte em produção", async () => {
    const { loadEnv } = await import("./_core/env");
    const env = loadEnv({ NODE_ENV: "production", JWT_SECRET: "x".repeat(48) });
    expect(env.isProduction).toBe(true);
  });

  it("rejeita token assinado com o antigo segredo padrão", async () => {
    const u = await createUser("admin");
    const { sdk } = await import("./_core/sdk");
    const forged = await new SignJWT({
      openId: u.openId,
      appId: "nexus_academic_dev",
      name: "x",
      sv: 0,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("default_local_secret_for_dev_only"));
    await expect(
      sdk.authenticateRequest({
        headers: { cookie: `${COOKIE_NAME}=${forged}` },
      } as never)
    ).rejects.toBeTruthy();
  });
});

// ─── Sessão: revogação e cookie ───────────────────────────────────────────────
describe("Sessão · revogação e atributos do cookie", () => {
  it("logout invalida o token anterior (sessionVersion)", async () => {
    const anon = await callerFor(null);
    await anon.auth.register({
      email: "sess@teste.dev",
      password: STRONG,
      name: "Sess",
      ...PRIVACY_OK,
    });
    const jar: CookieJar = { set: {}, cleared: [] };
    await (
      await callerFor(null, jar)
    ).auth.login({ email: "sess@teste.dev", password: STRONG });
    const token = jar.set[COOKIE_NAME];
    expect(token).toBeTruthy();

    const { sdk } = await import("./_core/sdk");
    const req = { headers: { cookie: `${COOKIE_NAME}=${token}` } } as never;
    const user = await sdk.authenticateRequest(req);
    await (await callerFor(user)).auth.logout();
    await expect(sdk.authenticateRequest(req)).rejects.toBeTruthy();
  });

  it("mudança de papel invalida as sessões do usuário afetado", async () => {
    const admin = await createUser("admin");
    const target = await createUser("aluno");
    const { sdk } = await import("./_core/sdk");
    const token = await sdk.createSessionToken(target);
    const req = { headers: { cookie: `${COOKIE_NAME}=${token}` } } as never;
    await sdk.authenticateRequest(req);
    await (
      await callerFor(admin)
    ).admin.updateUserRole({ userId: target.id, role: "professor" });
    await expect(sdk.authenticateRequest(req)).rejects.toBeTruthy();
  });

  it("admin não pode rebaixar a si mesmo", async () => {
    const admin = await createUser("admin");
    await expectTrpcError(
      (await callerFor(admin)).admin.updateUserRole({
        userId: admin.id,
        role: "aluno",
      }),
      "BAD_REQUEST"
    );
  });

  it("cookie usa SameSite=Lax e expira em 7 dias", async () => {
    const { getSessionCookieOptions, SESSION_TTL_MS } = await import(
      "./_core/cookies"
    );
    const opts = getSessionCookieOptions({
      protocol: "https",
      headers: {},
    } as never);
    expect(opts.sameSite).toBe("lax");
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

// ─── S8: lockout / força bruta ────────────────────────────────────────────────
describe("S8 · proteção contra força bruta", () => {
  it("após 5 falhas, nem a senha correta entra durante o bloqueio", async () => {
    const { registerUser, loginUser } = await import("./auth-local");
    await registerUser("lock@teste.dev", STRONG, "Lock");
    for (let i = 0; i < 5; i++) {
      const r = await loginUser("lock@teste.dev", "errada");
      expect(r.success).toBe(false);
    }
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, "lock@teste.dev"));
    expect(row.failedLoginAttempts).toBe(5);
    expect(row.lockedUntil).toBeInstanceOf(Date);

    const blocked = await loginUser("lock@teste.dev", STRONG);
    expect(blocked.success).toBe(false);
  }, 30_000);

  it("mensagem é idêntica para e-mail inexistente, senha errada e conta bloqueada", async () => {
    const { registerUser, loginUser } = await import("./auth-local");
    await registerUser("enum@teste.dev", STRONG, "Enum");
    const wrong = await loginUser("enum@teste.dev", "errada");
    const missing = await loginUser("naoexiste@teste.dev", "errada");
    for (let i = 0; i < 5; i++) await loginUser("enum@teste.dev", "errada");
    const locked = await loginUser("enum@teste.dev", STRONG);
    expect(missing.error).toBe(wrong.error);
    expect(locked.error).toBe(wrong.error);
    expect(wrong).not.toHaveProperty("remainingAttempts");
    expect(locked).not.toHaveProperty("lockedUntil");
  }, 30_000);

  it("rate limit por IP bloqueia rajadas de login", async () => {
    const { appRouter } = await import("./routers");
    const ctx = makeCtx(null);
    (ctx.req as { ip: string }).ip = "203.0.113.77";
    const caller = appRouter.createCaller(ctx);
    let limited = false;
    for (let i = 0; i < 15; i++) {
      try {
        await caller.auth.login({
          email: `rl${i}@teste.dev`,
          password: "qualquer",
        });
      } catch (e) {
        if ((e as TRPCError).code === "TOO_MANY_REQUESTS") limited = true;
      }
    }
    expect(limited).toBe(true);
  }, 60_000);
});

// ─── S4: tomada de projeto ────────────────────────────────────────────────────
describe("S4 · becomeAdvisor", () => {
  it("professor não toma projeto de outro professor", async () => {
    const owner = await createUser("professor");
    const attacker = await createUser("professor");
    const p = await makeProject(owner);
    await expectTrpcError(
      (await callerFor(attacker)).projects.becomeAdvisor({ projectId: p.id }),
      "FORBIDDEN"
    );
    const [row] = await db.select().from(projects).where(eq(projects.id, p.id));
    expect(row.ownerId).toBe(owner.id);
  });

  it("professor pode orientar projeto cujo dono é aluno, que vira proponente", async () => {
    const student = await createUser("aluno");
    const prof = await createUser("professor");
    const p = await makeProject(student);
    await (await callerFor(prof)).projects.becomeAdvisor({ projectId: p.id });
    const [row] = await db.select().from(projects).where(eq(projects.id, p.id));
    expect(row.ownerId).toBe(prof.id);
    const members = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, p.id));
    expect(members.map(m => m.userId)).toContain(student.id);
  });
});

// ─── S6: IDOR em tarefas ──────────────────────────────────────────────────────
describe("S6 · tarefas", () => {
  async function setup() {
    const owner = await createUser("professor");
    const member = await createUser("aluno");
    const outsider = await createUser("aluno");
    const p = await makeProject(owner);
    await db
      .insert(projectMembers)
      .values({ projectId: p.id, userId: member.id });
    const [task] = await db
      .insert(projectTasks)
      .values({
        projectId: p.id,
        title: "Tarefa",
        createdBy: owner.id,
        assignedTo: member.id,
      })
      .returning();
    return { owner, member, outsider, p, task };
  }

  it("estranho não altera status nem apaga tarefa", async () => {
    const { outsider, task } = await setup();
    const c = await callerFor(outsider);
    await expectTrpcError(
      c.projectTasks.updateStatus({ id: task.id, status: "concluido" }),
      "FORBIDDEN"
    );
    await expectTrpcError(c.projectTasks.delete({ id: task.id }), "FORBIDDEN");
    const [row] = await db
      .select()
      .from(projectTasks)
      .where(eq(projectTasks.id, task.id));
    expect(row.status).toBe("pendente");
  });

  it("responsável pela tarefa altera status, mas não apaga", async () => {
    const { member, task } = await setup();
    const c = await callerFor(member);
    await c.projectTasks.updateStatus({ id: task.id, status: "em_andamento" });
    await expectTrpcError(c.projectTasks.delete({ id: task.id }), "FORBIDDEN");
  });

  it("dono apaga; tarefa inexistente dá NOT_FOUND", async () => {
    const { owner, task } = await setup();
    const c = await callerFor(owner);
    await c.projectTasks.delete({ id: task.id });
    await expectTrpcError(c.projectTasks.delete({ id: task.id }), "NOT_FOUND");
  });

  it("não atribui tarefa a quem não é membro", async () => {
    const { owner, outsider, p } = await setup();
    await expectTrpcError(
      (await callerFor(owner)).projectTasks.create({
        projectId: p.id,
        title: "Nova tarefa",
        assignedTo: outsider.id,
      }),
      "BAD_REQUEST"
    );
  });
});

// ─── S7/S9: solicitações de participação ──────────────────────────────────────
describe("S7/S9 · solicitações de participação", () => {
  it("estranho não apaga solicitação alheia; autor apaga a própria", async () => {
    const owner = await createUser("professor");
    const author = await createUser("aluno");
    const outsider = await createUser("aluno");
    const p = await makeProject(owner);
    await (
      await callerFor(author)
    ).requests.create({ projectId: p.id, message: "quero" });
    const [req] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.userId, author.id));
    await expectTrpcError(
      (await callerFor(outsider)).requests.delete({ id: req.id }),
      "FORBIDDEN"
    );
    await (await callerFor(author)).requests.delete({ id: req.id });
  });

  it("dono do projeto A não revisa solicitação do projeto B", async () => {
    const ownerA = await createUser("professor");
    const ownerB = await createUser("professor");
    const student = await createUser("aluno");
    const a = await makeProject(ownerA);
    const b = await makeProject(ownerB);
    await (await callerFor(student)).requests.create({ projectId: b.id });
    const [req] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.projectId, b.id));
    await expectTrpcError(
      (await callerFor(ownerA)).requests.review({
        id: req.id,
        projectId: a.id,
        status: "aprovado",
      }),
      "FORBIDDEN"
    );
    const [after] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.id, req.id));
    expect(after.status).toBe("pendente");
  });

  it("não reaprova solicitação já revisada (sem membro duplicado)", async () => {
    const owner = await createUser("professor");
    const student = await createUser("aluno");
    const p = await makeProject(owner);
    await (await callerFor(student)).requests.create({ projectId: p.id });
    const [req] = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.projectId, p.id));
    const c = await callerFor(owner);
    await c.requests.review({
      id: req.id,
      projectId: p.id,
      status: "aprovado",
    });
    await expectTrpcError(
      c.requests.review({ id: req.id, projectId: p.id, status: "aprovado" }),
      "CONFLICT"
    );
    const members = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, p.id));
    expect(members.filter(m => m.userId === student.id)).toHaveLength(1);
  });

  it("respeita maxMembers ao aprovar", async () => {
    const owner = await createUser("professor");
    const s1 = await createUser("aluno");
    const s2 = await createUser("aluno");
    const p = await makeProject(owner, { maxMembers: 1 });
    await (await callerFor(s1)).requests.create({ projectId: p.id });
    await (await callerFor(s2)).requests.create({ projectId: p.id });
    const reqs = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.projectId, p.id));
    const c = await callerFor(owner);
    await c.requests.review({
      id: reqs[0].id,
      projectId: p.id,
      status: "aprovado",
    });
    await expectTrpcError(
      c.requests.review({
        id: reqs[1].id,
        projectId: p.id,
        status: "aprovado",
      }),
      "CONFLICT"
    );
  });

  it("não aceita solicitação em projeto não aprovado", async () => {
    const owner = await createUser("professor");
    const student = await createUser("aluno");
    const p = await makeProject(owner, {
      approvalStatus: "pendente_aprovacao",
    });
    await expect(
      (await callerFor(student)).requests.create({ projectId: p.id })
    ).rejects.toBeTruthy();
  });
});

// ─── S10: aprovação de projetos ───────────────────────────────────────────────
describe("S10 · aprovação de projetos", () => {
  it("professor não aprova projetos (somente admin)", async () => {
    const owner = await createUser("professor");
    const other = await createUser("professor");
    const p = await makeProject(owner, {
      approvalStatus: "pendente_aprovacao",
    });
    await expectTrpcError(
      (await callerFor(other)).projectApproval.approve({ projectId: p.id }),
      "FORBIDDEN"
    );
  });

  it("admin não aprova o próprio projeto", async () => {
    const admin = await createUser("admin");
    const p = await makeProject(admin, {
      approvalStatus: "pendente_aprovacao",
    });
    await expectTrpcError(
      (await callerFor(admin)).projectApproval.approve({ projectId: p.id }),
      "FORBIDDEN"
    );
  });

  it("listPending encontra pendentes privados e além da 1ª página", async () => {
    const admin = await createUser("admin");
    const owner = await createUser("professor");
    for (let i = 0; i < 13; i++) await makeProject(owner);
    const pending = await makeProject(owner, {
      approvalStatus: "pendente_aprovacao",
      isPublic: false,
    });
    const list = await (await callerFor(admin)).projectApproval.listPending();
    expect(list.map(r => r.project.id)).toContain(pending.id);
  });

  it("projeto não aprovado não aparece na listagem pública nem no byId para estranhos", async () => {
    const owner = await createUser("professor");
    const outsider = await createUser("aluno");
    const p = await makeProject(owner, {
      approvalStatus: "rejeitado",
      title: "Rejeitado XYZ",
    });
    const list = await (
      await callerFor(null)
    ).projects.list({ search: "Rejeitado XYZ" });
    expect(list.data).toHaveLength(0);
    await expectTrpcError(
      (await callerFor(outsider)).projects.byId({ id: p.id }),
      "FORBIDDEN"
    );
    const own = await (await callerFor(owner)).projects.byId({ id: p.id });
    expect(own.project.id).toBe(p.id);
  });
});

// ─── S11: membros ─────────────────────────────────────────────────────────────
describe("S11 · gestão de membros", () => {
  it("addMember rejeita usuário inexistente, duplicado e acima do limite", async () => {
    const owner = await createUser("professor");
    const s1 = await createUser("aluno");
    const s2 = await createUser("aluno");
    const p = await makeProject(owner, { maxMembers: 1 });
    const c = await callerFor(owner);
    await expectTrpcError(
      c.projects.addMember({ projectId: p.id, userId: 999_999 }),
      "NOT_FOUND"
    );
    await c.projects.addMember({ projectId: p.id, userId: s1.id });
    await expectTrpcError(
      c.projects.addMember({ projectId: p.id, userId: s1.id }),
      "CONFLICT"
    );
    await expectTrpcError(
      c.projects.addMember({ projectId: p.id, userId: s2.id }),
      "CONFLICT"
    );
  });
});

// ─── Outras permissões ────────────────────────────────────────────────────────
describe("Permissões diversas", () => {
  it("professor não apaga competência global (somente admin)", async () => {
    const prof = await createUser("professor");
    await expectTrpcError(
      (await callerFor(prof)).skills.delete({ skillId: 1 }),
      "FORBIDDEN"
    );
  });

  it("dashboard de aluno não conta projetos privados nem não aprovados", async () => {
    const owner = await createUser("professor");
    const student = await createUser("aluno");
    const admin = await createUser("admin");
    const before = await (await callerFor(student)).dashboard.stats();
    await makeProject(owner, { isPublic: false });
    await makeProject(owner, { approvalStatus: "rejeitado" });
    const after = await (await callerFor(student)).dashboard.stats();
    expect(after!.totalProjects).toBe(before!.totalProjects);
    const adminStats = await (await callerFor(admin)).dashboard.stats();
    expect(adminStats!.totalProjects).toBeGreaterThanOrEqual(
      after!.totalProjects + 2
    );
  });
});

// ─── S14: validação de entrada ────────────────────────────────────────────────
describe("S14 · validação de entrada", () => {
  let owner: User;
  let projectId: number;
  beforeEach(async () => {
    owner = await createUser("professor");
    projectId = (await makeProject(owner)).id;
  });

  it("rejeita área temática fora da whitelist no update", async () => {
    await expectTrpcError(
      (await callerFor(owner)).projects.update({
        id: projectId,
        thematicArea: "<script>",
      }),
      "BAD_REQUEST"
    );
  });

  it("rejeita descrição gigante e maxMembers absurdo", async () => {
    const c = await callerFor(owner);
    await expectTrpcError(
      c.projects.update({ id: projectId, description: "a".repeat(10_001) }),
      "BAD_REQUEST"
    );
    await expectTrpcError(
      c.projects.update({ id: projectId, maxMembers: 100_000 }),
      "BAD_REQUEST"
    );
  });

  it("rejeita datas inválidas e fim antes do início", async () => {
    const c = await callerFor(owner);
    const base = {
      title: "Projeto X",
      description: "Descrição válida longa",
      thematicArea: "IoT" as const,
    };
    await expectTrpcError(
      c.projects.create({ ...base, startDate: "ontem" }),
      "BAD_REQUEST"
    );
    await expectTrpcError(
      c.projects.create({
        ...base,
        startDate: "2026-05-01",
        endDate: "2026-01-01",
      }),
      "BAD_REQUEST"
    );
  });

  it("limita paginação do admin", async () => {
    const admin = await createUser("admin");
    await expectTrpcError(
      (await callerFor(admin)).admin.users({ page: 1, limit: 10_000 }),
      "BAD_REQUEST"
    );
  });

  it("busca trata % e _ como texto literal", async () => {
    await makeProject(owner, { title: "Cem por cento 100%" });
    const res = await (await callerFor(null)).projects.list({ search: "%" });
    expect(
      res.data.every(
        r =>
          r.project.title.includes("%") || r.project.description.includes("%")
      )
    ).toBe(true);
  });
});

describe("Configuração de deploy", () => {
  it("variáveis vazias contam como ausentes e APP_URL cai na URL do provedor", async () => {
    const { loadEnv } = await import("./_core/env");
    const base = {
      NODE_ENV: "production",
      JWT_SECRET: "x".repeat(48),
      SMTP_URL: "",
      APP_URL: "",
    };
    expect(
      loadEnv({ ...base, RENDER_EXTERNAL_URL: "https://nexus.onrender.com/" })
        .appUrl
    ).toBe("https://nexus.onrender.com");
    expect(
      loadEnv({ ...base, RAILWAY_PUBLIC_DOMAIN: "nexus.up.railway.app" }).appUrl
    ).toBe("https://nexus.up.railway.app");
    expect(loadEnv({ ...base, APP_URL: "https://nexus.fatec.br" }).appUrl).toBe(
      "https://nexus.fatec.br"
    );
    expect(loadEnv(base).smtpUrl).toBe("");
  });
});
