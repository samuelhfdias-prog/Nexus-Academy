/** Acesso a dados — Tarefas de projeto. */
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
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

const assignee = alias(users, "assignee");
const creator = alias(users, "creator");

/**
 * Tarefas do projeto com responsável e criador. Usa dois aliases de `users`:
 * antes, uma única junção fazia o "criador" ser sempre o responsável.
 */
export async function getProjectTasks(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      task: projectTasks,
      assignee: {
        id: assignee.id,
        name: assignee.name,
        avatarUrl: assignee.avatarUrl,
      },
      creator: { id: creator.id, name: creator.name },
    })
    .from(projectTasks)
    .leftJoin(assignee, eq(projectTasks.assignedTo, assignee.id))
    .leftJoin(creator, eq(projectTasks.createdBy, creator.id))
    .where(eq(projectTasks.projectId, projectId))
    .orderBy(desc(projectTasks.createdAt), desc(projectTasks.id));
}

export async function createProjectTask(data: InsertProjectTask) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(projectTasks).values(data);
  return result;
}

export async function updateProjectTask(
  id: number,
  data: Partial<InsertProjectTask>
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(projectTasks)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projectTasks.id, id));
}

export async function deleteProjectTask(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(projectTasks).where(eq(projectTasks.id, id));
}

export async function getTaskById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select()
    .from(projectTasks)
    .where(eq(projectTasks.id, id))
    .limit(1);
  return row ?? null;
}
