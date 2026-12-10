/** Acesso a dados — Horas de dedicação. */
import { and, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import {
  type InsertTimeEntry,
  projectMembers,
  projectTasks,
  projects,
  timeEntries,
  users,
} from "../../drizzle/schema";
import { getDb, type DbOrTx } from "./client";

export async function getTimeEntryById(entryId: number, tx?: DbOrTx) {
  const db = tx ?? (await getDb());
  if (!db) return null;
  const [row] = await db
    .select()
    .from(timeEntries)
    .where(eq(timeEntries.id, entryId));
  return row ?? null;
}

/** Data (AAAA-MM-DD) em que a pessoa entrou no projeto, ou null se não é membro. */
export async function getMemberSince(
  projectId: number,
  userId: number,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return null;
  const [row] = await db
    .select({ joinedAt: projectMembers.joinedAt })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    );
  return row ? row.joinedAt.slice(0, 10) : null;
}

export async function taskBelongsToProject(
  taskId: number,
  projectId: number,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return false;
  const [row] = await db
    .select({ id: projectTasks.id })
    .from(projectTasks)
    .where(
      and(eq(projectTasks.id, taskId), eq(projectTasks.projectId, projectId))
    );
  return !!row;
}

/** Minutos já registrados (não rejeitados) pela pessoa no dia, em todos os projetos. */
export async function minutesLoggedOnDay(
  userId: number,
  workDate: string,
  excludeEntryId: number | null,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return 0;
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${timeEntries.minutes}), 0)` })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.workDate, workDate),
        ne(timeEntries.status, "rejeitado"),
        excludeEntryId === null ? undefined : ne(timeEntries.id, excludeEntryId)
      )
    );
  return Number(row?.total ?? 0);
}

/**
 * Outro registro (não rejeitado) da mesma pessoa, no mesmo dia, cujo horário
 * se sobrepõe a [início, início + minutos). Registros sem horário não contam.
 */
export async function findOverlappingEntry(
  userId: number,
  workDate: string,
  startTime: string,
  minutes: number,
  excludeEntryId: number | null,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return null;
  const start = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3));
  const startOf = sql`(cast(substr(${timeEntries.startTime}, 1, 2) as integer) * 60 + cast(substr(${timeEntries.startTime}, 4, 2) as integer))`;
  const [row] = await db
    .select({
      id: timeEntries.id,
      startTime: timeEntries.startTime,
      minutes: timeEntries.minutes,
    })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.workDate, workDate),
        ne(timeEntries.status, "rejeitado"),
        isNotNull(timeEntries.startTime),
        sql`${startOf} < ${start + minutes}`,
        sql`${start} < ${startOf} + ${timeEntries.minutes}`,
        excludeEntryId === null ? undefined : ne(timeEntries.id, excludeEntryId)
      )
    )
    .limit(1);
  return row ? { ...row, startTime: row.startTime as string } : null;
}

export async function insertTimeEntry(data: InsertTimeEntry, tx?: DbOrTx) {
  const db = tx ?? (await getDb());
  if (!db) return;
  await db.insert(timeEntries).values(data);
}

export async function updateTimeEntry(
  entryId: number,
  data: Partial<InsertTimeEntry>,
  tx?: DbOrTx
) {
  const db = tx ?? (await getDb());
  if (!db) return;
  await db
    .update(timeEntries)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(timeEntries.id, entryId));
}

export async function deleteTimeEntry(entryId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(timeEntries).where(eq(timeEntries.id, entryId));
}

type ListOpts = {
  page: number;
  limit: number;
  status?: "pendente" | "aprovado" | "rejeitado";
};

/** Horas da própria pessoa, com projeto e tarefa. */
export async function listMyTimeEntries(
  userId: number,
  opts: ListOpts & { projectId?: number }
) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const where = and(
    eq(timeEntries.userId, userId),
    opts.projectId ? eq(timeEntries.projectId, opts.projectId) : undefined,
    opts.status ? eq(timeEntries.status, opts.status) : undefined
  );
  const [data, [{ total }]] = await Promise.all([
    db
      .select({
        entry: timeEntries,
        projectTitle: projects.title,
        taskTitle: projectTasks.title,
      })
      .from(timeEntries)
      .innerJoin(projects, eq(timeEntries.projectId, projects.id))
      .leftJoin(projectTasks, eq(timeEntries.taskId, projectTasks.id))
      .where(where)
      .orderBy(desc(timeEntries.workDate), desc(timeEntries.id))
      .limit(opts.limit)
      .offset((opts.page - 1) * opts.limit),
    db
      .select({ total: sql<number>`count(*)` })
      .from(timeEntries)
      .where(where),
  ]);
  return { data, total: Number(total) };
}

/** Horas de todos os participantes de um projeto (visão do responsável). */
export async function listProjectTimeEntries(
  projectId: number,
  opts: ListOpts
) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const where = and(
    eq(timeEntries.projectId, projectId),
    opts.status ? eq(timeEntries.status, opts.status) : undefined
  );
  const [data, [{ total }]] = await Promise.all([
    db
      .select({
        entry: timeEntries,
        userName: users.name,
        taskTitle: projectTasks.title,
      })
      .from(timeEntries)
      .innerJoin(users, eq(timeEntries.userId, users.id))
      .leftJoin(projectTasks, eq(timeEntries.taskId, projectTasks.id))
      .where(where)
      .orderBy(desc(timeEntries.workDate), desc(timeEntries.id))
      .limit(opts.limit)
      .offset((opts.page - 1) * opts.limit),
    db
      .select({ total: sql<number>`count(*)` })
      .from(timeEntries)
      .where(where),
  ]);
  return { data, total: Number(total) };
}

export async function countPendingTimeEntries(projectId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.projectId, projectId),
        eq(timeEntries.status, "pendente")
      )
    );
  return Number(row?.n ?? 0);
}

/** Projetos que a pessoa gerencia (admin: todos) com horas aguardando aprovação. */
export async function pendingHoursByManager(userId: number, isAdmin: boolean) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      projectId: projects.id,
      title: projects.title,
      count: sql<number>`count(*)`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(
      and(
        eq(timeEntries.status, "pendente"),
        isAdmin ? undefined : eq(projects.ownerId, userId)
      )
    )
    .groupBy(projects.id, projects.title)
    .orderBy(desc(sql`count(*)`))
    .limit(10);
  return rows.map(r => ({ ...r, count: Number(r.count) }));
}

/** Minutos por projeto e status, para o resumo da pessoa. */
export async function myTimeTotals(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      projectId: timeEntries.projectId,
      projectTitle: projects.title,
      status: timeEntries.status,
      minutes: sql<number>`sum(${timeEntries.minutes})`,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(eq(timeEntries.userId, userId))
    .groupBy(timeEntries.projectId, projects.title, timeEntries.status);
  return rows.map(r => ({ ...r, minutes: Number(r.minutes) }));
}

/** Horas aprovadas por participante de um projeto (relatório financeiro). */
export async function projectApprovedHoursByUser(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      name: users.name,
      minutes: sql<number>`sum(${timeEntries.minutes})`,
      entries: sql<number>`count(*)`,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .where(
      and(
        eq(timeEntries.projectId, projectId),
        eq(timeEntries.status, "aprovado")
      )
    )
    .groupBy(users.id, users.name)
    .orderBy(desc(sql`sum(${timeEntries.minutes})`));
  return rows.map(r => ({
    name: r.name ?? "Participante",
    minutes: Number(r.minutes),
    entries: Number(r.entries),
  }));
}
