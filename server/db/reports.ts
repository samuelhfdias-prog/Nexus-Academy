/** Acesso a dados — Relatórios de participação. */
import { and, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import {
  participationReports,
  projectMembers,
  projectTasks,
  projects,
  timeEntries,
  users,
} from "../../drizzle/schema";
import { alias } from "drizzle-orm/sqlite-core";
import { getDb } from "./client";

/** Projetos aprovados em que a pessoa é membro ou responsável. */
export async function getParticipations(userId: number, projectId?: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      project: projects,
      advisor: users.name,
      memberRole: projectMembers.memberRole,
      joinedAt: projectMembers.joinedAt,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .leftJoin(
      projectMembers,
      and(
        eq(projectMembers.projectId, projects.id),
        eq(projectMembers.userId, userId)
      )
    )
    .where(
      and(
        eq(projects.approvalStatus, "aprovado"),
        or(eq(projects.ownerId, userId), eq(projectMembers.userId, userId)),
        projectId ? eq(projects.id, projectId) : undefined
      )
    )
    .orderBy(projects.startDate);
  return rows;
}

export async function getAssignedTasks(userId: number, projectIds: number[]) {
  const db = await getDb();
  if (!db || projectIds.length === 0) return [];
  return db
    .select({
      projectId: projectTasks.projectId,
      title: projectTasks.title,
      status: projectTasks.status,
    })
    .from(projectTasks)
    .where(
      and(
        eq(projectTasks.assignedTo, userId),
        inArray(projectTasks.projectId, projectIds)
      )
    )
    .orderBy(projectTasks.id);
}

const reviewer = alias(users, "reviewer");

/** Apenas horas APROVADAS entram no relatório. */
export async function getApprovedEntries(
  userId: number,
  projectIds: number[],
  from?: string,
  to?: string
) {
  const db = await getDb();
  if (!db || projectIds.length === 0) return [];
  return db
    .select({
      projectId: timeEntries.projectId,
      workDate: timeEntries.workDate,
      minutes: timeEntries.minutes,
      description: timeEntries.description,
      startTime: timeEntries.startTime,
      evidenceUrl: timeEntries.evidenceUrl,
      reviewedAt: timeEntries.reviewedAt,
      reviewerName: reviewer.name,
      taskTitle: projectTasks.title,
    })
    .from(timeEntries)
    .leftJoin(projectTasks, eq(timeEntries.taskId, projectTasks.id))
    .leftJoin(reviewer, eq(timeEntries.reviewedBy, reviewer.id))
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.status, "aprovado"),
        inArray(timeEntries.projectId, projectIds),
        from ? gte(timeEntries.workDate, from) : undefined,
        to ? lte(timeEntries.workDate, to) : undefined
      )
    )
    .orderBy(
      timeEntries.workDate,
      // Com horário primeiro, em ordem; sem horário no fim do dia.
      sql`${timeEntries.startTime} is null`,
      timeEntries.startTime,
      timeEntries.id
    );
}

export async function insertReport(data: {
  code: string;
  userId: number;
  payload: string;
  payloadHash: string;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(participationReports).values(data);
}

export async function getReportByCode(code: string) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select()
    .from(participationReports)
    .where(eq(participationReports.code, code));
  return row ?? null;
}

export async function listReportsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      code: participationReports.code,
      issuedAt: participationReports.issuedAt,
      revokedAt: participationReports.revokedAt,
      payloadHash: participationReports.payloadHash,
    })
    .from(participationReports)
    .where(eq(participationReports.userId, userId))
    .orderBy(desc(participationReports.id))
    .limit(50);
}

export async function revokeReport(code: string, userId: number) {
  const db = await getDb();
  if (!db) return false;
  const res = await db
    .update(participationReports)
    .set({ revokedAt: new Date().toISOString() })
    .where(
      and(
        eq(participationReports.code, code),
        eq(participationReports.userId, userId)
      )
    )
    .returning({ id: participationReports.id });
  return res.length > 0;
}
