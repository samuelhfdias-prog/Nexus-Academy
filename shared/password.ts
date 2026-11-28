/**
 * Política de senhas — alinhada ao NIST SP 800-63B (rev. 4).
 *
 * - Comprimento é o que mais importa: mínimo de 12 caracteres e máximo de 128.
 * - NÃO exige "maiúscula + número + símbolo". Essas regras levam a senhas
 *   previsíveis ("Senha@2026") e não aumentam a segurança na prática.
 * - Recusa senhas triviais (um único caractere repetido, só números, igual ao
 *   e-mail ou ao nome).
 * - O servidor também recusa senhas comuns ou vazadas (lista de 10 mil). Essa
 *   checagem fica só no servidor para não inflar o bundle do cliente.
 *
 * Este arquivo roda no navegador (medidor de força, sem chamar a API) e no servidor.
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordLabel =
  | "Muito fraca"
  | "Fraca"
  | "Razoável"
  | "Forte"
  | "Muito forte";

export interface PasswordCheck {
  ok: boolean;
  /** 0 a 4, para o medidor visual. */
  score: 0 | 1 | 2 | 3 | 4;
  label: PasswordLabel;
  errors: string[];
}

export interface PasswordContext {
  email?: string | null;
  name?: string | null;
}

const LABELS: PasswordLabel[] = [
  "Muito fraca",
  "Fraca",
  "Razoável",
  "Forte",
  "Muito forte",
];

function charClasses(pw: string) {
  return [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(pw))
    .length;
}

export function checkPasswordPolicy(
  password: string,
  ctx: PasswordContext = {}
): PasswordCheck {
  const errors: string[] = [];
  const length = Array.from(password).length;
  const lower = password.toLowerCase();

  if (length < PASSWORD_MIN_LENGTH) {
    errors.push(
      `Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres. Uma frase com várias palavras é fácil de lembrar.`
    );
  }
  if (length > PASSWORD_MAX_LENGTH) {
    errors.push(`Use no máximo ${PASSWORD_MAX_LENGTH} caracteres.`);
  }
  if (length > 0 && new Set(Array.from(password)).size === 1) {
    errors.push("A senha não pode ser um único caractere repetido.");
  }
  if (/^\d+$/.test(password)) {
    errors.push("A senha não pode conter apenas números.");
  }

  const email = ctx.email?.trim().toLowerCase();
  if (email) {
    const localPart = email.split("@")[0];
    if (
      lower === email ||
      (localPart.length >= 4 && lower.includes(localPart))
    ) {
      errors.push("A senha não pode conter o seu e-mail.");
    }
  }
  const name = ctx.name?.trim().toLowerCase();
  if (
    name &&
    name.length >= 4 &&
    lower.replace(/\s+/g, "") === name.replace(/\s+/g, "")
  ) {
    errors.push("A senha não pode ser o seu nome.");
  }

  let score: PasswordCheck["score"];
  if (errors.length > 0 || length < PASSWORD_MIN_LENGTH)
    score = length >= 8 ? 1 : 0;
  else if (length >= 20 || (length >= 16 && charClasses(password) >= 3))
    score = 4;
  else if (length >= 16 || charClasses(password) >= 3) score = 3;
  else score = 2;

  return { ok: errors.length === 0, score, label: LABELS[score], errors };
}
