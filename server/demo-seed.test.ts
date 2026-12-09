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
  it("aluno demo tem 13h aprovadas e 3h30 aguardando; comprovante já sai com dados", async () => {
    const aluno = await who("aluno@demo.nexus");
    const c = await callerFor(aluno);
    const sum = await c.timeEntries.mySummary();
    const by = (s: string) =>
      sum.filter(r => r.status === s).reduce((a, r) => a + r.minutes, 0);
    expect(by("aprovado")).toBe(780);
    expect(by("pendente")).toBe(210);
    expect(by("rejeitado")).toBe(60);
    const r = await c.reports.preview({});
    expect(r.totals.minutes).toBe(780);
    expect(r.totals.tasksCompleted).toBe(1);
    expect((await c.reports.issue({})).code).toMatch(/^NX-/);
  });

  it("professora demo vê orçamento e gastos; aluno demo não vê o financeiro", async () => {
    const prof = await who("professora@demo.nexus");
    const aluno = await who("aluno@demo.nexus");
    const projectId = (await (await callerFor(prof)).projects.myProjects())
      .owned[0].id;
    const s = await (await callerFor(prof)).finance.summary({ projectId });
    expect(s.budgetCents).toBe(500_000);
    expect(s.spentCents).toBe(99_350);
    expect(s.overBudget).toBe(false);
    await expect(
      (await callerFor(aluno)).finance.summary({ projectId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
