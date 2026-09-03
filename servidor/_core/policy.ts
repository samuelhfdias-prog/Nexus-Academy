import { TRPCError } from "@trpc/server";
import type { Project, StudentProject, User } from "../../drizzle/schema";

type Actor = Pick<User, "id" | "role">;
type MaybeActor = Actor | null | undefined;

export function isAdmin(user: MaybeActor): boolean {
  return user?.role === "admin";
}

export function isProfessorOrAdmin(user: MaybeActor): boolean {
  return user?.role === "professor" || user?.role === "admin";
}

export function canEditProject(user: Actor, project: Pick<Project, "ownerId">): boolean {
  return isAdmin(user) || project.ownerId === user.id;
}

export function canReviewProposal(user: Actor): boolean {
  return isProfessorOrAdmin(user);
}

export function canSubmitStudentProject(
  user: Actor,
  proposal: Pick<StudentProject, "studentId">
): boolean {
  return proposal.studentId === user.id;
}

export function canReadProject(
  user: MaybeActor,
  project: Pick<Project, "approvalStatus" | "isPublic" | "ownerId" | "status">,
  memberIds: number[] = []
): boolean {
  if (project.ownerId === user?.id || isAdmin(user) || memberIds.includes(user?.id ?? -1)) {
    return true;
  }

  return project.isPublic && project.status !== "em_pausa" && project.approvalStatus === "aprovado";
}

export function assertCanEditProject(user: Actor, project: Pick<Project, "ownerId">) {
  if (!canEditProject(user, project)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Você não tem permissão para alterar este projeto." });
  }
}

export function assertCanReviewProposal(user: Actor) {
  if (!canReviewProposal(user)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Sem permissão para revisar propostas." });
  }
}
