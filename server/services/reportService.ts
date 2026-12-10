/**
 * Relatório de participação do aluno.
 *
 * O instantâneo só conta o que foi VALIDADO: horas aprovadas pelo responsável do
 * projeto e tarefas atribuídas à pessoa e concluídas. Horas pendentes ou
 * rejeitadas nunca entram. Cada emissão guarda o instantâneo e seu SHA-256 para
 * a verificação pública (/verificar/:codigo).
 */
import { createHash, randomInt } from "node:crypto";
import type { User } from "../../drizzle/schema";
import {
  REPORT_VERSION,
  type ReportEntry,
  type ReportPayload,
  type ReportProject,
} from "../../shared/report";
import {
  getApprovedEntries,
  getAssignedTasks,
  getParticipations,
  getReportByCode,
  insertReport,
} from "../db";
import { todayYmd } from "../api/_shared";
import { endTime } from "../../shared/report";
import { badRequest } from "./errors";

const MAX_ENTRIES_PER_PROJECT = 400;
const MAX_TASK_TITLES = 40;

export type ReportFilters = { projectId?: number; from?: string; to?: string };

const daysBetween = (a: string, b: string) =>
  Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));

export async function buildPayload(
  user: User,
  filters: ReportFilters,
  today = todayYmd()
): Promise<ReportPayload> {
  if (filters.from && filters.to && filters.from > filters.to)
    throw badRequest("A data inicial não pode ser posterior à final.");

  const participations = await getParticipations(user.id, filters.projectId);
  if (participations.length === 0)
    throw badRequest(
      "Você ainda não participa de nenhum projeto aprovado para gerar o relatório."
    );

  const ids = participations.map(p => p.project.id);
  const [tasks, entries] = await Promise.all([
    getAssignedTasks(user.id, ids),
    getApprovedEntries(user.id, ids, filters.from, filters.to),
  ]);

  const projects: ReportProject[] = participations.map(p => {
    const since = (p.joinedAt ?? p.project.createdAt).slice(0, 10);
    const until = p.project.endDate ? p.project.endDate.slice(0, 10) : null;
    const mine = tasks.filter(t => t.projectId === p.project.id);
    const done = mine.filter(t => t.status === "concluido");
    const rows = entries.filter(e => e.projectId === p.project.id);
    const list: ReportEntry[] = rows
      .slice(0, MAX_ENTRIES_PER_PROJECT)
      .map(e => ({
        date: e.workDate,
        minutes: e.minutes,
        description: e.description,
        task: e.taskTitle ?? null,
        start: e.startTime ?? null,
        end: e.startTime ? endTime(e.startTime, e.minutes) : null,
        evidenceUrl: e.evidenceUrl ?? null,
        approvedBy: e.reviewerName ?? null,
        approvedOn: e.reviewedAt ? e.reviewedAt.slice(0, 10) : null,
      }));
    const months = new Map<string, number>();
    for (const e of rows)
      months.set(
        e.workDate.slice(0, 7),
        (months.get(e.workDate.slice(0, 7)) ?? 0) + e.minutes
      );
    return {
      id: p.project.id,
      title: p.project.title,
      thematicArea: p.project.thematicArea,
      status: p.project.status,
      advisor: p.advisor,
      role: p.memberRole ?? "responsável",
      since,
      until,
      daysParticipating: daysBetween(
        since,
        until && until < today ? until : today
      ),
      tasks: {
        assigned: mine.length,
        completed: done.length,
        completedTitles: done.slice(0, MAX_TASK_TITLES).map(t => t.title),
      },
      hours: {
        minutes: rows.reduce((s, e) => s + e.minutes, 0),
        entries: rows.length,
        firstDate: rows[0]?.workDate ?? null,
        lastDate: rows[rows.length - 1]?.workDate ?? null,
      },
      entries: list,
      entriesTruncated: rows.length > MAX_ENTRIES_PER_PROJECT,
      byMonth: Array.from(months, ([month, minutes]) => ({ month, minutes })),
    };
  });

  return {
    v: REPORT_VERSION,
    student: {
      name: user.name ?? "Participante",
      institution: user.institution,
      course: user.course,
      semester: user.semester,
    },
    filters: {
      projectId: filters.projectId ?? null,
      from: filters.from ?? null,
      to: filters.to ?? null,
    },
    projects,
    totals: {
      projects: projects.length,
      minutes: projects.reduce((s, p) => s + p.hours.minutes, 0),
      entries: projects.reduce((s, p) => s + p.hours.entries, 0),
      tasksAssigned: projects.reduce((s, p) => s + p.tasks.assigned, 0),
      tasksCompleted: projects.reduce((s, p) => s + p.tasks.completed, 0),
      since: projects.map(p => p.since).sort()[0] ?? null,
      withEvidence: entries.filter(e => e.evidenceUrl).length,
      withTime: entries.filter(e => e.startTime).length,
    },
  };
}

export const hashPayload = (json: string) =>
  createHash("sha256").update(json).digest("hex");

/** Alfabeto sem 0/O/1/I/L: o código pode ser digitado a partir do papel. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** NX-XXXX-XXXX-XXXX: 12 caracteres ≈ 59 bits, inviável de adivinhar. */
export function generateCode(): string {
  const pick = () => ALPHABET[randomInt(ALPHABET.length)];
  const group = () => Array.from({ length: 4 }, pick).join("");
  return `NX-${group()}-${group()}-${group()}`;
}

export async function issueReport(user: User, filters: ReportFilters) {
  const payload = await buildPayload(user, filters);
  const json = JSON.stringify(payload);
  const payloadHash = hashPayload(json);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode();
    if (await getReportByCode(code)) continue;
    await insertReport({ code, userId: user.id, payload: json, payloadHash });
    return { code, payload, payloadHash, issuedAt: new Date().toISOString() };
  }
  throw new Error("Não foi possível gerar um código único");
}

/** Dados da página pública: instantâneo + conferência de integridade. */
export async function verifyReport(code: string, hashPrefix?: string) {
  const row = await getReportByCode(code.toUpperCase());
  if (!row) return null;
  const intact = hashPayload(row.payload) === row.payloadHash;
  return {
    code: row.code,
    issuedAt: row.issuedAt,
    revoked: row.revokedAt !== null,
    revokedAt: row.revokedAt,
    intact,
    /** O hash impresso no PDF (se informado) confere com o emitido? */
    pdfMatches: hashPrefix
      ? row.payloadHash.startsWith(hashPrefix.toLowerCase())
      : null,
    hash: row.payloadHash,
    // Revogado (pelo aluno ou por eliminação da conta): a página pública mostra
    // só o status. O conteúdo (nome, curso, registros) deixa de ser exposto.
    payload: row.revokedAt ? null : (JSON.parse(row.payload) as ReportPayload),
  };
}
