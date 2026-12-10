/**
 * Regras do registro de horas.
 *
 * Integridade (o relatório de participação depende disto):
 *  - só registra quem participa do projeto (membro ou responsável); admin que
 *    não participa NÃO registra horas;
 *  - nada no futuro nem antes da entrada da pessoa no projeto;
 *  - teto de 16 h por pessoa/dia somando todos os projetos (checado dentro da
 *    transação, para requisições simultâneas não furarem o limite);
 *  - horas aprovadas são imutáveis para quem registrou;
 *  - ninguém aprova as próprias horas.
 */
import {
  MAX_MINUTES_PER_DAY,
  type TimeEntry,
  type User,
} from "../../drizzle/schema";
import { getDb, type DbOrTx } from "../db/client";
import {
  createNotification,
  hasUnreadNotificationForLink,
} from "../db/notifications";
import {
  getMemberSince,
  findOverlappingEntry,
  getTimeEntryById,
  insertTimeEntry,
  minutesLoggedOnDay,
  taskBelongsToProject,
  updateTimeEntry,
} from "../db/timeEntries";
import { getProjectById } from "../db/projects";
import { addDaysYmd, todayYmd } from "../api/_shared";
import { endTime, hhmmToMinutes } from "../../shared/report";
import { badRequest, forbidden, notFound } from "./errors";

export type TimeEntryInput = {
  projectId: number;
  taskId?: number | null;
  workDate: string;
  minutes: number;
  description: string;
  startTime?: string | null;
  evidenceUrl?: string | null;
};

const fmt = (min: number) =>
  `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;

type ProjectRow = NonNullable<Awaited<ReturnType<typeof getProjectById>>>;

/**
 * Valida as regras de uma entrada. Roda DENTRO da transação: só usa `tx`
 * (o projeto é carregado antes, porque getDb() dentro da transação travaria).
 */
async function validate(
  tx: DbOrTx,
  user: User,
  project: ProjectRow,
  input: TimeEntryInput,
  excludeEntryId: number | null
) {
  const isOwner = project.project.ownerId === user.id;
  const memberSince = await getMemberSince(input.projectId, user.id, tx);
  if (!isOwner && memberSince === null)
    throw forbidden(
      "Você só pode registrar horas em projetos de que participa."
    );

  if (input.workDate > addDaysYmd(todayYmd(), 1))
    throw badRequest("A data do trabalho não pode ser futura.");
  const earliest = isOwner
    ? project.project.createdAt.slice(0, 10)
    : (memberSince as string);
  // Tolerância de 1 dia (como no limite futuro): a data digitada é local (UTC-3),
  // a de entrada é UTC; entre 21h e 24h elas diferem em um dia.
  if (input.workDate < addDaysYmd(earliest, -1))
    throw badRequest(
      `A data é anterior à sua entrada no projeto (${earliest.split("-").reverse().join("/")}).`
    );

  if (
    input.taskId &&
    !(await taskBelongsToProject(input.taskId, input.projectId, tx))
  )
    throw badRequest("A tarefa informada não pertence a este projeto.");

  const already = await minutesLoggedOnDay(
    user.id,
    input.workDate,
    excludeEntryId,
    tx
  );
  if (already + input.minutes > MAX_MINUTES_PER_DAY)
    throw badRequest(
      `Limite de ${MAX_MINUTES_PER_DAY / 60}h por dia excedido (você já registrou ${fmt(already)} nesta data).`
    );

  if (input.startTime) {
    if (hhmmToMinutes(input.startTime) + input.minutes > 24 * 60)
      throw badRequest(
        "A atividade não pode passar da meia-noite: divida em dois registros."
      );
    const clash = await findOverlappingEntry(
      user.id,
      input.workDate,
      input.startTime,
      input.minutes,
      excludeEntryId,
      tx
    );
    if (clash)
      throw badRequest(
        `Horário em conflito com outro registro seu (${clash.startTime}–${endTime(clash.startTime, clash.minutes)} nesta data).`
      );
  }
}

export async function logTime(user: User, input: TimeEntryInput) {
  const project = await getProjectById(input.projectId);
  if (!project) throw notFound("Projeto não encontrado");
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  await db.transaction(async tx => {
    await validate(tx, user, project, input, null);
    await insertTimeEntry(
      {
        projectId: input.projectId,
        userId: user.id,
        taskId: input.taskId ?? null,
        workDate: input.workDate,
        minutes: input.minutes,
        description: input.description,
        startTime: input.startTime ?? null,
        evidenceUrl: input.evidenceUrl ?? null,
        status: "pendente",
      },
      tx
    );
  });
  await notifyManager(user, project, input);
}

/**
 * Avisa o responsável que há horas para aprovar. Só uma notificação não lida por
 * projeto (muitos registros seguidos não viram uma enxurrada) e nunca para si mesmo.
 */
async function notifyManager(
  user: User,
  project: ProjectRow,
  input: TimeEntryInput
) {
  const managerId = project.project.ownerId;
  if (managerId === user.id) return;
  const link = `/projetos/${input.projectId}/horas`;
  try {
    if (await hasUnreadNotificationForLink(managerId, link)) return;
    await createNotification({
      userId: managerId,
      title: "Horas para aprovar",
      message: `${user.name ?? "Um participante"} registrou ${fmt(input.minutes)} em "${project.project.title}".`,
      link,
    });
  } catch {
    // O aviso é secundário: falhar aqui não pode desfazer o registro de horas já salvo.
  }
}

/** Edita horas próprias pendentes ou rejeitadas; voltam a "pendente" para nova análise. */
export async function editTime(
  user: User,
  entryId: number,
  input: Omit<TimeEntryInput, "projectId">
) {
  const first = await getTimeEntryById(entryId);
  if (!first || first.userId !== user.id)
    throw notFound("Registro não encontrado");
  const project = await getProjectById(first.projectId);
  if (!project) throw notFound("Projeto não encontrado");
  const db = await getDb();
  if (!db) throw new Error("DB indisponível");
  await db.transaction(async tx => {
    // Relê dentro da transação: o status pode ter mudado (ex.: aprovado) desde a primeira leitura.
    const entry = await getTimeEntryById(entryId, tx);
    if (!entry || entry.userId !== user.id)
      throw notFound("Registro não encontrado");
    if (entry.status === "aprovado")
      throw forbidden("Horas aprovadas não podem ser alteradas.");
    await validate(
      tx,
      user,
      project,
      { ...input, projectId: entry.projectId },
      entry.id
    );
    await updateTimeEntry(
      entryId,
      {
        taskId: input.taskId ?? null,
        workDate: input.workDate,
        minutes: input.minutes,
        description: input.description,
        startTime: input.startTime ?? null,
        evidenceUrl: input.evidenceUrl ?? null,
        status: "pendente",
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
      },
      tx
    );
  });
}

/** Aprova ou rejeita horas de outra pessoa (a checagem de gestor é feita por quem chama). */
export async function reviewTime(
  reviewer: User,
  entry: TimeEntry,
  status: "aprovado" | "rejeitado",
  note: string | undefined
) {
  if (entry.userId === reviewer.id)
    throw forbidden("Você não pode aprovar ou rejeitar as próprias horas.");
  await updateTimeEntry(entry.id, {
    status,
    reviewedBy: reviewer.id,
    reviewedAt: new Date().toISOString(),
    reviewNote: note || null,
  });
  await createNotification({
    userId: entry.userId,
    title: status === "aprovado" ? "Horas aprovadas" : "Horas rejeitadas",
    message:
      `${fmt(entry.minutes)} de ${entry.workDate.split("-").reverse().join("/")} ` +
      (status === "aprovado"
        ? "foram aprovadas."
        : `foram rejeitadas${note ? `: ${note}` : "."}`),
    link: "/minhas-horas",
  });
}
