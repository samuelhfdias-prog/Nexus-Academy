/**
 * LGPD: trilha de auditoria imutável, aceite da política, direitos do titular
 * (acesso/portabilidade e eliminação) e rotina de retenção.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import {
  auditLog,
  notifications,
  participationReports,
  participationRequests,
  passwordResetTokens,
  projectMembers,
  projects,
  timeEntries,
  userSkills,
  skills,
  users,
} from "../drizzle/schema";
import { DELETED_USER_NAME, PRIVACY_POLICY_VERSION } from "@shared/privacy";
import { runRetention } from "./services/retentionService";
import { audit } from "./services/auditService";
import {
  callerFor,
  createUser,
  findSensitiveKeys,
  makeCtx,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";
import { PRIVACY_OK } from "./test/privacy";

const PASS = "Xy7#kLm2pQ9!vB-lgpd";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);
afterEach(() => {
  delete process.env.DEMO_PUBLIC;
});

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (e) {
    if (e instanceof TRPCError) return e.code;
    throw e;
  }
};

const raw = async (q: ReturnType<typeof sql>): Promise<string | null> => {
  try {
    await db.run(q);
    return null;
  } catch (e) {
    // A mensagem do gatilho vem na causa do erro do Drizzle.
    const err = e as Error & { cause?: Error };
    return `${err.message} ${err.cause?.message ?? ""}`;
  }
};

/** Cadastra pela API (senha real) e devolve a linha do banco. */
async function registerViaApi(email: string, name = "Titular Teste") {
  await (
    await callerFor(null)
  ).auth.register({ email, password: PASS, name, ...PRIVACY_OK });
  const [u] = await db.select().from(users).where(eq(users.email, email));
  return u;
}

async function actions(actorId: number) {
  const rows = await db
    .select()
    .from(auditLog)
    .where(eq(auditLog.actorId, actorId));
  return rows.map(r => r.action);
}

async function makeProject(ownerId: number, title = "Projeto LGPD") {
  const [p] = await db
    .insert(projects)
    .values({
      title,
      description: "Projeto usado nos testes de privacidade e auditoria.",
      thematicArea: "IoT",
      ownerId,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
    })
    .returning();
  return p;
}

describe("trilha de auditoria: imutável no banco", () => {
  it("bloqueia alterar ou apagar registros dentro do prazo; permite só apagar o IP", async () => {
    const u = await createUser("aluno");
    await db
      .insert(auditLog)
      .values({ actorId: u.id, action: "auth.login", ip: "203.0.113.9" });
    const [row] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorId, u.id));

    expect(
      await raw(
        sql`UPDATE audit_log SET action = 'auth.logout' WHERE id = ${row.id}`
      )
    ).toMatch(/não pode ser alterado/);
    expect(
      await raw(
        sql`UPDATE audit_log SET at = '2000-01-01 00:00:00' WHERE id = ${row.id}`
      )
    ).toMatch(/não pode ser alterado/);
    expect(
      await raw(sql`UPDATE audit_log SET ip = '1.1.1.1' WHERE id = ${row.id}`)
    ).not.toBeNull();
    expect(
      await raw(sql`UPDATE audit_log SET actorId = 1 WHERE id = ${row.id}`)
    ).not.toBeNull();
    expect(
      await raw(sql`DELETE FROM audit_log WHERE id = ${row.id}`)
    ).not.toBeNull();

    // Apagar o IP (retenção) é permitido.
    expect(
      await raw(sql`UPDATE audit_log SET ip = NULL WHERE id = ${row.id}`)
    ).toBeNull();
    const [after] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.id, row.id));
    expect(after.ip).toBeNull();
    expect(after.action).toBe("auth.login");
  });
});

describe("cadastro e aceite da política", () => {
  it("exige o aceite e a versão vigente", async () => {
    const anon = await callerFor(null);
    expect(
      await code(
        anon.auth.register({
          email: "sem-aceite@teste.dev",
          password: PASS,
          name: "Sem Aceite",
          // @ts-expect-error — o cliente precisa mandar true
          acceptPrivacy: false,
          privacyVersion: PRIVACY_POLICY_VERSION,
        })
      )
    ).toBe("BAD_REQUEST");
    expect(
      await code(
        anon.auth.register({
          email: "versao-velha@teste.dev",
          password: PASS,
          name: "Versao Velha",
          acceptPrivacy: true,
          privacyVersion: "2020-01-01",
        })
      )
    ).toBe("BAD_REQUEST");
  });

  it("registra versão, data e eventos de cadastro; não guarda nascimento", async () => {
    const u = await registerViaApi("aceite@teste.dev");
    expect(u.privacyVersion).toBe(PRIVACY_POLICY_VERSION);
    expect(u.privacyAcceptedAt).toBeTruthy();
    expect(u.birthDate).toBeNull();
    const acts = await actions(u.id);
    expect(acts).toContain("auth.register");
    expect(acts).toContain("privacy.policy_accepted");
  });

  it("conta antiga vê o aviso até declarar ciência", async () => {
    const u = await createUser("aluno");
    const c = await callerFor(u);
    expect((await c.privacy.status()).needsAcceptance).toBe(true);
    expect(await code(c.privacy.accept({ version: "1999-01-01" }))).toBe(
      "BAD_REQUEST"
    );
    await c.privacy.accept({ version: PRIVACY_POLICY_VERSION });
    const [fresh] = await db.select().from(users).where(eq(users.id, u.id));
    expect(
      (await (await callerFor(fresh)).privacy.status()).needsAcceptance
    ).toBe(false);
  });

  it("política pública informa controlador e prazos", async () => {
    const info = await (await callerFor(null)).privacy.info();
    expect(info.version).toBe(PRIVACY_POLICY_VERSION);
    expect(info.controller).toBeTruthy();
    expect(info.retentionDays.auditIp).toBe(183);
  });
});

describe("registros de acesso", () => {
  it("login e falha de login ficam na trilha, sem o e-mail digitado", async () => {
    const u = await registerViaApi("acesso@teste.dev", "Acesso Teste");
    const anon = await callerFor(null);
    expect(
      await code(anon.auth.login({ email: u.email!, password: "errada-123" }))
    ).toBe("UNAUTHORIZED");
    await anon.auth.login({ email: u.email!, password: PASS });

    const failed = await db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.action, "auth.login_failed"),
          eq(auditLog.targetId, u.id)
        )
      );
    expect(failed).toHaveLength(1);
    expect(failed[0].ip).toMatch(/^10\.0\.0\./);
    const ok = await db
      .select()
      .from(auditLog)
      .where(
        and(eq(auditLog.action, "auth.login"), eq(auditLog.actorId, u.id))
      );
    expect(ok).toHaveLength(1);
    const all = JSON.stringify(
      await db.select().from(auditLog).where(eq(auditLog.targetId, u.id))
    );
    expect(all).not.toContain("acesso@teste.dev");
  });

  it("na demo pública o IP não é guardado", async () => {
    process.env.DEMO_PUBLIC = "1";
    const u = await createUser("aluno");
    await audit({ actorId: u.id, req: makeCtx(u).req }, "auth.login");
    const [row] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorId, u.id));
    expect(row.ip).toBeNull();
  });

  it("eventos que não são de acesso nunca guardam IP", async () => {
    const u = await createUser("aluno");
    await audit({ actorId: u.id, req: makeCtx(u).req }, "report.issued");
    const [row] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorId, u.id));
    expect(row.ip).toBeNull();
  });
});

describe("acesso e portabilidade (art. 18, II e V)", () => {
  it("exporta os dados do titular, sem segredos e sem dados de terceiros", async () => {
    const prof = await createUser("professor", { name: "Prof Export" });
    const u = await registerViaApi("export@teste.dev", "Aluno Export");
    const p = await makeProject(prof.id, "Projeto Export");
    await db.insert(projectMembers).values({ projectId: p.id, userId: u.id });
    const [s] = await db
      .insert(skills)
      .values({ name: "Skill Export LGPD", category: "Teste" })
      .returning();
    await db
      .insert(userSkills)
      .values({ userId: u.id, skillId: s.id, level: "basico" });
    await db.insert(timeEntries).values({
      projectId: p.id,
      userId: u.id,
      workDate: "2026-11-01",
      minutes: 90,
      description: "Estudo dirigido",
    });

    const data = await (await callerFor(u)).privacy.exportMyData();
    expect(data.account.email).toBe("export@teste.dev");
    expect(data.account.privacyVersion).toBe(PRIVACY_POLICY_VERSION);
    expect(data.memberships.map(m => m.projectId)).toContain(p.id);
    expect(data.skills.length).toBe(1);
    expect(data.timeEntries.length).toBe(1);
    expect(data.auditTrail.length).toBeGreaterThan(0);
    expect(findSensitiveKeys(data)).toEqual([]);
    expect(JSON.stringify(data)).not.toContain(prof.email!);
    expect(await actions(u.id)).toContain("privacy.data_exported");
  });

  it("visitante não exporta nada", async () => {
    expect(await code((await callerFor(null)).privacy.exportMyData())).toBe(
      "UNAUTHORIZED"
    );
  });
});

describe("eliminação (art. 18, VI)", () => {
  const del = async (user: typeof users.$inferSelect, password = PASS) =>
    (await callerFor(user)).privacy.deleteAccount({
      password,
      confirm: "EXCLUIR",
    });

  it("exige a senha correta", async () => {
    const u = await registerViaApi("senha-errada@teste.dev");
    expect(await code(del(u, "nao-e-essa-senha"))).toBe("BAD_REQUEST");
    const [still] = await db.select().from(users).where(eq(users.id, u.id));
    expect(still.deletedAt).toBeNull();
  });

  it("recusa a exclusão do último administrador", async () => {
    // Isola: rebaixa outros admins criados por testes anteriores.
    await db
      .update(users)
      .set({ role: "aluno" })
      .where(eq(users.role, "admin"));
    await registerViaApi("unico-admin@teste.dev");
    await db
      .update(users)
      .set({ role: "admin" })
      .where(eq(users.email, "unico-admin@teste.dev"));
    const [admin] = await db
      .select()
      .from(users)
      .where(eq(users.email, "unico-admin@teste.dev"));
    expect(await code(del(admin))).toBe("BAD_REQUEST");
  });

  it("recusa quem ainda é responsável por projetos", async () => {
    const u = await registerViaApi("dono@teste.dev");
    await db.update(users).set({ role: "professor" }).where(eq(users.id, u.id));
    const [prof] = await db.select().from(users).where(eq(users.id, u.id));
    await makeProject(prof.id, "Projeto do Dono");
    expect(await code(del(prof))).toBe("BAD_REQUEST");
  });

  it("anonimiza a conta, preserva horas aprovadas, revoga comprovantes e encerra o acesso", async () => {
    const prof = await createUser("professor");
    const u = await registerViaApi("sair@teste.dev", "Aluno Que Sai");
    const p = await makeProject(prof.id, "Projeto Sair");
    await db.insert(projectMembers).values({ projectId: p.id, userId: u.id });
    await db.insert(timeEntries).values([
      {
        projectId: p.id,
        userId: u.id,
        workDate: "2026-10-01",
        minutes: 120,
        description: "Aprovada",
        status: "aprovado",
      },
      {
        projectId: p.id,
        userId: u.id,
        workDate: "2026-10-02",
        minutes: 60,
        description: "Pendente",
      },
    ]);
    await db.insert(notifications).values({
      userId: u.id,
      title: "Oi",
      message: "Mensagem pessoal",
    });
    await db.insert(participationRequests).values({
      projectId: p.id,
      userId: u.id,
      message: "Quero participar",
    });
    await db.insert(participationReports).values({
      code: "LGPDTEST1234",
      userId: u.id,
      payload: JSON.stringify({ student: { name: "Aluno Que Sai" } }),
      payloadHash: "a".repeat(64),
    });

    const jar = { set: {}, cleared: [] as string[] };
    const res = await (
      await callerFor(u, jar)
    ).privacy.deleteAccount({ password: PASS, confirm: "EXCLUIR" });
    expect(res.success).toBe(true);
    expect(jar.cleared.length).toBe(1);

    const [gone] = await db.select().from(users).where(eq(users.id, u.id));
    expect(gone.name).toBe(DELETED_USER_NAME);
    expect(gone.email).toBeNull();
    expect(gone.passwordHash).toBeNull();
    expect(gone.deletedAt).toBeTruthy();
    expect(gone.sessionVersion).toBe((u.sessionVersion ?? 0) + 1);

    const entries = await db
      .select()
      .from(timeEntries)
      .where(eq(timeEntries.userId, u.id));
    expect(entries.map(e => e.status)).toEqual(["aprovado"]);
    expect(
      await db
        .select()
        .from(projectMembers)
        .where(eq(projectMembers.userId, u.id))
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, u.id))
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(participationRequests)
        .where(eq(participationRequests.userId, u.id))
    ).toHaveLength(0);

    // O código público continua respondendo "revogado", mas sem o conteúdo.
    const v = await (
      await callerFor(null)
    ).reports.verify({ code: "LGPDTEST1234" });
    expect(v.revokedAt).toBeTruthy();
    expect(v.payload).toBeNull();

    // Não consegue mais entrar.
    expect(
      await code(
        (await callerFor(null)).auth.login({
          email: "sair@teste.dev",
          password: PASS,
        })
      )
    ).toBe("UNAUTHORIZED");

    const [del] = await db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.actorId, u.id),
          eq(auditLog.action, "privacy.account_deleted")
        )
      );
    expect(del).toBeTruthy();
    expect(del.meta ?? "").not.toContain("sair@teste.dev");
  });
});

describe("retenção e descarte", () => {
  it("apaga o que venceu e preserva o que está no prazo", async () => {
    const u = await createUser("aluno");
    const p = await makeProject(u.id, "Projeto Retenção");
    const old = (days: number) =>
      new Date(Date.now() - days * 86_400_000)
        .toISOString()
        .replace("T", " ")
        .slice(0, 19);

    // Gatilho permite inserir com data antiga (só bloqueia UPDATE/DELETE no prazo).
    await db.insert(auditLog).values([
      { actorId: u.id, action: "auth.login", ip: "198.51.100.1", at: old(200) },
      { actorId: u.id, action: "auth.login", ip: "198.51.100.2", at: old(10) },
      { actorId: u.id, action: "auth.logout", at: old(6 * 365) },
    ]);
    await db.insert(notifications).values([
      {
        userId: u.id,
        title: "lida",
        message: "x",
        read: true,
        createdAt: old(200),
      },
      {
        userId: u.id,
        title: "nova",
        message: "x",
        read: false,
        createdAt: old(10),
      },
      {
        userId: u.id,
        title: "velha",
        message: "x",
        read: false,
        createdAt: old(400),
      },
    ]);
    await db.insert(participationRequests).values([
      {
        projectId: p.id,
        userId: u.id,
        status: "rejeitado",
        reviewedAt: old(400),
        createdAt: old(410),
      },
      {
        projectId: p.id,
        userId: u.id,
        status: "pendente",
        createdAt: old(400),
      },
    ]);
    await db.insert(passwordResetTokens).values([
      {
        userId: u.id,
        tokenHash: "h-old-lgpd",
        expiresAt: new Date(Date.now() - 10 * 86_400_000),
      },
      {
        userId: u.id,
        tokenHash: "h-new-lgpd",
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    ]);

    const r = await runRetention();
    expect(r.auditIpsErased).toBeGreaterThanOrEqual(1);
    expect(r.auditRowsDeleted).toBeGreaterThanOrEqual(1);

    const logs = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorId, u.id));
    expect(logs).toHaveLength(2);
    expect(logs.map(l => l.ip).sort()).toEqual([null, "198.51.100.2"].sort());

    const notes = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, u.id));
    expect(notes.map(n => n.title)).toEqual(["nova"]);

    const reqs = await db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.userId, u.id));
    expect(reqs.map(q => q.status)).toEqual(["pendente"]);

    const tokens = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, u.id));
    expect(tokens.map(t => t.tokenHash)).toEqual(["h-new-lgpd"]);
  });
});

describe("auditoria: acesso restrito ao admin", () => {
  it("aluno e professor não leem nem exportam a trilha", async () => {
    for (const role of ["aluno", "professor"] as const) {
      const c = await callerFor(await createUser(role));
      expect(await code(c.admin.audit({}))).toBe("FORBIDDEN");
      expect(await code(c.admin.auditExport({}))).toBe("FORBIDDEN");
      expect(await code(c.admin.runRetention())).toBe("FORBIDDEN");
    }
  });

  it("admin filtra por ação, vê quem agiu e a exportação fica registrada", async () => {
    const admin = await createUser("admin");
    const alvo = await createUser("aluno");
    const c = await callerFor(admin);
    await c.admin.updateUserRole({ userId: alvo.id, role: "professor" });

    const page = await c.admin.audit({ action: "admin.role_changed" });
    const row = page.data.find(r => r.targetId === alvo.id);
    expect(row?.actorName).toBe(admin.name);
    expect(JSON.parse(row!.meta!)).toEqual({ from: "aluno", to: "professor" });
    expect(findSensitiveKeys(page)).toEqual([]);
    expect(JSON.stringify(page)).not.toContain(admin.email!);

    await c.admin.auditExport({ action: "admin.role_changed" });
    expect(await actions(admin.id)).toContain("admin.audit_exported");
  });
});
