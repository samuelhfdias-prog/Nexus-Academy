/**
 * Logs não podem carregar dados pessoais: erros do Drizzle trazem os valores
 * da consulta (e-mail, hash de senha…) na mensagem e no campo `params`.
 */
import { Writable } from "node:stream";
import pino from "pino";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, it } from "vitest";
import { safeErrSerializer, stripQueryParams } from "./_core/logger";

const SECRET_EMAIL = "vitima@exemplo.com";
const SECRET_HASH =
  "$2b$12$abcdefghijklmnopqrstuuJ6GmY0bqEo8yZcUq3Kc6Uf9oV0v5Mxa";

function capture() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      lines.push(String(chunk));
      cb();
    },
  });
  const log = pino({ serializers: { err: safeErrSerializer } }, stream);
  return { log, lines };
}

describe("privacidade dos logs", () => {
  it("remove os parâmetros da mensagem, da pilha, do campo params e da causa", () => {
    const cause = new Error(
      "SQLITE_CONSTRAINT: UNIQUE constraint failed: users.email"
    );
    const err = new DrizzleQueryError(
      'insert into "users" ("email", "passwordHash") values (?, ?)',
      [SECRET_EMAIL, SECRET_HASH],
      cause
    );
    const wrapped = new Error("Erro interno", { cause: err });
    const { log, lines } = capture();
    log.error({ err: wrapped }, "falhou");
    const out = lines.join("");
    expect(out).not.toContain(SECRET_EMAIL);
    expect(out).not.toContain(SECRET_HASH);
    // O que ajuda a investigar continua lá: o SQL sem valores e a causa.
    expect(out).toContain('insert into \\"users\\"');
    expect(out).toContain("UNIQUE constraint failed: users.email");
    expect(out).toContain("[omitidos]");
  });

  it("parâmetros com quebra de linha também somem", () => {
    expect(
      stripQueryParams("Failed query: select 1\nparams: a\nb@c.com,2")
    ).toBe("Failed query: select 1\nparams: [omitidos]");
  });

  it("mensagens comuns ficam intactas", () => {
    const { log, lines } = capture();
    log.error({ err: new Error("timeout ao conectar") }, "x");
    expect(lines.join("")).toContain("timeout ao conectar");
  });
});
