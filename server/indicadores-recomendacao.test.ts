/**
 * Recomendação explicável, indicadores/alertas, horário e comprovações nas
 * horas, relatório do aluno v2 e relatório financeiro. Banco SQLite real.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import {
  projectMembers,
  projectSkills,
  projectTasks,
  projects,
  skills,
  timeEntries,
  userSkills,
  users,
} from "../drizzle/schema";
import { addDaysYmd, todayYmd } from "./api/_shared";
import { scoreMatch, terms } from "./services/matching";
import { deriveAlerts, lastMonths } from "./services/indicatorService";
import { endTime, hhmmToMinutes } from "../shared/report";
import {
  callerFor,
  createUser,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
  const { seedBaseSkills } = await import("./seed-core");
  await seedBaseSkills(db);
});
afterAll(teardownTestDb);

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (e) {
    if (e instanceof TRPCError) return e.code;
    throw e;
  }
};

const skillId = async (name: string) =>
  (await db.select().from(skills).where(eq(skills.name, name)))[0].id;

async function project(
  ownerId: number,
  title: string,
  area: string,
  skillNames: [string, boolean][] = [],
  extra: Partial<typeof projects.$inferInsert> = {}
) {
  const [p] = await db
    .insert(projects)
    .values({
      title,
      description: `${title}: descrição do projeto com sensores e painel web.`,
      thematicArea: area,
      ownerId,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
      ...extra,
    })
    .returning();
  for (const [name, required] of skillNames)
    await db
      .insert(projectSkills)
      .values({ projectId: p.id, skillId: await skillId(name), required });
  return p;
}

async function giveSkills(
  userId: number,
  list: [string, "basico" | "intermediario" | "avancado"][]
) {
  for (const [name, level] of list)
    await db
      .insert(userSkills)
      .values({ userId, skillId: await skillId(name), level });
}

const daysAgo = (n: number) => addDaysYmd(todayYmd(), -n);

// ─── Funções puras ────────────────────────────────────────────────────────────
describe("matching (puro)", () => {
  it("termos: sem acento, sem stopwords e com plural simples", () => {
    const t = terms("Análise dos sensores de umidade para o projeto");
    expect(t.has("analise")).toBe(true);
    expect(t.has("sensor")).toBe(true);
    expect(t.has("umidade")).toBe(true);
    expect(t.has("projeto")).toBe(false);
    expect(t.has("para")).toBe(false);
  });

  it("pontua competências ponderando obrigatória × desejável e nível", () => {
    const target = {
      skills: [
        { skillId: 1, name: "Python", required: true },
        { skillId: 2, name: "SQL", required: false },
      ],
      text: "",
      area: "IoT",
    };
    const full = scoreMatch(
      {
        skills: [
          { skillId: 1, name: "Python", level: "avancado" },
          { skillId: 2, name: "SQL", level: "avancado" },
        ],
        text: "",
        areas: [],
      },
      target
    );
    expect(full.parts.skills).toBe(1);
    expect(full.score).toBe(70);

    const partial = scoreMatch(
      {
        skills: [{ skillId: 1, name: "Python", level: "basico" }],
        text: "",
        areas: ["IoT"],
      },
      target
    );
    // (1 × 0,6) / 1,5 = 0,4 → 28 pontos + 10 da área = 38.
    expect(partial.parts.skills).toBe(0.4);
    expect(partial.score).toBe(38);
    expect(partial.missing).toEqual([{ name: "SQL", required: false }]);
    expect(partial.reasons.join(" ")).toContain("Python (básico)");
    expect(partial.reasons.join(" ")).toContain("SQL (desejável)");
    expect(partial.reasons.join(" ")).toContain("Já atuou na área de IoT");
  });

  it("termos em comum somam até 20 pontos e aparecem nos motivos", () => {
    const r = scoreMatch(
      {
        skills: [],
        text: "Gosto de irrigação, sensores, umidade e hortas",
        areas: [],
      },
      {
        skills: [],
        text: "Horta com sensores de umidade e irrigação automática",
        area: "IoT",
      }
    );
    expect(r.commonTerms).toEqual(["horta", "irrigacao", "sensor", "umidade"]);
    expect(r.score).toBe(20);
    expect(r.reasons[0]).toContain("ainda não informou");
  });

  it("horário: fim = início + duração", () => {
    expect(endTime("14:00", 90)).toBe("15:30");
    expect(endTime("23:00", 60)).toBe("24:00");
    expect(hhmmToMinutes("08:15")).toBe(495);
  });
});

describe("alertas (puro)", () => {
  const base = {
    id: 1,
    title: "P",
    status: "ativo",
    createdAt: "2026-01-01 00:00:00",
    approvedMinutes: 0,
    pendingCount: 0,
    pendingOld: 0,
    tasksTotal: 0,
    tasksDone: 0,
    tasksOverdue: 0,
    budgetCents: null as number | null,
    spentCents: 0,
    members: 0,
    expensesWithoutProof: 0,
    lastActivity: "2026-03-01",
  };
  it("aplica cada regra com o limiar documentado", () => {
    const rules = (over: Partial<typeof base>) =>
      deriveAlerts([{ ...base, ...over } as never], "2026-03-10").map(
        a => a.rule
      );
    expect(rules({})).toEqual([]);
    expect(rules({ budgetCents: 1000, spentCents: 800 })).toEqual([
      "orcamento_alto",
    ]);
    expect(rules({ budgetCents: 1000, spentCents: 799 })).toEqual([]);
    expect(rules({ budgetCents: 1000, spentCents: 1001 })).toEqual([
      "orcamento_estourado",
    ]);
    expect(rules({ tasksOverdue: 2 })).toEqual(["tarefas_atrasadas"]);
    expect(rules({ pendingOld: 1 })).toEqual(["horas_paradas"]);
    expect(rules({ lastActivity: "2026-02-17" })).toEqual(["projeto_inativo"]);
    expect(rules({ lastActivity: "2026-02-18" })).toEqual([]);
    expect(rules({ status: "concluido", lastActivity: "2025-01-01" })).toEqual(
      []
    );
    expect(rules({ expensesWithoutProof: 3 })).toEqual([
      "gasto_sem_comprovante",
    ]);
  });
  it("ordena críticos antes de avisos e informações", () => {
    const a = deriveAlerts(
      [
        {
          ...base,
          expensesWithoutProof: 1,
          tasksOverdue: 1,
          budgetCents: 10,
          spentCents: 20,
        },
      ] as never,
      "2026-03-10"
    );
    expect(a.map(x => x.severity)).toEqual(["critico", "atencao", "info"]);
  });
  it("lastMonths cruza a virada do ano", () => {
    expect(lastMonths("2026-02-15", 3)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });
});

// ─── Horário e comprovação nas horas ──────────────────────────────────────────
describe("horário e comprovação nas horas", () => {
  async function setup() {
    const dono = await createUser("professor");
    const aluno = await createUser("aluno");
    const p = await project(dono.id, "Projeto Horário", "IoT");
    await db.insert(projectMembers).values({
      projectId: p.id,
      userId: aluno.id,
      joinedAt: "2026-01-01T00:00:00.000Z",
    });
    return { dono, aluno, p };
  }

  it("aceita horário e link; recusa sobreposição, meia-noite e link perigoso", async () => {
    const { aluno, p } = await setup();
    const c = await callerFor(aluno);
    const day = daysAgo(2);
    const base = {
      projectId: p.id,
      workDate: day,
      description: "Montagem do circuito",
    };
    await c.timeEntries.log({
      ...base,
      minutes: 90,
      startTime: "14:00",
      evidenceUrl: "https://github.com/exemplo/repo/commit/abc123",
    });
    // 15:00–16:00 colide com 14:00–15:30.
    await expect(
      c.timeEntries.log({ ...base, minutes: 60, startTime: "15:00" })
    ).rejects.toThrow(/conflito.*14:00–15:30/);
    // Encostar no fim não é sobreposição.
    await c.timeEntries.log({ ...base, minutes: 30, startTime: "15:30" });
    // Sem horário continua permitido.
    await c.timeEntries.log({ ...base, minutes: 30 });
    await expect(
      c.timeEntries.log({ ...base, minutes: 120, startTime: "23:00" })
    ).rejects.toThrow(/meia-noite/);
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,<script>",
      "ftp://exemplo.org/a",
      "https://user:senha@exemplo.org/",
      "exemplo.org/sem-protocolo",
    ])
      expect(
        await code(
          c.timeEntries.log({ ...base, minutes: 10, evidenceUrl: bad })
        )
      ).toBe("BAD_REQUEST");
    expect(
      await code(
        c.timeEntries.log({ ...base, minutes: 10, startTime: "24:00" })
      )
    ).toBe("BAD_REQUEST");
  });

  it("o banco também barra sobreposição, link perigoso e edição de comprovação aprovada", async () => {
    const { dono, aluno, p } = await setup();
    const day = daysAgo(3);
    const row = (o: Partial<typeof timeEntries.$inferInsert>) => ({
      projectId: p.id,
      userId: aluno.id,
      workDate: day,
      minutes: 60,
      description: "x",
      ...o,
    });
    const [ok] = await db
      .insert(timeEntries)
      .values(row({ startTime: "09:00" }))
      .returning();
    await expect(
      db.insert(timeEntries).values(row({ startTime: "09:30" }))
    ).rejects.toThrow();
    await expect(
      db.insert(timeEntries).values(row({ startTime: "9:30" }))
    ).rejects.toThrow();
    await expect(
      db
        .insert(timeEntries)
        .values(row({ startTime: "11:00", evidenceUrl: "javascript:x" }))
    ).rejects.toThrow();
    await db
      .update(timeEntries)
      .set({ status: "aprovado", reviewedBy: dono.id })
      .where(eq(timeEntries.id, ok.id));
    await expect(
      db
        .update(timeEntries)
        .set({ evidenceUrl: "https://exemplo.org/outro" })
        .where(eq(timeEntries.id, ok.id))
    ).rejects.toThrow();
    await expect(
      db
        .update(timeEntries)
        .set({ startTime: "10:00" })
        .where(eq(timeEntries.id, ok.id))
    ).rejects.toThrow();
  });

  it("relatório v2 traz horário, comprovação, quem aprovou e resumo mensal", async () => {
    const { dono, aluno, p } = await setup();
    const c = await callerFor(aluno);
    await c.timeEntries.log({
      projectId: p.id,
      workDate: daysAgo(4),
      minutes: 120,
      startTime: "08:00",
      description: "Coleta de dados em campo",
      evidenceUrl: "https://exemplo.org/fotos/coleta",
    });
    await c.timeEntries.log({
      projectId: p.id,
      workDate: daysAgo(4),
      minutes: 30,
      description: "Relatório rápido sem horário",
    });
    const mine = await c.timeEntries.listMine({ page: 1, limit: 10 });
    const d = await callerFor(dono);
    for (const { entry } of mine.data)
      await d.timeEntries.review({ id: entry.id, status: "aprovado" });

    const r = await c.reports.preview({ projectId: p.id });
    expect(r.v).toBe(2);
    expect(r.totals.withEvidence).toBe(1);
    expect(r.totals.withTime).toBe(1);
    const [first, second] = r.projects[0].entries;
    expect(first).toMatchObject({
      start: "08:00",
      end: "10:00",
      evidenceUrl: "https://exemplo.org/fotos/coleta",
      approvedBy: dono.name,
    });
    expect(first.approvedOn).toBe(todayYmd());
    expect(second.start).toBeNull();
    expect(r.projects[0].byMonth).toEqual([
      { month: daysAgo(4).slice(0, 7), minutes: 150 },
    ]);
    const issued = await c.reports.issue({ projectId: p.id });
    const v = await (
      await callerFor(null)
    ).reports.verify({
      code: issued.code,
    });
    expect(v.intact).toBe(true);
    expect(v.payload!.projects[0].entries[0].evidenceUrl).toBe(
      "https://exemplo.org/fotos/coleta"
    );
  });
});

// ─── Relatório financeiro ─────────────────────────────────────────────────────
describe("relatório financeiro", () => {
  it("guarda nº do documento e comprovante; relatório só para responsável/admin", async () => {
    const dono = await createUser("professor", { name: "Profa. Dona" });
    const outro = await createUser("professor");
    const aluno = await createUser("aluno", { name: "Aluna Horas" });
    const admin = await createUser("admin");
    const p = await project(dono.id, "Projeto Financeiro", "IoT");
    await db
      .insert(projectMembers)
      .values({ projectId: p.id, userId: aluno.id });
    const c = await callerFor(dono);
    await c.finance.setBudget({ projectId: p.id, budgetCents: 100_000 });
    await c.finance.create({
      projectId: p.id,
      category: "equipamento",
      description: "Sensores",
      amountCents: 30_000,
      spentOn: daysAgo(10),
      documentNumber: "NF 123",
      receiptUrl: "https://exemplo.org/nf-123.pdf",
    });
    await c.finance.create({
      projectId: p.id,
      category: "material",
      description: "Cabos",
      amountCents: 5_000,
      spentOn: daysAgo(5),
    });
    expect(
      await code(
        c.finance.create({
          projectId: p.id,
          category: "material",
          description: "Ruim",
          amountCents: 1,
          spentOn: daysAgo(1),
          receiptUrl: "javascript:alert(1)",
        })
      )
    ).toBe("BAD_REQUEST");
    await db.insert(timeEntries).values({
      projectId: p.id,
      userId: aluno.id,
      workDate: daysAgo(3),
      minutes: 180,
      description: "Montagem",
      status: "aprovado",
      reviewedBy: dono.id,
    });

    for (const u of [outro, aluno])
      expect(
        await code((await callerFor(u)).finance.report({ projectId: p.id }))
      ).toBe("FORBIDDEN");
    expect(
      await code((await callerFor(admin)).finance.report({ projectId: p.id }))
    ).toBe(null);

    const r = await c.finance.report({ projectId: p.id });
    expect(r.project).toMatchObject({
      title: "Projeto Financeiro",
      owner: "Profa. Dona",
    });
    expect(r.spentCents).toBe(35_000);
    expect(r.remainingCents).toBe(65_000);
    expect(r.expenses).toHaveLength(2);
    expect(r.expenses[0]).toMatchObject({
      documentNumber: "NF 123",
      receiptUrl: "https://exemplo.org/nf-123.pdf",
    });
    expect(r.expenses[1].documentNumber).toBeNull();
    expect(r.hours).toEqual([
      { name: "Aluna Horas", minutes: 180, entries: 1 },
    ]);
  });
});

// ─── Recomendação ─────────────────────────────────────────────────────────────
describe("recomendação", () => {
  it("aluno recebe projetos compatíveis com motivos e sem os que já participa", async () => {
    const prof = await createUser("professor", { name: "Prof Rec" });
    const aluno = await createUser("aluno");
    await db
      .update(users)
      .set({ bio: "Gosto de aprendizado de máquina e previsão" })
      .where(eq(users.id, aluno.id));
    await giveSkills(aluno.id, [
      ["Machine Learning", "avancado"],
      ["SQL", "intermediario"],
    ]);
    const bom = await project(prof.id, "Previsão de safra", "Agronegócio", [
      ["Machine Learning", true],
      ["SQL", true],
    ]);
    const fraco = await project(prof.id, "Portal de eventos", "Educação", [
      ["UI/UX Design", true],
      ["SQL", false],
    ]);
    const nada = await project(prof.id, "Robô seguidor", "Robótica", [
      ["Arduino/Eletrônica", true],
    ]);
    const jaMembro = await project(prof.id, "Já participo", "Saúde", [
      ["Machine Learning", true],
    ]);
    const cheio = await project(
      prof.id,
      "Projeto lotado",
      "Saúde",
      [["Machine Learning", true]],
      { maxMembers: 1 }
    );
    const pendente = await project(
      prof.id,
      "Não aprovado",
      "Saúde",
      [["Machine Learning", true]],
      { approvalStatus: "pendente_aprovacao" }
    );
    await db.insert(projectMembers).values([
      { projectId: jaMembro.id, userId: aluno.id },
      { projectId: cheio.id, userId: (await createUser("aluno")).id },
    ]);

    const r = await (await callerFor(aluno)).recommendations.projectsForMe();
    expect(r.hasSkills).toBe(true);
    const ids = r.items.map(i => i.project.id);
    expect(ids[0]).toBe(bom.id);
    expect(ids).toContain(fraco.id);
    for (const excluded of [nada.id, jaMembro.id, cheio.id, pendente.id])
      expect(ids).not.toContain(excluded);
    const top = r.items[0];
    // Cobertura (1 + 0,85) / 2 = 0,925 (arredondada para 0,93 na resposta).
    expect(top.parts.skills).toBe(0.93);
    expect(top.reasons[0]).toContain("Cobre 2 de 2");
    expect(top.project.owner).toBe("Prof Rec");
  });

  it("responsável vê alunos com perfil para o projeto; outros não", async () => {
    const prof = await createUser("professor");
    const outro = await createUser("professor");
    const p = await project(prof.id, "Rede de sensores", "IoT", [
      ["Arduino/Eletrônica", true],
      ["Python", false],
    ]);
    const forte = await createUser("aluno", { name: "Aluno Forte" });
    const medio = await createUser("aluno", { name: "Aluno Médio" });
    const semPerfil = await createUser("aluno");
    const membro = await createUser("aluno");
    await giveSkills(forte.id, [
      ["Arduino/Eletrônica", "avancado"],
      ["Python", "avancado"],
    ]);
    await giveSkills(medio.id, [["Arduino/Eletrônica", "basico"]]);
    await giveSkills(membro.id, [["Arduino/Eletrônica", "avancado"]]);
    await giveSkills(semPerfil.id, [["Java", "avancado"]]);
    await db
      .insert(projectMembers)
      .values({ projectId: p.id, userId: membro.id });

    expect(
      await code(
        (await callerFor(outro)).recommendations.studentsForProject({
          projectId: p.id,
        })
      )
    ).toBe("FORBIDDEN");
    expect(
      await code(
        (await callerFor(forte)).recommendations.studentsForProject({
          projectId: p.id,
        })
      )
    ).toBe("FORBIDDEN");

    const r = await (
      await callerFor(prof)
    ).recommendations.studentsForProject({ projectId: p.id });
    const names = r.items.map(i => i.student.name);
    expect(names[0]).toBe("Aluno Forte");
    expect(names).toContain("Aluno Médio");
    expect(r.items.map(i => i.student.id)).not.toContain(membro.id);
    expect(r.items.map(i => i.student.id)).not.toContain(semPerfil.id);
    expect(JSON.stringify(r)).not.toMatch(/email|birthDate|passwordHash/);
  });
});

// ─── Indicadores ──────────────────────────────────────────────────────────────
describe("indicadores", () => {
  it("aluno não acessa; professor vê só os seus; admin vê a instituição", async () => {
    const aluno = await createUser("aluno");
    const profA = await createUser("professor");
    const profB = await createUser("professor");
    const admin = await createUser("admin");
    const pa = await project(profA.id, "Projeto A", "IoT", [["Python", true]]);
    const pb = await project(profB.id, "Projeto B", "Saúde");

    expect(await code((await callerFor(aluno)).indicators.overview())).toBe(
      "FORBIDDEN"
    );
    const a = await (await callerFor(profA)).indicators.overview();
    expect(a.scope).toBe("meus_projetos");
    expect(a.projects.map(p => p.id)).toEqual([pa.id]);
    const all = await (await callerFor(admin)).indicators.overview();
    expect(all.scope).toBe("instituicao");
    const allIds = all.projects.map(p => p.id);
    expect(allIds).toContain(pa.id);
    expect(allIds).toContain(pb.id);
    expect(all.hoursByMonth).toHaveLength(12);
  });

  it("agrega horas, orçamento e tarefas e dispara os alertas certos", async () => {
    const prof = await createUser("professor");
    const aluno = await createUser("aluno");
    const outroAluno = await createUser("aluno");
    await giveSkills(outroAluno.id, [["Docker", "avancado"]]);
    const p = await project(prof.id, "Projeto Indicadores", "Segurança", [
      ["Docker", true],
      ["Segurança da Informação", true],
    ]);
    await db
      .insert(projectMembers)
      .values({ projectId: p.id, userId: aluno.id });
    await db.insert(projectTasks).values([
      {
        projectId: p.id,
        title: "Atrasada",
        createdBy: prof.id,
        dueDate: daysAgo(3),
      },
      {
        projectId: p.id,
        title: "Feita",
        createdBy: prof.id,
        status: "concluido",
        dueDate: daysAgo(3),
      },
    ]);
    await db.insert(timeEntries).values([
      {
        projectId: p.id,
        userId: aluno.id,
        workDate: daysAgo(2),
        minutes: 120,
        description: "ok",
        status: "aprovado",
        reviewedBy: prof.id,
      },
      {
        projectId: p.id,
        userId: aluno.id,
        workDate: daysAgo(12),
        minutes: 60,
        description: "parada",
        createdAt: sql`datetime('now', '-10 days')` as never,
      },
    ]);
    const c = await callerFor(prof);
    await c.finance.setBudget({ projectId: p.id, budgetCents: 10_000 });
    await c.finance.create({
      projectId: p.id,
      category: "software",
      description: "Licença",
      amountCents: 12_000,
      spentOn: daysAgo(1),
    });

    const r = await c.indicators.overview();
    const row = r.projects.find(x => x.id === p.id)!;
    expect(row).toMatchObject({
      approvedMinutes: 120,
      pendingCount: 1,
      pendingOld: 1,
      tasksTotal: 2,
      tasksDone: 1,
      tasksOverdue: 1,
      budgetCents: 10_000,
      spentCents: 12_000,
      executionPct: 120,
      members: 1,
      expensesWithoutProof: 1,
    });
    expect(r.kpis.completionPct).toBe(50);
    expect(r.kpis.activeStudents30d).toBe(1);
    const rules = r.alerts.filter(a => a.projectId === p.id).map(a => a.rule);
    expect(rules).toEqual([
      "orcamento_estourado",
      "tarefas_atrasadas",
      "horas_paradas",
      "gasto_sem_comprovante",
    ]);
    const month = r.hoursByMonth.find(m => m.month === daysAgo(2).slice(0, 7))!;
    expect(month.approved).toBeGreaterThanOrEqual(120);
    const gap = Object.fromEntries(r.skillsGap.map(g => [g.skill, g]));
    expect(gap["Segurança da Informação"].status).toBe("sem_oferta");
    expect(gap["Docker"].students).toBeGreaterThanOrEqual(1);
    expect(r.hoursByArea[0]).toMatchObject({
      area: "Segurança",
      minutes: 120,
    });
  });
});
