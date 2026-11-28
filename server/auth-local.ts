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
 * 2. VALIDAÇÃO DE FORÇA DE SENHA:
 *    - Mínimo 8 caracteres (NIST SP 800-63B recomenda mín. 8).
 *    - Exige: maiúscula, minúscula, número e caractere especial.
 *    - Rejeita senhas comuns (top 20 mais usadas mundialmente).
 *    - Penaliza sequências repetidas (ex.: "aaa", "111").
 *    - Score 0-5 para feedback visual no frontend.
 *
 * 3. RATE LIMITING / ACCOUNT LOCKOUT:
 *    - Após 5 tentativas falhadas: conta bloqueada por 15 minutos.
 *    - Previne ataques de força bruta online.
 *    - Reset automático após período de lockout.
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

import bcrypt from "bcrypt";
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
  return Math.min(LOCKOUT_MAX_MS, LOCKOUT_BASE_MS * 2 ** (failedAttempts - MAX_LOGIN_ATTEMPTS));
}

/**
 * Mensagem ÚNICA para qualquer falha de login (e-mail inexistente, senha
 * errada ou conta bloqueada). Mensagens diferentes permitiriam descobrir
 * quais e-mails estão cadastrados (CWE-203).
 */
export const LOGIN_FAILED_MSG =
  "E-mail ou senha incorretos. Após várias tentativas seguidas, aguarde alguns minutos antes de tentar de novo.";

/** Hash fictício para igualar o tempo de resposta quando o usuário não existe. */
const DUMMY_HASH = bcrypt.hashSync("dummy_password_for_constant_timing", BCRYPT_ROUNDS);

/**
 * Lista de senhas comuns que devem ser rejeitadas.
 * Baseada nas senhas mais vazadas segundo relatórios HaveIBeenPwned.
 * Em produção, esta lista deve ser expandida para pelo menos 10.000 entradas
 * ou substituída por verificação via API HaveIBeenPwned (k-anonymity model).
 */
const COMMON_PASSWORDS = new Set([
  "password", "12345678", "123456789", "1234567890", "qwerty123",
  "abc12345", "password1", "iloveyou", "sunshine1", "princess1",
  "admin123", "welcome1", "monkey123", "dragon12", "master12",
  "qwerty12", "login123", "abc123456", "starwars1", "trustno1",
  "letmein1", "baseball", "football", "superman1", "batman123",
  "shadow12", "michael1", "jessica1", "charlie1", "donald123",
]);

// ─── Tipos Exportados ────────────────────────────────────────────────────────

/** Resultado da validação de força de senha. */
export interface PasswordValidation {
  /** true se a senha atende a todos os critérios obrigatórios. */
  isValid: boolean;
  /**
   * Pontuação de 0 a 5.
   * 0-1: Muito fraca | 2: Fraca | 3: Média | 4: Forte | 5: Muito forte
   */
  score: number;
  /** Lista de erros descritivos para exibição ao utilizador. */
  errors: string[];
  /** Rótulo textual correspondente ao score. */
  label: "Muito fraca" | "Fraca" | "Média" | "Forte" | "Muito forte";
}

/** Resultado de operações de autenticação (login/registro). */
export interface AuthResult {
  success: boolean;
  /** Linha completa do usuário — uso interno. Converter com toSelfUser() antes de responder. */
  user?: User;
  /** Mensagem de erro genérica (nunca revela detalhes internos). */
  error?: string;
}

// ─── Validação de Força de Senha ─────────────────────────────────────────────

/**
 * Valida a força da senha seguindo critérios OWASP e NIST SP 800-63B.
 *
 * Critérios obrigatórios (cada ausência gera um erro):
 * - Mínimo 8 caracteres
 * - Pelo menos 1 letra maiúscula (A-Z)
 * - Pelo menos 1 letra minúscula (a-z)
 * - Pelo menos 1 dígito numérico (0-9)
 * - Pelo menos 1 caractere especial (!@#$%^&*...)
 *
 * Critérios de qualidade (penalizam o score sem bloquear):
 * - Senhas comuns conhecidas
 * - Sequências de caracteres repetidos (aaa, 111)
 *
 * @param password - Senha em texto puro a ser validada
 * @returns PasswordValidation com isValid, score (0-5), errors e label
 */
export function validatePasswordStrength(password: string): PasswordValidation {
  const errors: string[] = [];
  let score = 0;

  // ── Critério 1: Comprimento mínimo (NIST SP 800-63B §5.1.1) ──
  if (password.length < 8) {
    errors.push("A senha deve ter pelo menos 8 caracteres");
  } else {
    score += 1;
    // Bônus por comprimento estendido (>=12 chars)
    if (password.length >= 12) score += 1;
  }

  // ── Critério 2: Letra maiúscula ──
  if (!/[A-Z]/.test(password)) {
    errors.push("A senha deve conter pelo menos uma letra maiúscula (A-Z)");
  } else {
    score += 1;
  }

  // ── Critério 3: Letra minúscula ──
  if (!/[a-z]/.test(password)) {
    errors.push("A senha deve conter pelo menos uma letra minúscula (a-z)");
  } else {
    score += 1;
  }

  // ── Critério 4: Dígito numérico ──
  if (!/[0-9]/.test(password)) {
    errors.push("A senha deve conter pelo menos um número (0-9)");
  } else {
    score += 1;
  }

  // ── Critério 5: Caractere especial ──
  if (!/[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?`~]/.test(password)) {
    errors.push("A senha deve conter pelo menos um caractere especial (!@#$%^&*...)");
  } else {
    score += 1;
  }

  // ── Penalidade: Senha comum conhecida ──
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push("Esta senha é muito comum e facilmente adivinhável. Escolha uma senha mais segura");
    score = Math.max(0, score - 2);
  }

  // ── Penalidade: Sequências repetidas (aaa, 111, ...) ──
  if (/(.)\1{2,}/.test(password)) {
    errors.push("Evite caracteres repetidos consecutivos (ex.: aaa, 111)");
    score = Math.max(0, score - 1);
  }

  // ── Normalizar score para intervalo [0, 5] ──
  const finalScore = Math.min(5, Math.max(0, score));

  const scoreLabels: PasswordValidation["label"][] = [
    "Muito fraca",  // 0
    "Muito fraca",  // 1
    "Fraca",        // 2
    "Média",        // 3
    "Forte",        // 4
    "Muito forte",  // 5
  ];

  return {
    isValid: errors.length === 0,
    score: finalScore,
    errors,
    label: scoreLabels[finalScore] ?? "Muito fraca",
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
 * IMPORTANTE: A senha em texto puro NUNCA deve ser persistida ou registada em logs.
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
 * @param password - Senha em texto puro fornecida pelo utilizador
 * @param hash - Hash bcrypt armazenado no banco de dados
 * @returns true se a senha corresponde ao hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ─── Registro de Utilizador ──────────────────────────────────────────────────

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
  name: string,
  birthDate?: string
): Promise<AuthResult> {
  const db = await getDb();
  if (!db) {
    return { success: false, error: "Serviço temporariamente indisponível. Tente novamente em instantes." };
  }

  const validation = validatePasswordStrength(password);
  if (!validation.isValid) {
    return { success: false, error: validation.errors[0] ?? "Senha não atende aos requisitos de segurança" };
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail)).limit(1);
    if (existing.length > 0) {
      return {
        success: false,
        error: "Não foi possível concluir o cadastro. Verifique os dados informados ou faça login.",
      };
    }
  } catch (dbError) {
    console.error("[Auth] Database error during registration check:", dbError);
    return { success: false, error: "Erro interno. Tente novamente mais tarde." };
  }

  let passwordHash: string;
  try {
    passwordHash = await hashPassword(password);
  } catch (hashError) {
    console.error("[Auth] Hash generation failed:", hashError);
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
      birthDate: birthDate ?? null,
      lastSignedIn: new Date().toISOString(),
    });
  } catch (insertError) {
    console.error("[Auth] User insert failed:", insertError);
    return { success: false, error: "Erro ao criar conta. Tente novamente." };
  }

  const [newUser] = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  if (!newUser) {
    return { success: false, error: "Erro interno ao finalizar criação de conta." };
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
export async function loginUser(email: string, password: string): Promise<AuthResult> {
  const db = await getDb();
  if (!db) {
    return { success: false, error: "Serviço temporariamente indisponível. Tente novamente em instantes." };
  }

  let user: User | undefined;
  try {
    const result = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
    user = result[0];
  } catch (dbError) {
    console.error("[Auth] Database error during login:", dbError);
    return { success: false, error: "Erro interno. Tente novamente mais tarde." };
  }

  if (!user || !user.passwordHash) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { success: false, error: LOGIN_FAILED_MSG };
  }

  let isValid: boolean;
  try {
    isValid = await verifyPassword(password, user.passwordHash);
  } catch (compareError) {
    console.error("[Auth] Password verification error:", compareError);
    return { success: false, error: "Erro interno ao verificar credenciais." };
  }

  const now = new Date();
  const isLocked = user.lockedUntil instanceof Date && user.lockedUntil > now;
  if (isLocked) {
    return { success: false, error: LOGIN_FAILED_MSG };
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
      console.error("[Auth] Failed to update failed attempts:", updateError);
    }
    if (lockMs > 0) console.warn(`[Auth] Conta ${user.id} bloqueada por ${lockMs / 60000} min`);
    return { success: false, error: LOGIN_FAILED_MSG };
  }

  try {
    await db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null, lastFailedLogin: null, lastSignedIn: now.toISOString() })
      .where(eq(users.id, user.id));
  } catch (updateError) {
    console.error("[Auth] Failed to reset login counters:", updateError);
  }

  return { success: true, user };
}
