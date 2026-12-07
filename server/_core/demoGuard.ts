/**
 * Proteções da DEMO PÚBLICA (DEMO_PUBLIC=1: a senha das contas demo, inclusive
 * a de administrador, aparece no site).
 *
 * Risco tratado: qualquer visitante pode entrar como admin/professora. Sem isto,
 * veria e-mail e nascimento de quem se cadastrou para testar, e poderia gerar
 * link de redefinição de senha ou mudar o papel dessas pessoas.
 */
import { DEMO_EMAIL_DOMAIN } from "@shared/demo";

export function isPublicDemo(): boolean {
  return process.env.DEMO_PUBLIC === "1";
}

export function isDemoAccountEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);
}

/** "fulano@gmail.com" → "f•••@g•••". */
export function maskEmail(email: string): string {
  const [user, domain = ""] = email.split("@");
  return `${user.slice(0, 1)}•••@${domain.slice(0, 1)}•••`;
}

/**
 * Mascara, recursivamente, e-mails de contas que não são da demo (exceto o do
 * próprio usuário) e oculta a data de nascimento delas.
 */
export function maskForeignPersonalData<T>(value: T, selfEmail?: string): T {
  const seen = new WeakSet<object>();
  const self = selfEmail?.toLowerCase();
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== "object" || v instanceof Date) return v;
    if (seen.has(v)) return v;
    seen.add(v);
    const obj = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    const email = typeof obj.email === "string" ? obj.email : null;
    const foreign =
      email !== null &&
      email.toLowerCase() !== self &&
      !isDemoAccountEmail(email);
    for (const [k, child] of Object.entries(obj)) {
      if (foreign && k === "email") out[k] = maskEmail(email!);
      else if (foreign && k === "birthDate") out[k] = null;
      else out[k] = walk(child);
    }
    return out;
  };
  return walk(value) as T;
}
