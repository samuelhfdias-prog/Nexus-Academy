import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

async function carregarAmbiente(env: NodeJS.ProcessEnv) {
  vi.resetModules();
  process.env = { ...originalEnv, ...env };
  return import("./env");
}

afterEach(() => {
  vi.resetModules();
  process.env = { ...originalEnv };
});

describe("ambiente do servidor", () => {
  it("permite segredo local padrão fora de produção", async () => {
    const env = { ...originalEnv, NODE_ENV: "development" };
    delete env.JWT_SECRET;

    const { ENV } = await carregarAmbiente(env);

    expect(ENV.cookieSecret).toBe("default_local_secret_for_dev_only");
    expect(ENV.isProduction).toBe(false);
  });

  it("bloqueia produção sem JWT_SECRET", async () => {
    const env = { ...originalEnv, NODE_ENV: "production" };
    delete env.JWT_SECRET;

    await expect(carregarAmbiente(env)).rejects.toThrow(
      "JWT_SECRET é obrigatório em produção"
    );
  });

  it("bloqueia produção com JWT_SECRET curto", async () => {
    await expect(
      carregarAmbiente({
        NODE_ENV: "production",
        JWT_SECRET: "curto",
      })
    ).rejects.toThrow("pelo menos 32 caracteres");
  });

  it("aceita produção com JWT_SECRET forte", async () => {
    const { ENV } = await carregarAmbiente({
      NODE_ENV: "production",
      JWT_SECRET: "segredo-com-mais-de-32-caracteres",
    });

    expect(ENV.cookieSecret).toBe("segredo-com-mais-de-32-caracteres");
    expect(ENV.isProduction).toBe(true);
  });
});
