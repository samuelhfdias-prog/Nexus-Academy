/** Revisão de propostas de alunos. */
import { and, eq } from "drizzle-orm";
import {
  projectMembers,
  projects,
  studentProjects,
  type User,
} from "../../drizzle/schema";
import { getDb } from "../db/client";
import { createNotification } from "../db/notifications";
import { conflict, notFound } from "./errors";

export type ProposalReview =
  | { approved: false; rejectionReason: string }
  | { approved: true; becomeAdvisor: boolean; maxMembers: number };

/**
 * Aprova ou rejeita uma proposta numa única transação.
 *
 * O primeiro passo "reivindica" a proposta com um UPDATE condicional
 * (status = pendente_aprovacao). Se dois professores revisarem ao mesmo tempo,
 * só um UPDATE afeta a linha; o outro recebe CONFLICT e nada é criado. Antes,
 * os dois podiam criar projetos duplicados.
 *
 * Ao aprovar: cria o projeto oficial, inclui o aluno como proponente (quando o
 * professor vira orientador), vincula a proposta e notifica o aluno.
 */
export async function reviewStudentProposal(
  proposalId: number,
  reviewer: User,
  review: ProposalReview
) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");

  return db.transaction(async tx => {
    const now = new Date().toISOString();
    const [claimed] = await tx
      .update(studentProjects)
      .set({
        status: review.approved ? "aprovado" : "rejeitado",
        reviewedBy: reviewer.id,
        reviewedAt: now,
        rejectionReason: review.approved ? null : review.rejectionReason,
        updatedAt: now,
      })
      .where(
        and(
          eq(studentProjects.id, proposalId),
          eq(studentProjects.status, "pendente_aprovacao")
        )
      )
      .returning();

    if (!claimed) {
      const [exists] = await tx
        .select({ status: studentProjects.status })
        .from(studentProjects)
        .where(eq(studentProjects.id, proposalId))
        .limit(1);
      if (!exists) throw notFound("Proposta não encontrada");
      throw conflict(
        `Proposta não está pendente. Estado atual: ${exists.status}`
      );
    }

    if (!review.approved) {
      await createNotification(
        {
          userId: claimed.studentId,
          title: "Proposta não aprovada",
          message: `Sua proposta "${claimed.title}" não foi aprovada. Motivo: ${review.rejectionReason}`,
          link: "/minhas-propostas",
        },
        tx
      );
      return { linkedProjectId: null as number | null };
    }

    const [project] = await tx
      .insert(projects)
      .values({
        title: claimed.title,
        description: claimed.description,
        thematicArea: claimed.thematicArea,
        approvalStatus: "aprovado",
        status: "ativo",
        ownerId: review.becomeAdvisor ? reviewer.id : claimed.studentId,
        startDate: now,
        maxMembers: review.maxMembers,
        isPublic: true,
        tags: claimed.tags ?? undefined,
      })
      .returning({ id: projects.id });

    if (review.becomeAdvisor) {
      await tx
        .insert(projectMembers)
        .values({
          projectId: project.id,
          userId: claimed.studentId,
          memberRole: "proponente",
        });
    }
    await tx
      .update(studentProjects)
      .set({ linkedProjectId: project.id })
      .where(eq(studentProjects.id, proposalId));

    await createNotification(
      {
        userId: claimed.studentId,
        title: "Proposta aprovada!",
        message: review.becomeAdvisor
          ? `Sua proposta "${claimed.title}" foi aprovada e ${reviewer.name ?? "um professor"} será o orientador.`
          : `Sua proposta "${claimed.title}" foi aprovada e virou um projeto sob sua responsabilidade.`,
        link: `/projetos/${project.id}`,
      },
      tx
    );
    return { linkedProjectId: project.id };
  });
}
