/** Regras de negócio de projetos que envolvem várias escritas. */
import { and, eq } from "drizzle-orm";
import {
  projectMembers,
  projects,
  users,
  type User,
} from "../../drizzle/schema";
import { getDb } from "../db/client";
import { createNotification } from "../db/notifications";
import { forbidden, notFound } from "./errors";

/**
 * Professor assume a orientação de um projeto cujo responsável é aluno.
 *
 * Tudo numa transação: relê o projeto e o papel do dono DENTRO dela (evita que
 * dois professores assumam ao mesmo tempo), mantém o aluno como "proponente",
 * troca o dono e notifica. Se qualquer passo falhar, nada é gravado.
 */
export async function assignAdvisor(projectId: number, advisor: User) {
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");

  return db.transaction(async tx => {
    const [row] = await tx
      .select({ project: projects, ownerRole: users.role })
      .from(projects)
      .leftJoin(users, eq(projects.ownerId, users.id))
      .where(eq(projects.id, projectId))
      .limit(1);
    if (!row) throw notFound("Projeto não encontrado");

    const previousOwnerId = row.project.ownerId;
    if (previousOwnerId === advisor.id) return { changed: false };
    if (row.ownerRole !== "aluno") {
      throw forbidden(
        "Só é possível assumir a orientação de projetos cujo responsável é um aluno."
      );
    }

    const [already] = await tx
      .select({ id: projectMembers.id })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, previousOwnerId)
        )
      )
      .limit(1);
    if (!already) {
      await tx
        .insert(projectMembers)
        .values({
          projectId,
          userId: previousOwnerId,
          memberRole: "proponente",
        });
    }
    await tx
      .update(projects)
      .set({ ownerId: advisor.id, updatedAt: new Date().toISOString() })
      .where(eq(projects.id, projectId));

    await createNotification(
      {
        userId: previousOwnerId,
        title: "Novo orientador",
        message: `${advisor.name ?? "Um professor"} assumiu a orientação do projeto "${row.project.title}". Você continua como proponente.`,
        link: `/projetos/${projectId}`,
      },
      tx
    );
    return { changed: true };
  });
}
