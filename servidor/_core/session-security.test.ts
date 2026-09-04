import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { describe, expect, it, vi } from "vitest";

import { COOKIE_NAME } from "@compartilhado/const";
import { createContext } from "./context";
import { ENV } from "./env";
import { sdk } from "./sdk";

describe("segurança de sessão", () => {
  it("rejeita sessão ausente, inválida ou expirada", async () => {
    await expect(sdk.verifySession(undefined)).resolves.toBeNull();
    await expect(sdk.verifySession("token-invalido")).resolves.toBeNull();

    const expiredToken = await sdk.signSession(
      { openId: "usuario-expirado", appId: ENV.appId, name: "Usuário Expirado" },
      { expiresInMs: -1_000 }
    );

    await expect(sdk.verifySession(expiredToken)).resolves.toBeNull();
  });

  it("cria contexto público quando o cookie de sessão não é válido", async () => {
    const setHeader = vi.fn();
    const ctx = await createContext({
      req: {
        headers: {
          cookie: `${COOKIE_NAME}=token-invalido`,
          "x-correlation-id": "sessao-invalida",
        },
      },
      res: { setHeader },
    } as unknown as CreateExpressContextOptions);

    expect(ctx.user).toBeNull();
    expect(ctx.correlationId).toBe("sessao-invalida");
    expect(setHeader).toHaveBeenCalledWith(
      "x-correlation-id",
      "sessao-invalida"
    );
  });
});
