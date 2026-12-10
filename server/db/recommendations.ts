/** Acesso a dados — Recomendação entre alunos e projetos. */
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  participationRequests,
  projectMembers,
  projectSkills,
  projects,
  skills,
  userSkills,
  users,
} from "../../drizzle/schema";
import { getDb } from "./client";
import type { Level } from "../services/matching";

/** Competências (com nível) de várias pessoas, agrupadas por pessoa. */
export async function skillsOfUsers(userIds: number[]) {
  const db = await getDb();
  const out = new Map<
    number,
    { skillId: number; name: string; level: Level }[]
  >();
  if (!db || userIds.length === 0) return out;
  const rows = await db
    .select({
      userId: userSkills.userId,
      skillId: userSkills.skillId,
      name: skills.name,
      level: userSkills.level,
    })
    .from(userSkills)
    .innerJoin(skills, eq(userSkills.skillId, skills.id))
    .where(inArray(userSkills.userId, userIds));
  for (const r of rows) {
    const list = out.get(r.userId) ?? [];
    list.push({ skillId: r.skillId, name: r.name, level: r.level });
    out.set(r.userId, list);
  }
  return out;
}

/** Competências pedidas por vários projetos, agrupadas por projeto. */
export async function skillsOfProjects(projectIds: number[]) {
  const db = await getDb();
  const out = new Map<
    number,
    { skillId: number; name: string; required: boolean }[]
  >();
  if (!db || projectIds.length === 0) return out;
  const rows = await db
    .select({
      projectId: projectSkills.projectId,
      skillId: projectSkills.skillId,
      name: skills.name,
      required: projectSkills.required,
    })
    .from(projectSkills)
    .innerJoin(skills, eq(projectSkills.skillId, skills.id))
    .where(inArray(projectSkills.projectId, projectIds));
  for (const r of rows) {
    const list = out.get(r.projectId) ?? [];
    list.push({ skillId: r.skillId, name: r.name, required: r.required });
    out.set(r.projectId, list);
  }
  return out;
}

/** Projetos que aceitam gente nova: aprovados, públicos e ativos. */
export async function openProjects() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: projects.id,
      title: projects.title,
      description: projects.description,
      thematicArea: projects.thematicArea,
      tags: projects.tags,
      maxMembers: projects.maxMembers,
      ownerId: projects.ownerId,
      ownerName: users.name,
      members: sql<number>`(select count(*) from ${projectMembers} where ${projectMembers.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(
      and(
        eq(projects.approvalStatus, "aprovado"),
        eq(projects.isPublic, true),
        eq(projects.status, "ativo")
      )
    )
    .limit(500);
}

/** Ligações de uma pessoa com projetos: participa, é dona, pediu para entrar. */
export async function userProjectLinks(userId: number) {
  const db = await getDb();
  if (!db) return { linked: new Set<number>(), areas: [] as string[] };
  const [memberOf, owned, pending] = await Promise.all([
    db
      .select({ id: projects.id, area: projects.thematicArea })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .where(eq(projectMembers.userId, userId)),
    db
      .select({ id: projects.id, area: projects.thematicArea })
      .from(projects)
      .where(eq(projects.ownerId, userId)),
    db
      .select({ id: participationRequests.projectId })
      .from(participationRequests)
      .where(
        and(
          eq(participationRequests.userId, userId),
          eq(participationRequests.status, "pendente")
        )
      ),
  ]);
  return {
    linked: new Set([...memberOf, ...owned, ...pending].map(r => r.id)),
    areas: Array.from(new Set([...memberOf, ...owned].map(r => r.area))),
  };
}

/**
 * Alunos que ainda não estão no projeto, com dados públicos do perfil (sem
 * e-mail nem data de nascimento), áreas em que já atuam, quantos projetos
 * ativos já ocupam a pessoa e se ela já pediu para entrar neste projeto.
 */
export async function candidateStudents(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  const students = await db
    .select({
      id: users.id,
      name: users.name,
      bio: users.bio,
      course: users.course,
      semester: users.semester,
      institution: users.institution,
    })
    .from(users)
    .where(
      and(
        eq(users.role, "aluno"),
        sql`${users.id} not in (select ${projectMembers.userId} from ${projectMembers} where ${projectMembers.projectId} = ${projectId})`
      )
    )
    .limit(2000);
  if (students.length === 0) return [];
  const ids = students.map(s => s.id);
  const [history, pending] = await Promise.all([
    db
      .select({
        userId: projectMembers.userId,
        area: projects.thematicArea,
        status: projects.status,
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .where(inArray(projectMembers.userId, ids)),
    db
      .select({ userId: participationRequests.userId })
      .from(participationRequests)
      .where(
        and(
          eq(participationRequests.projectId, projectId),
          eq(participationRequests.status, "pendente")
        )
      ),
  ]);
  const pendingSet = new Set(pending.map(p => p.userId));
  return students.map(s => {
    const mine = history.filter(h => h.userId === s.id);
    return {
      ...s,
      areas: Array.from(new Set(mine.map(h => h.area))),
      activeProjects: mine.filter(h => h.status === "ativo").length,
      requested: pendingSet.has(s.id),
    };
  });
}
