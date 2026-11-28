/** Acesso a dados — Competências (globais e do perfil). */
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

export async function getAllSkills() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(skills).orderBy(skills.name);
}

export async function createSkill(data: InsertSkill) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(skills).values(data);
  return result;
}

/** Remove a competência; vínculos em user_skills/project_skills saem por ON DELETE CASCADE (uma única instrução atômica). */
export async function deleteSkill(skillId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(skills).where(eq(skills.id, skillId));
}

export async function getUserSkills(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ userSkill: userSkills, skill: skills })
    .from(userSkills)
    .innerJoin(skills, eq(userSkills.skillId, skills.id))
    .where(eq(userSkills.userId, userId));
}

export async function addUserSkill(data: InsertUserSkill) {
  const db = await getDb();
  if (!db) return;
  const existing = await db
    .select()
    .from(userSkills)
    .where(
      and(
        eq(userSkills.userId, data.userId),
        eq(userSkills.skillId, data.skillId)
      )
    )
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(userSkills)
      .set({ level: data.level })
      .where(eq(userSkills.id, existing[0].id));
  } else {
    await db.insert(userSkills).values(data);
  }
}

export async function removeUserSkill(userId: number, skillId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(userSkills)
    .where(and(eq(userSkills.userId, userId), eq(userSkills.skillId, skillId)));
}
