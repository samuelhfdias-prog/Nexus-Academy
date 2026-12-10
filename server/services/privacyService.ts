/**
 * Direitos do titular (LGPD art. 18).
 *
 * - Acesso e portabilidade (II e V): `exportMyData` devolve, num JSON legível
 *   por máquina, todos os dados pessoais ligados à conta.
 * - Eliminação (VI): `deleteMyAccount` apaga o que só interessa ao titular e
 *   ANONIMIZA o restante. Horas aprovadas, despesas e propostas avaliadas são
 *   registro acadêmico e financeiro de projetos de terceiros (art. 16, I e IV:
 *   guarda para cumprir obrigação e uso anonimizado); por isso ficam, mas sem
 *   nada que identifique a pessoa. Comprovantes emitidos são revogados e a
 *   verificação pública passa a mostrar só o status.
 */
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  notifications,
  participationReports,
  participationRequests,
  passwordResetTokens,
  projectMembers,
  projectTasks,
  projects,
  studentProjects,
  timeEntries,
  userSkills,
  users,
  type User,
} from "../../drizzle/schema";
import { DELETED_USER_NAME, PRIVACY_POLICY_VERSION } from "@shared/privacy";
import { getDb } from "../db/client";
import { auditOfActor, countAdmins } from "../db";
import { toSelfUser } from "../_core/userDto";
import { badRequest } from "./errors";
import { audit, type AuditSource } from "./auditService";

/** Tudo o que o sistema guarda sobre o titular (sem hash de senha). */
export async function exportMyData(user: User) {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  const uid = user.id;
  const [
    skills,
    owned,
    memberships,
    requests,
    proposals,
    hours,
    reports,
    notes,
    tasks,
    actions,
  ] = await Promise.all([
    db.select().from(userSkills).where(eq(userSkills.userId, uid)),
    db
      .select({
        id: projects.id,
        title: projects.title,
        createdAt: projects.createdAt,
      })
      .from(projects)
      .where(eq(projects.ownerId, uid)),
    db
      .select({
        projectId: projectMembers.projectId,
        title: projects.title,
        joinedAt: projectMembers.joinedAt,
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .where(eq(projectMembers.userId, uid)),
    db
      .select()
      .from(participationRequests)
      .where(eq(participationRequests.userId, uid)),
    db.select().from(studentProjects).where(eq(studentProjects.studentId, uid)),
    db.select().from(timeEntries).where(eq(timeEntries.userId, uid)),
    db
      .select({
        code: participationReports.code,
        issuedAt: participationReports.issuedAt,
        revokedAt: participationReports.revokedAt,
      })
      .from(participationReports)
      .where(eq(participationReports.userId, uid)),
    db.select().from(notifications).where(eq(notifications.userId, uid)),
    db
      .select({
        id: projectTasks.id,
        projectId: projectTasks.projectId,
        title: projectTasks.title,
        status: projectTasks.status,
      })
      .from(projectTasks)
      .where(eq(projectTasks.assignedTo, uid)),
    auditOfActor(uid),
  ]);
  return {
    format: "nexus-academic/dados-do-titular",
    version: 1,
    generatedAt: new Date().toISOString(),
    legalBasis:
      "Lei 13.709/2018 (LGPD), art. 18, II (acesso) e V (portabilidade).",
    account: {
      ...toSelfUser(user),
      privacyVersion: user.privacyVersion,
      privacyAcceptedAt: user.privacyAcceptedAt,
      createdAt: user.createdAt,
    },
    skills,
    projectsOwned: owned,
    memberships,
    participationRequests: requests,
    studentProposals: proposals,
    timeEntries: hours,
    participationReports: reports,
    tasksAssigned: tasks,
    notifications: notes,
    /** Registros de auditoria em que você é o autor (o IP some após 6 meses). */
    auditTrail: actions,
  };
}

export type DeletionSummary = {
  reportsRevoked: number;
  hoursKeptAnonymized: number;
  hoursDeleted: number;
  membershipsRemoved: number;
};

/**
 * Elimina a conta do próprio usuário. Exige a senha atual (evita que uma
 * sessão esquecida aberta num laboratório apague a conta de alguém).
 */
export async function deleteMyAccount(
  user: User,
  password: string,
  source: AuditSource
): Promise<DeletionSummary> {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  if (
    !user.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  )
    throw badRequest("Senha incorreta.");
  if (user.role === "admin" && (await countAdmins()) <= 1)
    throw badRequest(
      "Você é o único administrador. Promova outra pessoa a administrador antes de excluir a conta."
    );
  const [{ n: ownedCount }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(projects)
    .where(eq(projects.ownerId, user.id));
  if (Number(ownedCount) > 0)
    throw badRequest(
      `Você é responsável por ${ownedCount} projeto(s). Peça ao administrador para transferi-los ou excluí-los antes de excluir a conta.`
    );

  const uid = user.id;
  const now = new Date().toISOString();
  return db.transaction(async tx => {
    const revoked = await tx
      .update(participationReports)
      .set({ revokedAt: now })
      .where(
        and(
          eq(participationReports.userId, uid),
          isNull(participationReports.revokedAt)
        )
      )
      .returning({ id: participationReports.id });
    // Horas não aprovadas não são registro de ninguém: saem. Aprovadas ficam
    // (contrapartida do projeto), ligadas a uma conta anônima.
    const dropped = await tx
      .delete(timeEntries)
      .where(
        and(eq(timeEntries.userId, uid), ne(timeEntries.status, "aprovado"))
      )
      .returning({ id: timeEntries.id });
    const [{ kept }] = await tx
      .select({ kept: sql<number>`count(*)` })
      .from(timeEntries)
      .where(eq(timeEntries.userId, uid));
    const members = await tx
      .delete(projectMembers)
      .where(eq(projectMembers.userId, uid))
      .returning({ id: projectMembers.id });
    await tx.delete(userSkills).where(eq(userSkills.userId, uid));
    await tx.delete(notifications).where(eq(notifications.userId, uid));
    await tx
      .delete(participationRequests)
      .where(eq(participationRequests.userId, uid));
    await tx
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, uid));
    await tx
      .delete(studentProjects)
      .where(
        and(
          eq(studentProjects.studentId, uid),
          inArray(studentProjects.status, ["rascunho", "pendente_aprovacao"])
        )
      );
    await tx
      .update(projectTasks)
      .set({ assignedTo: null })
      .where(eq(projectTasks.assignedTo, uid));
    // Anonimização: nada que identifique a pessoa; login e sessões impossíveis.
    await tx
      .update(users)
      .set({
        name: DELETED_USER_NAME,
        email: null,
        openId: `deleted_${crypto.randomBytes(12).toString("hex")}`,
        passwordHash: null,
        bio: null,
        avatarUrl: null,
        institution: null,
        course: null,
        semester: null,
        birthDate: null,
        role: "aluno",
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        deletedAt: now,
      })
      .where(eq(users.id, uid));
    await audit(
      source,
      "privacy.account_deleted",
      {
        targetType: "user",
        targetId: uid,
        meta: { policy: PRIVACY_POLICY_VERSION },
      },
      tx
    );
    return {
      reportsRevoked: revoked.length,
      hoursKeptAnonymized: Number(kept),
      hoursDeleted: dropped.length,
      membershipsRemoved: members.length,
    };
  });
}
