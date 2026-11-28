import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { COOKIE_NAME } from "../shared/const";
import { users } from "../drizzle/schema";
import {
  createUser,
  makeCtx,
  setupTestDb,
  teardownTestDb,
  type CookieJar,
} from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

describe("auth.logout", () => {
  it("limpa o cookie de sessão com atributos seguros e revoga as sessões", async () => {
    const user = await createUser("aluno");
    const jar: CookieJar = { set: {}, cleared: [] };
    const { appRouter } = await import("./routers");
    const ctx = makeCtx(user, jar);
    const cleared: { name: string; options: Record<string, unknown> }[] = [];
    (ctx.res as unknown as { clearCookie: unknown }).clearCookie = (
      name: string,
      options: Record<string, unknown>
    ) => cleared.push({ name, options });

    const result = await appRouter.createCaller(ctx).auth.logout();

    expect(result).toEqual({ success: true });
    expect(cleared).toHaveLength(1);
    expect(cleared[0]?.name).toBe(COOKIE_NAME);
    expect(cleared[0]?.options).toMatchObject({
      maxAge: -1,
      secure: true,
      sameSite: "lax",
      httpOnly: true,
      path: "/",
    });

    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.sessionVersion).toBe((user.sessionVersion ?? 0) + 1);
  });

  it("visitante sem sessão também recebe sucesso", async () => {
    const { appRouter } = await import("./routers");
    const res = await appRouter.createCaller(makeCtx(null)).auth.logout();
    expect(res).toEqual({ success: true });
  });
});
