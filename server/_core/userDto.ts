import type { User } from "../../drizzle/schema";

/**
 * DTOs de usuário: a ÚNICA forma de um usuário sair da API.
 *
 * Nunca retorne a linha crua de `users`: ela contém passwordHash, contadores de
 * login, sessionVersion e openId. Escolha o DTO pelo destinatário.
 */

/** Visível para qualquer pessoa (inclusive visitantes). */
export function toPublicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    role: u.role,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    institution: u.institution,
    course: u.course,
    semester: u.semester,
    createdAt: u.createdAt,
  };
}

/** Dados do próprio usuário autenticado. */
export function toSelfUser(u: User) {
  return {
    ...toPublicUser(u),
    email: u.email,
    privacyVersion: u.privacyVersion,
    privacyAcceptedAt: u.privacyAcceptedAt,
    loginMethod: u.loginMethod,
    lastSignedIn: u.lastSignedIn,
  };
}

/** Visão administrativa (inclui e-mail e datas, nunca segredos). */
export function toAdminUser(u: User) {
  return {
    ...toSelfUser(u),
    updatedAt: u.updatedAt,
  };
}

export type PublicUser = ReturnType<typeof toPublicUser>;
export type SelfUser = ReturnType<typeof toSelfUser>;
