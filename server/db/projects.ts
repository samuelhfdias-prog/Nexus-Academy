/** Acesso a dados — Projetos, membros, competências exigidas, timeline e indicadores. */
import { and, desc, eq, or, sql } from "drizzle-orm";
import {
  type InsertProject,
  type InsertProjectMember,
  type InsertProjectSkill,
  type InsertProjectTimeline,
  projectMembers,
  projectSkills,
  projectTimeline,
  projects,
  skills,
  users,
} from "../../drizzle/schema";
import { getDb } from "./client";
import { escapeLike } from "./client";
export async function getProjects(filters?: {
  status?: string;
  thematicArea?: string;
  search?: string;
  page?: number;
  limit?: number;
  /** Admin: inclui privados, pausados e não aprovados. */
  includePrivate?: boolean;
}) {
  const db = await getDb();
  if (!db) return { data: [], total: 0 };

  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 12;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (filters?.status && filters.status !== "todos") {
    conditions.push(
      eq(projects.status, filters.status as "ativo" | "concluido" | "em_pausa")
    );
  }
  if (filters?.thematicArea && filters.thematicArea !== "todas") {
    conditions.push(eq(projects.thematicArea, filters.thematicArea));
  }
  if (filters?.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    conditions.push(
      or(
        sql`${projects.title} LIKE ${pattern} ESCAPE '\\'`,
        sql`${projects.description} LIKE ${pattern} ESCAPE '\\'`
      )
    );
  }

  // Se não estivermos forçando a inclusão de privados/pausados (ex: admin), esconder
  if (!filters?.includePrivate) {
    conditions.push(eq(projects.isPublic, true));
    // Projetos em rascunho, pendentes ou rejeitados não são públicos.
    conditions.push(eq(projects.approvalStatus, "aprovado"));
    // Se não filtrar por status específico que mostre pausados, oculta pausados
    if (filters?.status !== "em_pausa") {
      conditions.push(
        or(eq(projects.status, "ativo"), eq(projects.status, "concluido"))
      );
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const data = await db
    .select({
      project: projects,
      owner: { id: users.id, name: users.name, role: users.role },
      memberCount: sql<number>`(SELECT count(*) FROM ${projectMembers} WHERE ${projectMembers.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(whereClause)
    .orderBy(desc(projects.createdAt))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(whereClause);

  return { data, total: Number(count) };
}

export async function getProjectById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select({
      project: projects,
      owner: {
        id: users.id,
        name: users.name,
        role: users.role,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(eq(projects.id, id))
    .limit(1);
  return result[0] ?? null;
}

export async function createProject(data: InsertProject) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(projects).values(data);
  return result;
}

export async function updateProject(id: number, data: Partial<InsertProject>) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(projects)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(projects.id, id));
}

export async function deleteProject(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(projects).where(eq(projects.id, id));
}

export async function getProjectMembers(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      member: projectMembers,
      user: {
        id: users.id,
        name: users.name,
        role: users.role,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(projectMembers)
    .innerJoin(users, eq(projectMembers.userId, users.id))
    .where(eq(projectMembers.projectId, projectId));
}

export async function addProjectMember(data: InsertProjectMember) {
  const db = await getDb();
  if (!db) return;
  await db.insert(projectMembers).values(data);
}

export async function removeProjectMember(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    );
}

export async function isProjectMember(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, userId)
      )
    )
    .limit(1);
  return result.length > 0;
}

/**
 * true se as duas pessoas trabalham juntas em algum projeto (membro ou
 * responsável de um mesmo projeto, em qualquer combinação).
 */
export async function shareAnyProject(a: number, b: number) {
  const db = await getDb();
  if (!db) return false;
  const projectsOf = (u: number) =>
    sql`select ${projectMembers.projectId} as pid from ${projectMembers} where ${projectMembers.userId} = ${u}
        union select ${projects.id} from ${projects} where ${projects.ownerId} = ${u}`;
  const rows = await db.all<{ n: number }>(
    sql`select count(*) as n from (${projectsOf(a)}) as x where x.pid in (${projectsOf(b)})`
  );
  return Number(rows[0]?.n ?? 0) > 0;
}

export async function getProjectSkills(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ projectSkill: projectSkills, skill: skills })
    .from(projectSkills)
    .innerJoin(skills, eq(projectSkills.skillId, skills.id))
    .where(eq(projectSkills.projectId, projectId));
}

export async function addProjectSkill(data: InsertProjectSkill) {
  const db = await getDb();
  if (!db) return;
  await db.insert(projectSkills).values(data);
}

export async function removeProjectSkill(projectId: number, skillId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(projectSkills)
    .where(
      and(
        eq(projectSkills.projectId, projectId),
        eq(projectSkills.skillId, skillId)
      )
    );
}

export async function getProjectTimeline(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      event: projectTimeline,
      createdBy: { id: users.id, name: users.name },
    })
    .from(projectTimeline)
    .innerJoin(users, eq(projectTimeline.createdBy, users.id))
    .where(eq(projectTimeline.projectId, projectId))
    .orderBy(projectTimeline.eventDate);
}

export async function addTimelineEvent(data: InsertProjectTimeline) {
  const db = await getDb();
  if (!db) return;
  await db.insert(projectTimeline).values(data);
}

/**
 * @param includeAll true apenas para admin. Demais usuários veem somente
 *   indicadores de projetos públicos e aprovados.
 */
export async function getDashboardStats(includeAll = false) {
  const db = await getDb();
  if (!db) return null;

  const visible = includeAll
    ? undefined
    : and(eq(projects.isPublic, true), eq(projects.approvalStatus, "aprovado"));

  const [totalProjects] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(visible);
  const [activeProjects] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(and(eq(projects.status, "ativo"), visible));
  const [totalMembers] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  const [totalSkills] = await db
    .select({ count: sql<number>`count(*)` })
    .from(skills);

  const byArea = await db
    .select({ area: projects.thematicArea, count: sql<number>`count(*)` })
    .from(projects)
    .where(visible)
    .groupBy(projects.thematicArea)
    .orderBy(desc(sql<number>`count(*)`));

  const byStatus = await db
    .select({ status: projects.status, count: sql<number>`count(*)` })
    .from(projects)
    .where(visible)
    .groupBy(projects.status);

  const recentProjects = await db
    .select({
      project: projects,
      owner: { id: users.id, name: users.name },
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(visible)
    .orderBy(desc(projects.createdAt))
    .limit(5);

  return {
    totalProjects: Number(totalProjects.count),
    activeProjects: Number(activeProjects.count),
    totalMembers: Number(totalMembers.count),
    totalSkills: Number(totalSkills.count),
    byArea: byArea.map(r => ({ area: r.area, count: Number(r.count) })),
    byStatus: byStatus.map(r => ({ status: r.status, count: Number(r.count) })),
    recentProjects,
  };
}

/** @param publicOnly true quando quem consulta é um terceiro (perfil alheio). */
export async function getUserProjects(userId: number, publicOnly = false) {
  const db = await getDb();
  if (!db) return { owned: [], memberOf: [] };
  const visible = publicOnly
    ? and(eq(projects.isPublic, true), eq(projects.approvalStatus, "aprovado"))
    : undefined;

  const owned = await db
    .select({ project: projects })
    .from(projects)
    .where(and(eq(projects.ownerId, userId), visible))
    .orderBy(desc(projects.createdAt));

  const memberOf = await db
    .select({ project: projects })
    .from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(and(eq(projectMembers.userId, userId), visible))
    .orderBy(desc(projects.createdAt));

  return {
    owned: owned.map(r => r.project),
    memberOf: memberOf.map(r => r.project),
  };
}

export async function countProjectMembers(projectId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));
  return Number(count);
}

/** Projetos aguardando aprovação — sem paginação herdada e incluindo privados. */
export async function getPendingProjects() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      project: projects,
      owner: { id: users.id, name: users.name, role: users.role },
    })
    .from(projects)
    .leftJoin(users, eq(projects.ownerId, users.id))
    .where(eq(projects.approvalStatus, "pendente_aprovacao"))
    .orderBy(desc(projects.submittedAt));
}

/**
 * Números agregados para a página inicial (visitantes). Só contam projetos
 * públicos e aprovados; nenhum dado individual é exposto.
 */
export async function getPublicStats() {
  const db = await getDb();
  if (!db) return { activeProjects: 0, thematicAreas: 0, students: 0 };
  const visible = and(
    eq(projects.isPublic, true),
    eq(projects.approvalStatus, "aprovado"),
    eq(projects.status, "ativo")
  );
  const [p] = await db
    .select({
      activeProjects: sql<number>`count(*)`,
      thematicAreas: sql<number>`count(distinct ${projects.thematicArea})`,
    })
    .from(projects)
    .where(visible);
  const [u] = await db
    .select({ students: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.role, "aluno"));
  return {
    activeProjects: Number(p.activeProjects),
    thematicAreas: Number(p.thematicAreas),
    students: Number(u.students),
  };
}
