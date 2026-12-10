/**
 * Financeiro, horas de dedicação e comprovante de participação.
 * Banco SQLite real (harness) — cobre autorização, limites e integridade do relatório.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import {
  participationReports,
  projectMembers,
  projectTasks,
  projects,
} from "../drizzle/schema";
import { addDaysYmd, isValidYmd, todayYmd } from "./api/_shared";
import { csvCell, toCsv } from "../shared/csv";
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

async function scenario() {
  const dono = await createUser("professor");
  const outro = await createUser("professor");
  const aluno = await createUser("aluno");
  const colega = await createUser("aluno");
  const estranho = await createUser("aluno");
  const admin = await createUser("admin");
  const [p] = await db
    .insert(projects)
    .values({
      title: "Projeto Horas",
      description: "Descrição suficientemente longa",
      thematicArea: "IoT",
      ownerId: dono.id,
      startDate: "2026-01-01",
      approvalStatus: "aprovado",
    })
    .returning();
  await db.insert(projectMembers).values([
    { projectId: p.id, userId: aluno.id },
    { projectId: p.id, userId: colega.id },
  ]);
  const [task] = await db
    .insert(projectTasks)
    .values({
      projectId: p.id,
      title: "Montar protótipo",
      createdBy: dono.id,
      assignedTo: aluno.id,
      status: "concluido",
    })
    .returning();
  return { dono, outro, aluno, colega, estranho, admin, p, task };
}

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (e) {
    if (e instanceof TRPCError) return e.code;
    throw e;
  }
};

describe("utilitários", () => {
  it("ymd é estrito (recusa 30/02) e addDaysYmd soma dias", () => {
    expect(isValidYmd("2026-02-30")).toBe(false);
    expect(isValidYmd("2026-02-28")).toBe(true);
    expect(addDaysYmd("2026-12-31", 1)).toBe("2027-01-01");
    expect(todayYmd()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("CSV neutraliza fórmulas mas preserva números negativos", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("-12,50")).toBe('"-12,50"'); // número negativo: sem apóstrofo
    expect(csvCell("-12.5")).toBe("-12.5");
    expect(csvCell("-cmd|calc")).toBe("'-cmd|calc");
    expect(csvCell('a;"b"')).toBe('"a;""b"""');
    expect(toCsv([["a", "b"]]).startsWith("﻿")).toBe(true);
  });
});

describe("financeiro", () => {
  it("só responsável e admin leem ou escrevem; demais recebem FORBIDDEN", async () => {
    const s = await scenario();
    const input = { projectId: s.p.id };
    for (const u of [s.aluno, s.outro, s.estranho]) {
      const c = await callerFor(u);
      expect(await code(c.finance.summary(input))).toBe("FORBIDDEN");
      expect(await code(c.finance.list({ ...input, page: 1, limit: 10 }))).toBe(
        "FORBIDDEN"
      );
      expect(await code(c.finance.export(input))).toBe("FORBIDDEN");
      expect(
        await code(c.finance.setBudget({ ...input, budgetCents: 100 }))
      ).toBe("FORBIDDEN");
    }
    expect(await code((await callerFor(null)).finance.summary(input))).toBe(
      "UNAUTHORIZED"
    );
    expect(await code((await callerFor(s.dono)).finance.summary(input))).toBe(
      null
    );
    expect(await code((await callerFor(s.admin)).finance.summary(input))).toBe(
      null
    );
  });

  it("lança, soma por categoria/mês e compara com o orçamento", async () => {
    const s = await scenario();
    const c = await callerFor(s.dono);
    await c.finance.setBudget({ projectId: s.p.id, budgetCents: 100_000 });
    const base = {
      projectId: s.p.id,
      description: "Compra de sensores",
      spentOn: todayYmd(),
    };
    await c.finance.create({
      ...base,
      category: "material",
      amountCents: 60_000,
    });
    await c.finance.create({
      ...base,
      category: "software",
      amountCents: 50_000,
    });
    const sum = await c.finance.summary({ projectId: s.p.id });
    expect(sum.spentCents).toBe(110_000);
    expect(sum.remainingCents).toBe(-10_000);
    expect(sum.overBudget).toBe(true);
    expect(sum.byCategory.map(x => x.category)).toEqual([
      "material",
      "software",
    ]);
    expect(sum.byMonth).toHaveLength(1);

    await c.finance.setBudget({ projectId: s.p.id, budgetCents: null });
    expect(
      (await c.finance.summary({ projectId: s.p.id })).budgetCents
    ).toBeNull();
  });

  it("valida valor, data futura e data impossível", async () => {
    const s = await scenario();
    const c = await callerFor(s.dono);
    const ok = {
      projectId: s.p.id,
      category: "outros" as const,
      description: "Despesa válida",
      amountCents: 1000,
      spentOn: todayYmd(),
    };
    expect(await code(c.finance.create({ ...ok, amountCents: 0 }))).toBe(
      "BAD_REQUEST"
    );
    expect(await code(c.finance.create({ ...ok, amountCents: -5 }))).toBe(
      "BAD_REQUEST"
    );
    expect(await code(c.finance.create({ ...ok, amountCents: 1.5 }))).toBe(
      "BAD_REQUEST"
    );
    expect(
      await code(
        c.finance.create({ ...ok, spentOn: addDaysYmd(todayYmd(), 30) })
      )
    ).toBe("BAD_REQUEST");
    expect(await code(c.finance.create({ ...ok, spentOn: "2026-02-30" }))).toBe(
      "BAD_REQUEST"
    );
    expect(await code(c.finance.create(ok))).toBeNull();
  });

  it("editar/excluir lançamento de outro projeto é negado", async () => {
    const a = await scenario();
    const b = await scenario();
    const ca = await callerFor(a.dono);
    await ca.finance.create({
      projectId: a.p.id,
      category: "outros",
      description: "Despesa do A",
      amountCents: 500,
      spentOn: todayYmd(),
    });
    const [{ expense }] = (
      await ca.finance.list({ projectId: a.p.id, page: 1, limit: 5 })
    ).data;
    const cb = await callerFor(b.dono);
    expect(await code(cb.finance.delete({ id: expense.id }))).toBe("FORBIDDEN");
    expect(
      await code(
        cb.finance.update({
          id: expense.id,
          category: "outros",
          description: "Sequestrado",
          amountCents: 1,
          spentOn: todayYmd(),
        })
      )
    ).toBe("FORBIDDEN");
    expect(await code(ca.finance.delete({ id: expense.id }))).toBeNull();
  });
});

describe("horas de dedicação", () => {
  const entry = (projectId: number, over: Record<string, unknown> = {}) => ({
    projectId,
    workDate: todayYmd(),
    minutes: 120,
    description: "Montagem do protótipo",
    ...over,
  });

  it("só quem participa registra; admin e estranho não", async () => {
    const s = await scenario();
    for (const u of [s.estranho, s.outro, s.admin])
      expect(
        await code((await callerFor(u)).timeEntries.log(entry(s.p.id)))
      ).toBe("FORBIDDEN");
    expect(
      await code((await callerFor(s.aluno)).timeEntries.log(entry(s.p.id)))
    ).toBeNull();
    expect(
      await code((await callerFor(s.dono)).timeEntries.log(entry(s.p.id)))
    ).toBeNull();
  });

  it("recusa data futura, anterior à entrada e tarefa de outro projeto", async () => {
    const s = await scenario();
    const other = await scenario();
    const c = await callerFor(s.aluno);
    expect(
      await code(
        c.timeEntries.log(
          entry(s.p.id, { workDate: addDaysYmd(todayYmd(), 5) })
        )
      )
    ).toBe("BAD_REQUEST");
    expect(
      await code(c.timeEntries.log(entry(s.p.id, { workDate: "2020-01-01" })))
    ).toBe("BAD_REQUEST");
    expect(
      await code(c.timeEntries.log(entry(s.p.id, { taskId: other.task.id })))
    ).toBe("BAD_REQUEST");
    expect(
      await code(c.timeEntries.log(entry(s.p.id, { taskId: s.task.id })))
    ).toBeNull();
  });

  it("teto de 16h/dia vale entre projetos e sob concorrência", async () => {
    const s = await scenario();
    const c = await callerFor(s.aluno);
    expect(
      await code(c.timeEntries.log(entry(s.p.id, { minutes: 960 })))
    ).toBeNull();
    expect(await code(c.timeEntries.log(entry(s.p.id, { minutes: 1 })))).toBe(
      "BAD_REQUEST"
    );
    expect(await code(c.timeEntries.log(entry(s.p.id, { minutes: 961 })))).toBe(
      "BAD_REQUEST"
    );

    const t = await scenario();
    const ct = await callerFor(t.aluno);
    const day = addDaysYmd(todayYmd(), 0);
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        code(ct.timeEntries.log(entry(t.p.id, { minutes: 300, workDate: day })))
      )
    );
    // 300 min × 3 = 900 ≤ 960; o 4º já estoura. Nunca pode passar de 3 sucessos.
    expect(results.filter(r => r === null).length).toBe(3);
    const sum = await ct.timeEntries.mySummary();
    expect(sum.reduce((a, r) => a + r.minutes, 0)).toBe(900);
  });

  it("ninguém aprova as próprias horas; participante comum não aprova", async () => {
    const s = await scenario();
    await (await callerFor(s.dono)).timeEntries.log(entry(s.p.id));
    const own = (
      await (
        await callerFor(s.dono)
      ).timeEntries.listMine({ page: 1, limit: 5 })
    ).data[0].entry;
    expect(
      await code(
        (await callerFor(s.dono)).timeEntries.review({
          id: own.id,
          status: "aprovado",
        })
      )
    ).toBe("FORBIDDEN");

    await (await callerFor(s.aluno)).timeEntries.log(entry(s.p.id));
    const mine = (
      await (
        await callerFor(s.aluno)
      ).timeEntries.listMine({ page: 1, limit: 5 })
    ).data[0].entry;
    for (const u of [s.aluno, s.colega, s.outro, s.estranho])
      expect(
        await code(
          (await callerFor(u)).timeEntries.review({
            id: mine.id,
            status: "aprovado",
          })
        )
      ).toBe("FORBIDDEN");
    expect(
      await code(
        (await callerFor(s.dono)).timeEntries.review({
          id: mine.id,
          status: "aprovado",
        })
      )
    ).toBeNull();
  });

  it("aprovadas são imutáveis; rejeitadas voltam a pendente ao editar; ninguém mexe nas dos outros", async () => {
    const s = await scenario();
    const ca = await callerFor(s.aluno);
    const cd = await callerFor(s.dono);
    await ca.timeEntries.log(entry(s.p.id));
    const id = (await ca.timeEntries.listMine({ page: 1, limit: 5 })).data[0]
      .entry.id;

    expect(
      await code(
        (await callerFor(s.colega)).timeEntries.update({
          id,
          workDate: todayYmd(),
          minutes: 10,
          description: "Alteração indevida",
        })
      )
    ).toBe("NOT_FOUND");
    expect(
      await code((await callerFor(s.colega)).timeEntries.delete({ id }))
    ).toBe("NOT_FOUND");

    await cd.timeEntries.review({
      id,
      status: "rejeitado",
      note: "Sem evidência",
    });
    await ca.timeEntries.update({
      id,
      workDate: todayYmd(),
      minutes: 90,
      description: "Descrição melhor",
    });
    let row = (await ca.timeEntries.listMine({ page: 1, limit: 5 })).data[0]
      .entry;
    expect(row.status).toBe("pendente");
    expect(row.reviewNote).toBeNull();

    await cd.timeEntries.review({ id, status: "aprovado" });
    expect(
      await code(
        ca.timeEntries.update({
          id,
          workDate: todayYmd(),
          minutes: 900,
          description: "Inflar horas depois",
        })
      )
    ).toBe("FORBIDDEN");
    expect(await code(ca.timeEntries.delete({ id }))).toBe("FORBIDDEN");
    row = (await ca.timeEntries.listMine({ page: 1, limit: 5 })).data[0].entry;
    expect(row.minutes).toBe(90);
  });

  it("avisa o responsável (uma notificação não lida por projeto) e nunca a si mesmo", async () => {
    const s = await scenario();
    const cd = await callerFor(s.dono);
    const avisos = async () =>
      (await cd.notifications.list({ limit: 20 })).items.filter(
        n => n.title === "Horas para aprovar"
      );
    await (await callerFor(s.aluno)).timeEntries.log(entry(s.p.id));
    await (
      await callerFor(s.aluno)
    ).timeEntries.log(entry(s.p.id, { minutes: 30 }));
    await (
      await callerFor(s.colega)
    ).timeEntries.log(entry(s.p.id, { minutes: 45 }));
    expect(await avisos()).toHaveLength(1);
    expect((await avisos())[0].link).toBe(`/projetos/${s.p.id}/horas`);

    // O responsável registrando as próprias horas não gera aviso para si.
    await cd.timeEntries.log(entry(s.p.id, { minutes: 20 }));
    expect(await avisos()).toHaveLength(1);

    // Lido o aviso, a próxima hora registrada volta a avisar.
    await cd.notifications.markAllAsRead();
    await (
      await callerFor(s.aluno)
    ).timeEntries.log(entry(s.p.id, { minutes: 10 }));
    expect(await avisos()).toHaveLength(2);
  });

  it("pendingSummary: responsável vê só os próprios projetos; admin vê todos; aluno nada", async () => {
    const s = await scenario();
    await (await callerFor(s.aluno)).timeEntries.log(entry(s.p.id));
    await (await callerFor(s.colega)).timeEntries.log(entry(s.p.id));
    const mine = await (await callerFor(s.dono)).timeEntries.pendingSummary();
    expect(mine).toEqual([
      { projectId: s.p.id, title: "Projeto Horas", count: 2 },
    ]);
    expect(
      await (await callerFor(s.outro)).timeEntries.pendingSummary()
    ).toEqual([]);
    expect(
      await (await callerFor(s.aluno)).timeEntries.pendingSummary()
    ).toEqual([]);
    const all = await (await callerFor(s.admin)).timeEntries.pendingSummary();
    expect(all.some(r => r.projectId === s.p.id)).toBe(true);
    await (
      await callerFor(s.dono)
    ).timeEntries.review({
      id: (
        await (
          await callerFor(s.aluno)
        ).timeEntries.listMine({ page: 1, limit: 5 })
      ).data[0].entry.id,
      status: "aprovado",
    });
    expect(
      (await (await callerFor(s.dono)).timeEntries.pendingSummary())[0].count
    ).toBe(1);
  });

  it("listagem do projeto e contagem de pendentes são restritas ao gestor", async () => {
    const s = await scenario();
    await (await callerFor(s.aluno)).timeEntries.log(entry(s.p.id));
    const cd = await callerFor(s.dono);
    expect(
      (await cd.timeEntries.pendingCount({ projectId: s.p.id })).count
    ).toBe(1);
    expect(
      (
        await cd.timeEntries.listForProject({
          projectId: s.p.id,
          page: 1,
          limit: 10,
        })
      ).total
    ).toBe(1);
    expect(
      await code(
        (await callerFor(s.colega)).timeEntries.listForProject({
          projectId: s.p.id,
          page: 1,
          limit: 10,
        })
      )
    ).toBe("FORBIDDEN");
  });
});

describe("comprovante de participação", () => {
  async function withHours() {
    const s = await scenario();
    const ca = await callerFor(s.aluno);
    const cd = await callerFor(s.dono);
    const day = todayYmd();
    await ca.timeEntries.log({
      projectId: s.p.id,
      workDate: day,
      minutes: 120,
      description: "Horas aprovadas",
      taskId: s.task.id,
    });
    await ca.timeEntries.log({
      projectId: s.p.id,
      workDate: day,
      minutes: 60,
      description: "Horas pendentes",
    });
    await ca.timeEntries.log({
      projectId: s.p.id,
      workDate: day,
      minutes: 30,
      description: "Horas rejeitadas",
    });
    const rows = (await ca.timeEntries.listMine({ page: 1, limit: 10 })).data;
    const by = (d: string) =>
      rows.find(r => r.entry.description === d)!.entry.id;
    await cd.timeEntries.review({
      id: by("Horas aprovadas"),
      status: "aprovado",
    });
    await cd.timeEntries.review({
      id: by("Horas rejeitadas"),
      status: "rejeitado",
    });
    return { s, ca, cd };
  }

  it("só conta horas aprovadas e tarefas concluídas atribuídas à pessoa", async () => {
    const { ca } = await withHours();
    const r = await ca.reports.preview({});
    expect(r.totals.minutes).toBe(120);
    expect(r.totals.entries).toBe(1);
    expect(r.totals.tasksCompleted).toBe(1);
    expect(r.projects[0].entries.map(e => e.description)).toEqual([
      "Horas aprovadas",
    ]);
  });

  it("não vaza dados sensíveis do aluno no instantâneo", async () => {
    const { ca, s } = await withHours();
    const issued = await ca.reports.issue({});
    const json = JSON.stringify(issued.payload);
    expect(json).not.toContain(s.aluno.email ?? "@@");
    expect(json).not.toMatch(/passwordHash|birthDate|email/i);
  });

  it("quem não participa de nenhum projeto aprovado recebe erro claro", async () => {
    const s = await scenario();
    expect(await code((await callerFor(s.estranho)).reports.preview({}))).toBe(
      "BAD_REQUEST"
    );
  });

  it("emite, verifica publicamente e detecta PDF adulterado", async () => {
    const { ca } = await withHours();
    const issued = await ca.reports.issue({});
    expect(issued.code).toMatch(
      /^NX-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/
    );

    const pub = await callerFor(null);
    const ok = await pub.reports.verify({
      code: issued.code.toLowerCase(),
      hash: issued.payloadHash.slice(0, 16),
    });
    expect(ok.intact).toBe(true);
    expect(ok.revoked).toBe(false);
    expect(ok.pdfMatches).toBe(true);
    expect(ok.payload!.totals.minutes).toBe(120);

    const bad = await pub.reports.verify({
      code: issued.code,
      hash: "deadbeefdeadbeef",
    });
    expect(bad.pdfMatches).toBe(false);

    expect(await code(pub.reports.verify({ code: "NX-AAAA-BBBB-CCCC" }))).toBe(
      "NOT_FOUND"
    );
  });

  it("o instantâneo não muda quando novas horas são aprovadas depois", async () => {
    const { ca, cd, s } = await withHours();
    const issued = await ca.reports.issue({});
    const pending = (
      await ca.timeEntries.listMine({ page: 1, limit: 10 })
    ).data.find(r => r.entry.description === "Horas pendentes")!;
    await cd.timeEntries.review({ id: pending.entry.id, status: "aprovado" });
    expect((await ca.reports.preview({})).totals.minutes).toBe(180);
    const again = await (
      await callerFor(null)
    ).reports.verify({ code: issued.code });
    expect(again.payload!.totals.minutes).toBe(120);
    expect(again.intact).toBe(true);
    void s;
  });

  it("adulterar o instantâneo é barrado pelo banco; se o arquivo for corrompido por fora, a verificação acusa", async () => {
    const { ca } = await withHours();
    const issued = await ca.reports.issue({});
    const tampered = JSON.stringify({
      ...issued.payload,
      totals: { ...issued.payload.totals, minutes: 99999 },
    });
    const update = () =>
      db
        .update(participationReports)
        .set({ payload: tampered })
        .where(eq(participationReports.code, issued.code));
    await expect(update()).rejects.toThrow();
    // Corrupção "por fora" (gatilho removido, ex.: edição direta do arquivo): o hash denuncia.
    await db.run(sql`drop trigger participation_reports_snapshot_immutable`);
    await update();
    const v = await (
      await callerFor(null)
    ).reports.verify({ code: issued.code });
    expect(v.intact).toBe(false);
  });

  it("revogação: só o dono revoga e a verificação passa a indicar", async () => {
    const { ca, s } = await withHours();
    const issued = await ca.reports.issue({});
    expect(
      await code(
        (await callerFor(s.colega)).reports.revoke({ code: issued.code })
      )
    ).toBe("NOT_FOUND");
    await ca.reports.revoke({ code: issued.code });
    const v = await (
      await callerFor(null)
    ).reports.verify({ code: issued.code });
    expect(v.revoked).toBe(true);
    const mine = await ca.reports.listMine();
    expect(mine.find(r => r.code === issued.code)?.revokedAt).not.toBeNull();
    expect((await (await callerFor(s.colega)).reports.listMine()).length).toBe(
      0
    );
  });

  it("filtro de período e intervalo invertido", async () => {
    const { ca } = await withHours();
    const future = addDaysYmd(todayYmd(), 3);
    const r = await ca.reports.preview({ from: future });
    expect(r.totals.minutes).toBe(0);
    expect(
      await code(ca.reports.preview({ from: "2026-05-02", to: "2026-05-01" }))
    ).toBe("BAD_REQUEST");
  });
});
