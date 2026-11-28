/**
 * Regras de autorização centralizadas.
 *
 * Antes, cada procedure repetia `ownerId !== ctx.user.id && role !== "admin"`
 * à mão — e algumas simplesmente esqueciam (IDORs em tarefas e solicitações).
 * Toda checagem por recurso deve passar por aqui.
 */
import { TRPCError } from "@trpc/server";
import type { User } from "../../drizzle/schema";
import { getProjectById, isProjectMember } from "../db";

type ProjectRow = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;

export const isAdmin = (u: Pick<User, "role"> | null | undefined) =>
  u?.role === "admin";
export const isStaff = (u: Pick<User, "role"> | null | undefined) =>
  u?.role === "admin" || u?.role === "professor";

export async function requireProject(projectId: number): Promise<ProjectRow> {
  const project = await getProjectById(projectId);
  if (!project)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Projeto não encontrado",
    });
  return project;
}

export function isProjectOwnerOrAdmin(user: User, project: ProjectRow) {
  return project.project.ownerId === user.id || isAdmin(user);
}

/** Dono do projeto ou admin. */
export async function requireProjectManager(
  user: User,
  projectId: number
): Promise<ProjectRow> {
  const project = await requireProject(projectId);
  if (!isProjectOwnerOrAdmin(user, project)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Apenas o responsável pelo projeto pode realizar esta ação.",
    });
  }
  return project;
}

/** Membro, dono ou admin. */
export async function requireProjectParticipant(
  user: User,
  projectId: number
): Promise<ProjectRow> {
  const project = await requireProject(projectId);
  if (isProjectOwnerOrAdmin(user, project)) return project;
  if (await isProjectMember(projectId, user.id)) return project;
  throw new TRPCError({
    code: "FORBIDDEN",
    message: "Você não participa deste projeto.",
  });
}

/** Projeto visível publicamente: público, aprovado e não pausado. */
export function isPubliclyVisible(project: ProjectRow) {
  const p = project.project;
  return (
    p.isPublic && p.approvalStatus === "aprovado" && p.status !== "em_pausa"
  );
}
