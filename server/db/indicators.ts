/**
 * Acesso a dados — Indicadores institucionais.
 * Tudo é agregado no banco (GROUP BY) e limitado aos projetos do escopo.
 */
import { and, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  projectBudgets,
  projectExpenses,
  projectMembers,
  projectSkills,
  projectTasks,
  projects,
  skills,
  studentProjects,
  timeEntries,
  userSkills,
  users,
} from "../../drizzle/schema";
import { getDb } from "./client";

const num = (v: unknown) => Number(v ?? 0);

/** Projetos aprovados do escopo: todos (admin) ou os que a pessoa coordena. */
export async function scopeProjects(ownerId: number | null) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: projects.id,
      title: projects.title,
      thematicArea: projects.thematicArea,
      status: projects.status,
      updatedAt: projects.updatedAt,
      createdAt: projects.createdAt,
      ownerName: users.name,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(
      and(
        eq(projects.approvalStatus, "aprovado"),
        ownerId === null ? undefined : eq(projects.ownerId, ownerId)
      )
    )
    .orderBy(projects.title)
    .limit(1000);
}

/** Agregados por projeto: horas, tarefas, orçamento, gastos, membros, atividade. */
export async function perProjectAggregates(ids: number[], today: string) {
  const db = await getDb();
  if (!db || ids.length === 0) return new Map<number, ProjectAgg>();
  const weekAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86_400_000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);
  const [hours, tasks, money, budgets, members, noProof] = await Promise.all([
    db
      .select({
        projectId: timeEntries.projectId,
        approved: sql<number>`sum(case when ${timeEntries.status} = 'aprovado' then ${timeEntries.minutes} else 0 end)`,
        pendingCount: sql<number>`sum(case when ${timeEntries.status} = 'pendente' then 1 else 0 end)`,
        pendingOld: sql<number>`sum(case when ${timeEntries.status} = 'pendente' and replace(${timeEntries.createdAt}, 'T', ' ') < ${weekAgo} then 1 else 0 end)`,
        lastEntry: sql<string>`max(${timeEntries.createdAt})`,
      })
      .from(timeEntries)
      .where(inArray(timeEntries.projectId, ids))
      .groupBy(timeEntries.projectId),
    db
      .select({
        projectId: projectTasks.projectId,
        total: sql<number>`count(*)`,
        done: sql<number>`sum(case when ${projectTasks.status} = 'concluido' then 1 else 0 end)`,
        overdue: sql<number>`sum(case when ${projectTasks.status} <> 'concluido' and ${projectTasks.dueDate} is not null and substr(${projectTasks.dueDate}, 1, 10) < ${today} then 1 else 0 end)`,
        lastTask: sql<string>`max(${projectTasks.updatedAt})`,
      })
      .from(projectTasks)
      .where(inArray(projectTasks.projectId, ids))
      .groupBy(projectTasks.projectId),
    db
      .select({
        projectId: projectExpenses.projectId,
        spent: sql<number>`sum(${projectExpenses.amountCents})`,
        lastExpense: sql<string>`max(${projectExpenses.createdAt})`,
      })
      .from(projectExpenses)
      .where(inArray(projectExpenses.projectId, ids))
      .groupBy(projectExpenses.projectId),
    db
      .select({
        projectId: projectBudgets.projectId,
        budget: projectBudgets.budgetCents,
      })
      .from(projectBudgets)
      .where(inArray(projectBudgets.projectId, ids)),
    db
      .select({
        projectId: projectMembers.projectId,
        n: sql<number>`count(*)`,
      })
      .from(projectMembers)
      .where(inArray(projectMembers.projectId, ids))
      .groupBy(projectMembers.projectId),
    db
      .select({
        projectId: projectExpenses.projectId,
        n: sql<number>`count(*)`,
      })
      .from(projectExpenses)
      .where(
        and(
          inArray(projectExpenses.projectId, ids),
          isNull(projectExpenses.documentNumber),
          isNull(projectExpenses.receiptUrl)
        )
      )
      .groupBy(projectExpenses.projectId),
  ]);
  const out = new Map<number, ProjectAgg>();
  for (const pid of ids)
    out.set(pid, {
      approvedMinutes: 0,
      pendingCount: 0,
      pendingOld: 0,
      tasksTotal: 0,
      tasksDone: 0,
      tasksOverdue: 0,
      budgetCents: null,
      spentCents: 0,
      members: 0,
      expensesWithoutProof: 0,
      lastActivity: null,
    });
  const touch = (a: ProjectAgg, v: string | null | undefined) => {
    if (!v) return;
    const d = v.replace(" ", "T").slice(0, 10);
    if (!a.lastActivity || d > a.lastActivity) a.lastActivity = d;
  };
  for (const r of hours) {
    const a = out.get(r.projectId)!;
    a.approvedMinutes = num(r.approved);
    a.pendingCount = num(r.pendingCount);
    a.pendingOld = num(r.pendingOld);
    touch(a, r.lastEntry);
  }
  for (const r of tasks) {
    const a = out.get(r.projectId)!;
    a.tasksTotal = num(r.total);
    a.tasksDone = num(r.done);
    a.tasksOverdue = num(r.overdue);
    touch(a, r.lastTask);
  }
  for (const r of money) {
    const a = out.get(r.projectId)!;
    a.spentCents = num(r.spent);
    touch(a, r.lastExpense);
  }
  for (const r of budgets) out.get(r.projectId)!.budgetCents = r.budget;
  for (const r of members) out.get(r.projectId)!.members = num(r.n);
  for (const r of noProof)
    out.get(r.projectId)!.expensesWithoutProof = num(r.n);
  return out;
}

export type ProjectAgg = {
  approvedMinutes: number;
  pendingCount: number;
  pendingOld: number;
  tasksTotal: number;
  tasksDone: number;
  tasksOverdue: number;
  budgetCents: number | null;
  spentCents: number;
  members: number;
  expensesWithoutProof: number;
  /** AAAA-MM-DD do último registro de hora, tarefa ou gasto. */
  lastActivity: string | null;
};

/** Minutos por mês (AAAA-MM) e situação, a partir de `fromMonth`. */
export async function minutesByMonth(ids: number[], fromYmd: string) {
  const db = await getDb();
  if (!db || ids.length === 0) return [];
  const rows = await db
    .select({
      month: sql<string>`substr(${timeEntries.workDate}, 1, 7)`,
      status: timeEntries.status,
      minutes: sql<number>`sum(${timeEntries.minutes})`,
    })
    .from(timeEntries)
    .where(
      and(
        inArray(timeEntries.projectId, ids),
        gte(timeEntries.workDate, fromYmd),
        ne(timeEntries.status, "rejeitado")
      )
    )
    .groupBy(sql`substr(${timeEntries.workDate}, 1, 7)`, timeEntries.status);
  return rows.map(r => ({ ...r, minutes: num(r.minutes) }));
}

/** Alunos distintos com horas (não rejeitadas) desde `fromYmd`. */
export async function activeStudentsSince(ids: number[], fromYmd: string) {
  const db = await getDb();
  if (!db || ids.length === 0) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(distinct ${timeEntries.userId})` })
    .from(timeEntries)
    .where(
      and(
        inArray(timeEntries.projectId, ids),
        gte(timeEntries.workDate, fromYmd),
        ne(timeEntries.status, "rejeitado")
      )
    );
  return num(row?.n);
}

/**
 * Tempo de análise de propostas, em dias: projetos de professores (admin
 * analisa) e propostas de alunos (professor analisa). `reviewerId` null = todas.
 */
export async function proposalReviewDays(
  ownerId: number | null,
  reviewerId: number | null
) {
  const db = await getDb();
  if (!db) return { avgDays: null as number | null, count: 0 };
  const diff = (a: unknown, b: unknown) =>
    sql<number>`julianday(replace(${b}, 'T', ' ')) - julianday(replace(${a}, 'T', ' '))`;
  const [p, s] = await Promise.all([
    db
      .select({
        total: sql<number>`sum(${diff(projects.submittedAt, projects.reviewedAt)})`,
        n: sql<number>`count(*)`,
      })
      .from(projects)
      .where(
        and(
          sql`${projects.submittedAt} is not null and ${projects.reviewedAt} is not null`,
          ownerId === null ? undefined : eq(projects.ownerId, ownerId)
        )
      ),
    db
      .select({
        total: sql<number>`sum(${diff(studentProjects.submittedAt, studentProjects.reviewedAt)})`,
        n: sql<number>`count(*)`,
      })
      .from(studentProjects)
      .where(
        and(
          sql`${studentProjects.submittedAt} is not null and ${studentProjects.reviewedAt} is not null`,
          reviewerId === null
            ? undefined
            : eq(studentProjects.reviewedBy, reviewerId)
        )
      ),
  ]);
  const n = num(p[0]?.n) + num(s[0]?.n);
  const total = num(p[0]?.total) + num(s[0]?.total);
  return {
    avgDays: n ? Math.max(0, Math.round((total / n) * 10) / 10) : null,
    count: n,
  };
}

/**
 * Lacuna de competências: quantos projetos ativos do escopo pedem cada
 * competência × quantos alunos da instituição a declaram.
 */
export async function skillDemandSupply(activeIds: number[]) {
  const db = await getDb();
  if (!db || activeIds.length === 0) return [];
  const demand = await db
    .select({
      skillId: projectSkills.skillId,
      name: skills.name,
      projects: sql<number>`count(distinct ${projectSkills.projectId})`,
    })
    .from(projectSkills)
    .innerJoin(skills, eq(projectSkills.skillId, skills.id))
    .where(inArray(projectSkills.projectId, activeIds))
    .groupBy(projectSkills.skillId, skills.name);
  if (demand.length === 0) return [];
  const supply = await db
    .select({
      skillId: userSkills.skillId,
      students: sql<number>`count(*)`,
      advanced: sql<number>`sum(case when ${userSkills.level} = 'avancado' then 1 else 0 end)`,
    })
    .from(userSkills)
    .innerJoin(users, eq(userSkills.userId, users.id))
    .where(
      and(
        eq(users.role, "aluno"),
        inArray(
          userSkills.skillId,
          demand.map(d => d.skillId)
        )
      )
    )
    .groupBy(userSkills.skillId);
  const sup = new Map(supply.map(s => [s.skillId, s]));
  return demand.map(d => ({
    skill: d.name,
    projects: num(d.projects),
    students: num(sup.get(d.skillId)?.students),
    advanced: num(sup.get(d.skillId)?.advanced),
  }));
}
