/** Acesso a dados — Solicitações de participação. */
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import {
  type InsertNotification,
  type InsertParticipationRequest,
  type InsertProject,
  type InsertProjectMember,
  type InsertProjectSkill,
  type InsertProjectTask,
  type InsertProjectTimeline,
  type InsertSkill,
  type InsertStudentProject,
  type InsertUser,
  type InsertUserSkill,
  notifications,
  participationRequests,
  projectMembers,
  projectSkills,
  projectTasks,
  projectTimeline,
  projects,
  skills,
  studentProjects,
  userSkills,
  users,
} from "../../drizzle/schema";
import { getDb } from "./client";

export async function createParticipationRequest(
  data: InsertParticipationRequest
) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(participationRequests).values(data);
  return result;
}

export async function getParticipationRequests(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      request: participationRequests,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
    })
    .from(participationRequests)
    .innerJoin(users, eq(participationRequests.userId, users.id))
    .where(eq(participationRequests.projectId, projectId))
    .orderBy(desc(participationRequests.createdAt));
}

export async function getUserParticipationRequests(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      request: participationRequests,
      project: {
        id: projects.id,
        title: projects.title,
        status: projects.status,
      },
    })
    .from(participationRequests)
    .innerJoin(projects, eq(participationRequests.projectId, projects.id))
    .where(eq(participationRequests.userId, userId))
    .orderBy(desc(participationRequests.createdAt));
}

export async function getAllPendingRequests() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      request: participationRequests,
      user: { id: users.id, name: users.name, email: users.email },
      project: { id: projects.id, title: projects.title },
    })
    .from(participationRequests)
    .innerJoin(users, eq(participationRequests.userId, users.id))
    .innerJoin(projects, eq(participationRequests.projectId, projects.id))
    .where(eq(participationRequests.status, "pendente"))
    .orderBy(desc(participationRequests.createdAt));
}

export async function updateParticipationRequest(
  id: number,
  status: "aprovado" | "rejeitado",
  reviewedBy: number
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(participationRequests)
    .set({ status, reviewedBy, reviewedAt: new Date().toISOString() })
    .where(eq(participationRequests.id, id));
}

export async function hasExistingRequest(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select({ id: participationRequests.id })
    .from(participationRequests)
    .where(
      and(
        eq(participationRequests.projectId, projectId),
        eq(participationRequests.userId, userId),
        eq(participationRequests.status, "pendente")
      )
    )
    .limit(1);
  return result.length > 0;
}

export async function deleteParticipationRequest(id: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(participationRequests)
    .where(eq(participationRequests.id, id));
}

export async function getParticipationRequestById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select()
    .from(participationRequests)
    .where(eq(participationRequests.id, id))
    .limit(1);
  return row ?? null;
}

export class CapacityError extends Error {}

export class StateConflictError extends Error {}

/**
 * Aprova uma solicitação e adiciona o membro na MESMA transação, revalidando
 * status e capacidade dentro dela (evita duplicidade e corrida entre aprovações).
 */
export async function approveParticipationRequest(
  requestId: number,
  reviewerId: number,
  maxMembers: number | null
) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  return db.transaction(async tx => {
    const [req] = await tx
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.id, requestId))
      .limit(1);
    if (!req || req.status !== "pendente")
      throw new StateConflictError("Solicitação já foi revisada.");

    const [already] = await tx
      .select({ id: projectMembers.id })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, req.projectId),
          eq(projectMembers.userId, req.userId)
        )
      )
      .limit(1);

    if (!already) {
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(projectMembers)
        .where(eq(projectMembers.projectId, req.projectId));
      if (maxMembers != null && Number(count) >= maxMembers) {
        throw new CapacityError(
          "O projeto já atingiu o número máximo de membros."
        );
      }
      await tx
        .insert(projectMembers)
        .values({ projectId: req.projectId, userId: req.userId });
    }

    await tx
      .update(participationRequests)
      .set({
        status: "aprovado",
        reviewedBy: reviewerId,
        reviewedAt: new Date().toISOString(),
      })
      .where(eq(participationRequests.id, requestId));
    return req;
  });
}
