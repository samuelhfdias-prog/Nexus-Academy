/**
 * Regras de integridade que valem NO BANCO (migração 0005), mesmo quando a
 * aplicação é contornada (SQL direto, scripts, outra instância).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import {
  participationReports,
  projectExpenses,
  projects,
  timeEntries,
} from "../drizzle/schema";
import { createUser, setupTestDb, teardownTestDb } from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

async function base() {
  const prof = await createUser("professor");
  const aluno = await createUser("aluno");
  const [p] = await db
    .insert(projects)
    .values({
      title: "P",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: prof.id,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
    })
    .returning();
  return { prof, aluno, p };
}
const entry = (b: Awaited<ReturnType<typeof base>>, over = {}) => ({
  projectId: b.p.id,
  userId: b.aluno.id,
  workDate: "2026-03-10",
  minutes: 60,
  description: "Trabalho de teste",
  status: "pendente" as const,
  ...over,
});
/** O Drizzle embrulha o erro ("Failed query"); a mensagem do gatilho fica em `cause`. */
const fails = async (p: Promise<unknown>, msg: RegExp) => {
  let text = "";
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    text = `${err.cause?.message ?? ""} ${err.message ?? ""}`;
  }
  expect(text, "a gravação deveria ter sido recusada").toMatch(msg);
};

describe("integridade no banco", () => {
  it("recusa datas de calendário impossíveis", async () => {
    const b = await base();
    await fails(
      db.insert(timeEntries).values(entry(b, { workDate: "2026-02-30" })),
      /workDate inválida/
    );
    await fails(
      db.insert(timeEntries).values(entry(b, { workDate: "10/03/2026" })),
      /workDate inválida/
    );
    await fails(
      db.insert(projectExpenses).values({
        projectId: b.p.id,
        category: "outros",
        description: "x gasto",
        amountCents: 100,
        spentOn: "2026-13-01",
      }),
      /spentOn inválida/
    );
    await db.insert(timeEntries).values(entry(b));
  });

  it("teto de 16h/dia vale no banco (insert e update), ignorando rejeitadas", async () => {
    const b = await base();
    await db.insert(timeEntries).values(entry(b, { minutes: 900 }));
    await fails(
      db.insert(timeEntries).values(entry(b, { minutes: 61 })),
      /limite de 16h/
    );
    await db.insert(timeEntries).values(entry(b, { minutes: 60 }));
    await db
      .insert(timeEntries)
      .values(entry(b, { minutes: 500, status: "rejeitado" }));
    const [second] = await db
      .insert(timeEntries)
      .values(entry(b, { workDate: "2026-03-11", minutes: 10 }))
      .returning();
    await fails(
      db.run(
        sql`update time_entries set workDate='2026-03-10' where id=${second.id}`
      ),
      /limite de 16h/
    );
  });

  it("horas aprovadas não mudam de conteúdo; status ainda pode mudar", async () => {
    const b = await base();
    const [e] = await db
      .insert(timeEntries)
      .values(
        entry(b, {
          status: "aprovado",
          reviewedBy: b.prof.id,
          reviewedAt: new Date().toISOString(),
        })
      )
      .returning();
    await fails(
      db.run(sql`update time_entries set minutes=900 where id=${e.id}`),
      /aprovadas não podem/
    );
    await fails(
      db.run(sql`update time_entries set description='outra' where id=${e.id}`),
      /aprovadas não podem/
    );
    await db.run(
      sql`update time_entries set status='rejeitado' where id=${e.id}`
    );
  });

  it("ninguém revisa as próprias horas", async () => {
    const b = await base();
    const [e] = await db.insert(timeEntries).values(entry(b)).returning();
    await fails(
      db.run(
        sql`update time_entries set status='aprovado', reviewedBy=${b.aluno.id} where id=${e.id}`
      ),
      /próprias horas/
    );
    await db.run(
      sql`update time_entries set status='aprovado', reviewedBy=${b.prof.id} where id=${e.id}`
    );
  });

  it("apagar a tarefa (SET NULL) não é bloqueado pela imutabilidade", async () => {
    const b = await base();
    const { projectTasks } = await import("../drizzle/schema");
    const [t] = await db
      .insert(projectTasks)
      .values({ projectId: b.p.id, title: "T", createdBy: b.prof.id })
      .returning();
    await db.insert(timeEntries).values(
      entry(b, {
        taskId: t.id,
        status: "aprovado",
        reviewedBy: b.prof.id,
        reviewedAt: new Date().toISOString(),
      })
    );
    await db.run(sql`delete from project_tasks where id=${t.id}`);
  });

  it("comprovante: instantâneo imutável; revogação irreversível", async () => {
    const b = await base();
    await db.insert(participationReports).values({
      code: "NX-TEST-AAAA-BBBB",
      userId: b.aluno.id,
      payload: "{}",
      payloadHash: "h",
    });
    const upd = (set: string) =>
      db.run(
        sql.raw(
          `update participation_reports set ${set} where code='NX-TEST-AAAA-BBBB'`
        )
      );
    await fails(upd(`payload='{"x":1}'`), /não pode ser alterado/);
    await fails(upd(`payloadHash='z'`), /não pode ser alterado/);
    await fails(upd(`code='NX-OTHER-AAAA-BBBB'`), /não pode ser alterado/);
    await upd(`revokedAt='2026-03-01T00:00:00.000Z'`);
    await fails(upd(`revokedAt=NULL`), /irreversível/);
  });

  it("apagar usuário/projeto continua funcionando (cascatas não são bloqueadas)", async () => {
    const b = await base();
    await db.insert(timeEntries).values(
      entry(b, {
        status: "aprovado",
        reviewedBy: b.prof.id,
        reviewedAt: new Date().toISOString(),
      })
    );
    await db.run(sql`delete from projects where id=${b.p.id}`);
    expect(
      (await db.run(sql`select 1 from time_entries where projectId=${b.p.id}`))
        .rows
    ).toHaveLength(0);
  });
});
