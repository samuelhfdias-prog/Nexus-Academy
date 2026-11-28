/** Acesso a dados — Propostas de projeto de alunos. */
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

export async function createStudentProject(data: InsertStudentProject) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(studentProjects).values(data);
  return result;
}

export async function getStudentProjectById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select({
      project: studentProjects,
      student: {
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(eq(studentProjects.id, id))
    .limit(1);
  return result[0] ?? null;
}

export async function getStudentProjectsByStudent(studentId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ project: studentProjects })
    .from(studentProjects)
    .where(eq(studentProjects.studentId, studentId))
    .orderBy(desc(studentProjects.createdAt));
}

export async function getStudentProjectsByStatus(
  status: "rascunho" | "pendente_aprovacao" | "aprovado" | "rejeitado"
) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      project: studentProjects,
      student: { id: users.id, name: users.name, email: users.email },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(eq(studentProjects.status, status))
    .orderBy(desc(studentProjects.createdAt));
}

export async function getPendingStudentProjects() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      project: studentProjects,
      student: { id: users.id, name: users.name, email: users.email },
    })
    .from(studentProjects)
    .leftJoin(users, eq(studentProjects.studentId, users.id))
    .where(eq(studentProjects.status, "pendente_aprovacao"))
    .orderBy(desc(studentProjects.createdAt));
}

export async function updateStudentProject(
  id: number,
  data: Partial<InsertStudentProject>
) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(studentProjects)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(studentProjects.id, id));
}

export async function deleteStudentProject(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(studentProjects).where(eq(studentProjects.id, id));
}
