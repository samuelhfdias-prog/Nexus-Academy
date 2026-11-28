/** Testes da Fase 3 (contratos de API usados pela nova interface). */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { projects, type User } from "../drizzle/schema";
import {
  callerFor,
  createUser,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

async function makeProject(
  owner: User,
  overrides: Partial<typeof projects.$inferInsert> = {}
) {
  await db.insert(projects).values({
    title: "P",
    description: "Descrição suficientemente longa",
    thematicArea: "IoT",
    ownerId: owner.id,
    startDate: "2026-01-01",
    approvalStatus: "aprovado",
    ...overrides,
  });
}

describe("dashboard.publicStats", () => {
  it("conta só projetos públicos, aprovados e ativos; não exige login", async () => {
    const { resetPublicStatsCacheForTests } = await import("./api/dashboard");
    const owner = await createUser("professor");
    await createUser("aluno");
    await createUser("aluno");
    await makeProject(owner, { thematicArea: "IoT" });
    await makeProject(owner, { thematicArea: "Saúde" });
    await makeProject(owner, { thematicArea: "Robótica", isPublic: false });
    await makeProject(owner, {
      thematicArea: "Educação",
      approvalStatus: "pendente_aprovacao",
    });
    await makeProject(owner, {
      thematicArea: "Segurança",
      status: "concluido",
    });

    resetPublicStatsCacheForTests();
    const stats = await (await callerFor(null)).dashboard.publicStats();
    expect(stats).toEqual({ activeProjects: 2, thematicAreas: 2, students: 2 });
  });
});
