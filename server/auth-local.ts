/**
 * ─── Módulo de Autenticação Local ────────────────────────────────────────────
 *
 * DECISÕES TÉCNICAS DE SEGURANÇA:
 *
 * 1. BCRYPT (cost factor 12):
 *    - Algoritmo adaptativo: o custo computacional aumenta com o hardware.
 *    - Salt integrado: cada hash contém um salt único de 128 bits (22 chars base64).
 *    - Cost factor 12: ~250ms por hash, equilibrando segurança e UX.
 *    - Resistente a ataques de rainbow table e força bruta em GPU.
 *    - Referência: OWASP Password Storage Cheat Sheet.
 *
 * 2. POLÍTICA DE SENHA (NIST SP 800-63B):
 *    - Mínimo 12 e máximo 128 caracteres; frases são incentivadas.
 *    - SEM regras de composição obrigatória (maiúscula/número/símbolo).
 *    - Recusa senhas comuns ou vazadas (lista de 10 mil + termos locais),
 *      inclusive variações ("summer2026summer", "1234567890qwerty").
 *    - Recusa senha igual ao e-mail ou ao nome.
 *    - Regras de forma em shared/password.ts (usadas também pelo cliente).
 *
 * 3. RATE LIMITING / ACCOUNT LOCKOUT:
 *    - Bloqueio progressivo a partir da 5ª falha (1, 2, 4, 8, até 15 min).
 *    - Tentativas durante o bloqueio não o prolongam.
 *    - Rate limit por IP nas rotas de login e cadastro (server/_core/trpc.ts).
 *    - Referência: OWASP Authentication Cheat Sheet.
 *
 * 4. TRATAMENTO SEGURO DE ERROS:
 *    - Mensagens genéricas: "Credenciais inválidas" (não revela se email existe).
 *    - Timing constante: bcrypt.compare() executado mesmo com email inexistente,
 *      prevenindo ataques de timing side-channel (user enumeration via timing).
 *    - Sem stack traces expostos ao cliente.
 *    - Referência: CWE-203 Observable Discrepancy.
 *
 * 5. SENHAS NUNCA EM TEXTO PURO:
 *    - Apenas o hash bcrypt é persistido na coluna `passwordHash`.
 *    - A senha em texto puro existe apenas em memória durante o processo de hash.
 *    - Logs não registam senhas em nenhuma circunstância.
 */

import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcrypt";
import {
  checkPasswordPolicy,
  type PasswordContext,
  type PasswordLabel,
} from "@shared/password";
import { logger } from "./_core/logger";
import { eq } from "drizzle-orm";
import { users, type User } from "../drizzle/schema";
import { getDb } from "./db";
import { nanoid } from "nanoid";

// ─── Configurações de Segurança ──────────────────────────────────────────────

/**
 * Cost factor do bcrypt.
 * - 12 rounds = 2^12 = 4096 iterações internas.
 * - Produz ~250ms por hash em hardware moderno.
 * - OWASP recomenda mínimo de 10; 12 é o valor ideal para produção.
 * - Aumentar para 13-14 em hardware mais rápido no futuro.
 */
const BCRYPT_ROUNDS = 12;

/** Máximo de tentativas de login antes de bloquear a conta. */
const MAX_LOGIN_ATTEMPTS = 5;

/** Bloqueio progressivo: 1 min na 5ª falha, dobrando a cada nova falha, até 15 min. */
const LOCKOUT_BASE_MS = 60 * 1000;
const LOCKOUT_MAX_MS = 15 * 60 * 1000;

export function lockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < MAX_LOGIN_ATTEMPTS) return 0;
  return Math.min(
    LOCKOUT_MAX_MS,
    LOCKOUT_BASE_MS * 2 ** (failedAttempts - MAX_LOGIN_ATTEMPTS)
  );
}

/**
 * Mensagem ÚNICA para qualquer falha de login (e-mail inexistente, senha
 * errada ou conta bloqueada). Mensagens diferentes permitiriam descobrir
 * quais e-mails estão cadastrados (CWE-203).
 */
export const LOGIN_FAILED_MSG =
  "E-mail ou senha incorretos. Após várias tentativas seguidas, aguarde alguns minutos antes de tentar de novo.";

/** Hash fictício para igualar o tempo de resposta quando o usuário não existe. */
const DUMMY_HASH = bcrypt.hashSync(
  "dummy_password_for_constant_timing",
  BCRYPT_ROUNDS
);

/** Termos comuns no contexto brasileiro/da instituição que não estão na lista em inglês. */
const EXTRA_COMMON_PT = [
  "senha",
  "minhasenha",
  "senhasenha",
  "mudar",
  "mudarsenha",
  "trocar",
  "brasil",
  "fatec",
  "fatecpompeia",
  "pompeia",
  "nexus",
  "nexusacademic",
  "academic",
  "academico",
  "aluno",
  "professor",
  "admin",
  "administrador",
  "flamengo",
  "corinthians",
  "palmeiras",
  "saopaulo",
  "santos",
  "gremio",
  "cruzeiro",
  "vasco",
  "botafogo",
  "fluminense",
  "internacional",
  "amor",
  "teamo",
  "jesus",
  "deus",
  "deuseamor",
  "mudar123",
  "qwertyuiop",
  "asdfghjkl",
];

/**
 * Lista de senhas comuns/vazadas (10 mil entradas, SecLists — licença MIT),
 * carregada uma vez na inicialização. Ver server/data/README.md.
 */
const COMMON_PASSWORDS: ReadonlySet<string> = (() => {
  const file = path.resolve(import.meta.dirname, "data/common-passwords.txt");
  const alt = path.resolve(
    import.meta.dirname,
    "../server/data/common-passwords.txt"
  ); // build em dist/
  const source = fs.existsSync(file) ? file : alt;
  try {
    const words = fs
      .readFileSync(source, "utf8")
      .split(/\r?\n/)
      .map(w => w.trim().toLowerCase())
      .filter(Boolean);
    return new Set([...words, ...EXTRA_COMMON_PT]);
  } catch {
    logger.warn(
      "Lista de senhas comuns não encontrada; usando apenas a lista embutida"
    );
    return new Set(EXTRA_COMMON_PT);
  }
})();

// ─── Tipos Exportados ────────────────────────────────────────────────────────

/** Resultado da validação de força de senha. */
export interface PasswordValidation {
  isValid: boolean;
  /** 0 a 4 (ver shared/password.ts). */
  score: number;
  errors: string[];
  label: PasswordLabel;
}

/** Resultado de operações de autenticação (login/registro). */
export interface AuthResult {
  success: boolean;
  /** Linha completa do usuário — uso interno. Converter com toSelfUser() antes de responder. */
  user?: User;
  /** Mensagem de erro genérica (nunca revela detalhes internos). */
  error?: string;
  /**
   * Só para a trilha de auditoria (nunca vai para o cliente): conta que sofreu
   * a tentativa de login, quando ela existe.
   */
  targetUserId?: number;
}

// ─── Validação de Força de Senha ─────────────────────────────────────────────

/** "summer2026summer" → "summersummer"; "1234567890qwerty" → "qwerty". */
function letterCore(pw: string) {
  return pw.toLowerCase().replace(/[^a-zà-ÿ]/g, "");
}

/** Se a string é a repetição de um bloco menor ("abcabc" → "abc"), devolve o bloco. */
function repeatedUnit(s: string) {
  const m = /^(.+?)\1+$/.exec(s);
  return m ? m[1] : s;
}

export function isCommonPassword(password: string) {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(repeatedUnit(lower)))
    return true;
  const core = letterCore(password);
  // Se, tirando números e símbolos, sobra só uma senha comum, a senha é previsível.
  return (
    core.length > 0 &&
    (COMMON_PASSWORDS.has(core) || COMMON_PASSWORDS.has(repeatedUnit(core)))
  );
}

/**
 * Valida a senha: regras compartilhadas com o cliente (shared/password.ts)
 * mais a checagem contra senhas comuns ou vazadas, feita só no servidor.
 */
export function validatePasswordStrength(
  password: string,
  ctx: PasswordContext = {}
): PasswordValidation {
  const policy = checkPasswordPolicy(password, ctx);
  const errors = [...policy.errors];
  if (password.length > 0 && isCommonPassword(password)) {
    errors.push(
      "Esta senha é muito comum ou já apareceu em vazamentos. Escolha outra."
    );
  }
  const isValid = errors.length === 0;
  const score = isValid ? policy.score : Math.min(policy.score, 1);
  return {
    isValid,
    score,
    errors,
    label: isValid ? policy.label : score === 0 ? "Muito fraca" : "Fraca",
  };
}

// ─── Funções de Hash ─────────────────────────────────────────────────────────

/**
 * Gera hash bcrypt da senha fornecida.
 *
 * Justificativa técnica:
 * - bcrypt.hash() gera automaticamente um salt criptograficamente aleatório
 *   de 128 bits (22 caracteres em base64).
 * - O resultado final tem formato: $2b$12$<salt_22_chars><hash_31_chars>
 *   totalizando 60 caracteres.
 * - O prefixo $2b$ identifica a versão do algoritmo (mais segura que $2a$).
 * - O cost factor 12 produz 2^12 = 4096 iterações do algoritmo Blowfish.
 * - bcrypt é resistente a aceleração por GPU por ser memory-hard.
 *
 * IMPORTANTE: A senha em texto puro NUNCA deve ser persistida ou registrada em logs.
 *
 * @param password - Senha em texto puro
 * @returns Hash bcrypt de 60 caracteres
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifica se uma senha corresponde ao hash bcrypt armazenado.
 *
 * Justificativa técnica:
 * - bcrypt.compare() extrai o salt do próprio hash antes de comparar,
 *   garantindo que o mesmo salt seja usado na verificação.
 * - A comparação usa timing constante internamente, prevenindo
 *   ataques de timing side-channel (CWE-208).
 *
 * @param password - Senha em texto puro fornecida pelo usuário
 * @param hash - Hash bcrypt armazenado no banco de dados
 * @returns true se a senha corresponde ao hash
 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ─── Cadastro de Usuário ──────────────────────────────────────────────────

/**
 * Cadastra um novo usuário com senha segura.
 *
 * SEGURANÇA: todo cadastro público nasce com papel "aluno". Promoção a
 * professor/admin é feita somente por um administrador (admin.updateUserRole).
 * Antes, o cliente podia enviar role="professor" e ganhar privilégios.
 */
export async function registerUser(
  email: string,
  password: string,
  name: string
): Promise<AuthResult> {
  const db = await getDb();
  if (!db) {
    return {
      success: false,
      error:
        "Serviço temporariamente indisponível. Tente novamente em instantes.",
    };
  }

  const validation = validatePasswordStrength(password, { email, name });
  if (!validation.isValid) {
    return {
      success: false,
      error:
        validation.errors[0] ?? "Senha não atende aos requisitos de segurança",
    };
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    if (existing.length > 0) {
      return {
        success: false,
        error:
          "Não foi possível concluir o cadastro. Verifique os dados informados ou faça login.",
      };
    }
  } catch (dbError) {
    logger.error(
      { err: dbError },
      "[Auth] Database error during registration check"
    );
    return {
      success: false,
      error: "Erro interno. Tente novamente mais tarde.",
    };
  }

  let passwordHash: string;
  try {
    passwordHash = await hashPassword(password);
  } catch (hashError) {
    logger.error({ err: hashError }, "[Auth] Hash generation failed");
    return { success: false, error: "Erro interno ao processar credenciais." };
  }

  const openId = `local_${nanoid(32)}`;
  try {
    await db.insert(users).values({
      openId,
      email: normalizedEmail,
      name: name.trim(),
      passwordHash,
      loginMethod: "local",
      role: "aluno",
      lastSignedIn: new Date().toISOString(),
    });
  } catch (insertError) {
    logger.error({ err: insertError }, "[Auth] User insert failed");
    return { success: false, error: "Erro ao criar conta. Tente novamente." };
  }

  const [newUser] = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  if (!newUser) {
    return {
      success: false,
      error: "Erro interno ao finalizar criação de conta.",
    };
  }
  return { success: true, user: newUser };
}

// ─── Login Local ─────────────────────────────────────────────────────────────

/**
 * Autentica um usuário com e-mail e senha.
 *
 * - Usuário inexistente: compara com um hash fictício (mesmo custo de tempo).
 * - Conta bloqueada: a senha ainda é verificada (tempo constante), mas o login
 *   é recusado e o contador NÃO aumenta — assim um atacante não consegue
 *   prolongar indefinidamente o bloqueio de uma vítima.
 * - Falha: incrementa o contador; a partir da 5ª, bloqueio progressivo
 *   (1, 2, 4, 8, 15 min).
 * - Todas as falhas retornam exatamente a mesma mensagem.
 */
export async function loginUser(
  email: string,
  password: string
): Promise<AuthResult> {
  const db = await getDb();
  if (!db) {
    return {
      success: false,
      error:
        "Serviço temporariamente indisponível. Tente novamente em instantes.",
    };
  }

  let user: User | undefined;
  try {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);
    user = result[0];
  } catch (dbError) {
    logger.error({ err: dbError }, "[Auth] Database error during login");
    return {
      success: false,
      error: "Erro interno. Tente novamente mais tarde.",
    };
  }

  if (!user || !user.passwordHash) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { success: false, error: LOGIN_FAILED_MSG };
  }

  let isValid: boolean;
  try {
    isValid = await verifyPassword(password, user.passwordHash);
  } catch (compareError) {
    logger.error({ err: compareError }, "[Auth] Password verification error");
    return { success: false, error: "Erro interno ao verificar credenciais." };
  }

  const now = new Date();
  const isLocked = user.lockedUntil instanceof Date && user.lockedUntil > now;
  if (isLocked) {
    return { success: false, error: LOGIN_FAILED_MSG, targetUserId: user.id };
  }

  if (!isValid) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const lockMs = lockoutDurationMs(attempts);
    try {
      await db
        .update(users)
        .set({
          failedLoginAttempts: attempts,
          // Date (não string): a coluna é integer({ mode: "timestamp" }).
          // Passar toISOString() lançava TypeError e o bloqueio nunca funcionava.
          lastFailedLogin: now,
          lockedUntil: lockMs > 0 ? new Date(now.getTime() + lockMs) : null,
        })
        .where(eq(users.id, user.id));
    } catch (updateError) {
      logger.error(
        { err: updateError },
        "[Auth] Failed to update failed attempts"
      );
    }
    if (lockMs > 0)
      logger.warn(
        { userId: user.id, lockMinutes: lockMs / 60000 },
        "[Auth] Conta bloqueada temporariamente"
      );
    return { success: false, error: LOGIN_FAILED_MSG, targetUserId: user.id };
  }

  try {
    await db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
        lastSignedIn: now.toISOString(),
      })
      .where(eq(users.id, user.id));
  } catch (updateError) {
    logger.error({ err: updateError }, "[Auth] Failed to reset login counters");
  }

  return { success: true, user };
}
