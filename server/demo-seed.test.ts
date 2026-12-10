/** A demo nasce com horas e financeiro de exemplo, para testar o comprovante sem cadastrar nada. */
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { users } from "../drizzle/schema";
import { callerFor, setupTestDb, teardownTestDb } from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
  process.env.DEMO_PASSWORD = "senha-demo-apenas-para-teste-123";
  const { prepareDemoDatabase } = await import("./demo");
  await prepareDemoDatabase(
    db,
    path.resolve(import.meta.dirname, "../drizzle")
  );
});
afterAll(teardownTestDb);

const who = async (email: string) =>
  (await db.select().from(users).where(eq(users.email, email)))[0];

describe("dados de exemplo da demo", () => {
  it("aluno demo tem 22h30 aprovadas e 3h30 aguardando; comprovante já sai com horário e comprovação", async () => {
    const aluno = await who("aluno@demo.nexus");
    const c = await callerFor(aluno);
    const sum = await c.timeEntries.mySummary();
    const by = (s: string) =>
      sum.filter(r => r.status === s).reduce((a, r) => a + r.minutes, 0);
    expect(by("aprovado")).toBe(1350);
    expect(by("pendente")).toBe(210);
    expect(by("rejeitado")).toBe(60);
    const r = await c.reports.preview({});
    expect(r.totals.minutes).toBe(1350);
    expect(r.totals.tasksCompleted).toBe(2);
    expect(r.totals.withTime).toBe(8);
    expect(r.totals.withEvidence).toBe(7);
    expect(r.projects[0].byMonth!.length).toBeGreaterThanOrEqual(4);
    expect((await c.reports.issue({})).code).toMatch(/^NX-/);
  });

  it("professora demo vê orçamento e gastos; aluno demo não vê o financeiro", async () => {
    const prof = await who("professora@demo.nexus");
    const aluno = await who("aluno@demo.nexus");
    const projectId = (
      await (await callerFor(prof)).projects.myProjects()
    ).owned.find(p => p.title.startsWith("Monitoramento"))!.id;
    const s = await (await callerFor(prof)).finance.summary({ projectId });
    expect(s.budgetCents).toBe(500_000);
    expect(s.spentCents).toBe(145_450);
    expect(s.overBudget).toBe(false);
    await expect(
      (await callerFor(aluno)).finance.summary({ projectId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("aluno demo recebe recomendações; professora vê alunos sugeridos", async () => {
    const aluno = await who("aluno@demo.nexus");
    const prof = await who("professora@demo.nexus");
    const rec = await (await callerFor(aluno)).recommendations.projectsForMe();
    expect(rec.hasSkills).toBe(true);
    expect(rec.items.length).toBeGreaterThanOrEqual(2);
    expect(rec.items.every(i => i.reasons.length > 0)).toBe(true);
    const horta = (
      await (await callerFor(prof)).projects.myProjects()
    ).owned.find(p => p.title.startsWith("Monitoramento"))!;
    const st = await (
      await callerFor(prof)
    ).recommendations.studentsForProject({ projectId: horta.id });
    expect(st.items.map(i => i.student.name)).toContain("Ana Ribeiro (demo)");
  });

  it("indicadores já mostram os alertas de cada regra", async () => {
    const admin = await who("admin@demo.nexus");
    const prof = await who("professora@demo.nexus");
    const all = await (await callerFor(admin)).indicators.overview();
    const rules = new Set(all.alerts.map(a => a.rule));
    for (const r of [
      "orcamento_estourado",
      "orcamento_alto",
      "tarefas_atrasadas",
      "horas_paradas",
      "projeto_inativo",
      "gasto_sem_comprovante",
    ])
      expect(rules, r).toContain(r);
    expect(all.kpis.reviewAvgDays).toBe(4);
    expect(
      all.hoursByMonth.filter(m => m.approved > 0).length
    ).toBeGreaterThanOrEqual(4);
    const mine = await (await callerFor(prof)).indicators.overview();
    expect(mine.projects).toHaveLength(3);
    expect(mine.skillsGap.length).toBeGreaterThan(0);
    // Nenhum aluno demo declara Gestão de Projetos, pedida pelo portal.
    expect(mine.skillsGap[0]).toMatchObject({
      skill: "Gestão de Projetos",
      status: "sem_oferta",
    });
    // Dados com datas plausíveis: a última atividade não é "hoje".
    const today = new Date().toISOString().slice(0, 10);
    for (const p of mine.projects) expect(p.lastActivity).not.toBe(today);
  });
});
