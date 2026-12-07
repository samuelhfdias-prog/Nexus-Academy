/** Regressões da auditoria do deploy (demo pública, escala multi-instância). */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import {
  setupTestDb,
  teardownTestDb,
  callerFor,
  createUser,
} from "./test/harness";
import { consume, hitDb, rateLimitStore } from "./_core/rateLimit";
import { isLocalDatabase } from "./db/client";
import { maskEmail, maskForeignPersonalData } from "./_core/demoGuard";

beforeAll(async () => {
  await setupTestDb();
});
afterAll(teardownTestDb);
afterEach(() => {
  delete process.env.DEMO_PUBLIC;
  delete process.env.RATE_LIMIT_STORE;
});

describe("profile.update", () => {
  it("só com campos desconhecidos não gera erro 500", async () => {
    const u = await createUser("aluno");
    const caller = await callerFor(u);
    await expect(
      caller.profile.update({ avatarUrl: "javascript:alert(1)" } as never)
    ).resolves.toEqual({ success: true });
  });
});

describe("rate limit no banco (multi-instância)", () => {
  it("permite até o máximo e bloqueia depois, dentro da janela", async () => {
    const key = `t:${Math.random()}`;
    const now = 1_000_000;
    const results = [];
    for (let i = 0; i < 4; i++)
      results.push(await hitDb(key, 3, 60_000, now + i));
    expect(results).toEqual([true, true, true, false]);
  });

  it("reinicia a contagem quando a janela vence", async () => {
    const key = `t:${Math.random()}`;
    for (let i = 0; i < 3; i++) await hitDb(key, 3, 1_000, 5_000);
    expect(await hitDb(key, 3, 1_000, 5_500)).toBe(false);
    expect(await hitDb(key, 3, 1_000, 6_001)).toBe(true);
  });

  it("chamadas concorrentes contam corretamente (upsert atômico)", async () => {
    const key = `t:${Math.random()}`;
    const res = await Promise.all(
      Array.from({ length: 20 }, () => hitDb(key, 5, 60_000))
    );
    expect(res.filter(Boolean)).toHaveLength(5);
  });

  it("escolhe memória com SQLite local e banco quando forçado/remoto", async () => {
    expect(rateLimitStore()).toBe("memory");
    process.env.RATE_LIMIT_STORE = "db";
    expect(rateLimitStore()).toBe("db");
    const key = `t:${Math.random()}`;
    expect(await consume(key, 1, 60_000)).toBe(true);
    expect(await consume(key, 1, 60_000)).toBe(false);
    expect(isLocalDatabase("libsql://nexus-org.turso.io")).toBe(false);
    expect(isLocalDatabase("file:/tmp/x.db")).toBe(true);
  });
});

describe("demo pública: privacidade de quem se cadastra", () => {
  it("mascara e-mail e nascimento de terceiros, preserva contas demo e o próprio", () => {
    const data = {
      users: [
        { email: "maria@gmail.com", birthDate: "2000-01-01", name: "Maria" },
        { email: "aluno@demo.nexus", birthDate: null, name: "Demo" },
        { email: "eu@teste.dev", birthDate: "1999-09-09", name: "Eu" },
      ],
      when: new Date(0),
    };
    const out = maskForeignPersonalData(data, "eu@teste.dev");
    expect(out.users[0]).toEqual({
      email: maskEmail("maria@gmail.com"),
      birthDate: null,
      name: "Maria",
    });
    expect(out.users[1].email).toBe("aluno@demo.nexus");
    expect(out.users[2]).toEqual(data.users[2]);
    expect(out.when).toBeInstanceOf(Date);
    expect(maskEmail("maria@gmail.com")).toBe("m•••@g•••");
  });

  it("admin.users mascara e-mails reais só quando DEMO_PUBLIC=1", async () => {
    const admin = await createUser("admin", { email: "admin@demo.nexus" });
    const real = await createUser("aluno", { email: "pessoa.real@gmail.com" });
    const caller = await callerFor(admin);
    const find = async () =>
      (await caller.admin.users({ page: 1, limit: 100 })).data.find(
        u => u.id === real.id
      )!;
    expect((await find()).email).toBe("pessoa.real@gmail.com");
    process.env.DEMO_PUBLIC = "1";
    expect((await find()).email).toBe("p•••@g•••");
  });

  it("admin de senha pública não altera nem gera reset para contas reais", async () => {
    process.env.DEMO_PUBLIC = "1";
    const admin = await createUser("admin", {
      email: `adm${Math.random()}@demo.nexus`,
    });
    const real = await createUser("aluno", {
      email: `real${Math.random()}@gmail.com`,
    });
    const demo = await createUser("aluno", {
      email: `a${Math.random()}@demo.nexus`,
    });
    const caller = await callerFor(admin);
    for (const call of [
      () => caller.admin.updateUserRole({ userId: real.id, role: "admin" }),
      () => caller.admin.createPasswordResetLink({ userId: real.id }),
    ]) {
      const err = await call().catch(e => e);
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("FORBIDDEN");
    }
    await expect(
      caller.admin.updateUserRole({ userId: demo.id, role: "professor" })
    ).resolves.toEqual({ success: true });
  });
});
