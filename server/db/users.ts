/** Acesso a dados — Usuários. */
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
import { ENV } from "../_core/env";

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const fields = [
    "name",
    "email",
    "loginMethod",
    "bio",
    "avatarUrl",
    "institution",
    "course",
    "semester",
  ] as const;
  for (const field of fields) {
    const value = user[field as keyof InsertUser];
    if (value !== undefined) {
      (values as Record<string, unknown>)[field] = value ?? null;
      updateSet[field] = value ?? null;
    }
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }

  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date().toISOString();
  if (Object.keys(updateSet).length === 0)
    updateSet.lastSignedIn = new Date().toISOString();

  await db
    .insert(users)
    .values(values)
    .onConflictDoUpdate({ target: users.openId, set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function updateUser(id: number, data: Partial<InsertUser>) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set(data).where(eq(users.id, id));
}

export async function getAllUsers(page = 1, limit = 20) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };
  const offset = (page - 1) * limit;
  const data = await db
    .select()
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset(offset);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  return { data, total: Number(count) };
}

export async function updateUserRole(
  id: number,
  role: "aluno" | "professor" | "admin"
) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ role }).where(eq(users.id, id));
}

/** Invalida todas as sessões ativas do usuário. */
export async function bumpSessionVersion(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
}

export async function countAdmins() {
  const db = await getDb();
  if (!db) return 0;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.role, "admin"));
  return Number(count);
}
