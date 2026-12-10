/**
 * Achados da auditoria de segurança (dez/2026): perfis de terceiros, cache das
 * respostas da API e forma canônica dos links de comprovação.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { projectMembers, projects } from "../drizzle/schema";
import { evidenceUrl } from "./api/_shared";
import {
  callerFor,
  createUser,
  setupTestDb,
  teardownTestDb,
} from "./test/harness";

let db: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  db = await setupTestDb();
});
afterAll(teardownTestDb);

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (e) {
    if (e instanceof TRPCError) return e.code;
    throw e;
  }
};

describe("perfil de terceiros", () => {
  it("aluno sem projeto em comum não consegue ler (nem enumerar) outro aluno", async () => {
    const curioso = await createUser("aluno");
    const alvo = await createUser("aluno");
    const c = await callerFor(curioso);
    expect(await code(c.profile.get({ userId: alvo.id }))).toBe("NOT_FOUND");
    // Mesma resposta de um ID inexistente: não dá para saber quem existe.
    expect(await code(c.profile.get({ userId: 9_999_999 }))).toBe("NOT_FOUND");
  });

  it("colegas de projeto, docentes e equipe se veem", async () => {
    const prof = await createUser("professor");
    const a = await createUser("aluno");
    const b = await createUser("aluno");
    const [p] = await db
      .insert(projects)
      .values({
        title: "Projeto comum",
        description: "Projeto usado no teste de visibilidade de perfis.",
        thematicArea: "IoT",
        ownerId: prof.id,
        startDate: "2026-01-01",
        approvalStatus: "aprovado",
      })
      .returning();
    await db.insert(projectMembers).values([
      { projectId: p.id, userId: a.id },
      { projectId: p.id, userId: b.id },
    ]);
    const ca = await callerFor(a);
    expect((await ca.profile.get({ userId: b.id })).isSelf).toBe(false);
    // Aluno vê o perfil do professor responsável (e de qualquer docente).
    expect((await ca.profile.get({ userId: prof.id })).user.id).toBe(prof.id);
    // Professor vê o aluno, mas nunca e-mail ou nascimento.
    const visto = await (await callerFor(prof)).profile.get({ userId: a.id });
    expect(visto.user).not.toHaveProperty("email");
    expect(visto.user).not.toHaveProperty("birthDate");
  });
});

describe("respostas da API não são guardadas em cache", () => {
  it("envia Cache-Control: no-store em /api", async () => {
    const { createApp } = await import("./_core/app");
    const { server } = await createApp();
    await new Promise<void>(r => server.listen(0, r));
    const { port } = server.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${port}/api/trpc/auth.me`);
    server.close();
    expect(res.headers.get("cache-control")).toContain("no-store");
  });
});

describe("links de comprovação", () => {
  it("são gravados na forma canônica, sem aspas nem marcação", () => {
    const v = evidenceUrl.parse(
      'https://evil.example/"><img src=x onerror=alert(1)>'
    );
    expect(v).toBe(
      "https://evil.example/%22%3E%3Cimg%20src=x%20onerror=alert(1)%3E"
    );
    expect(v).not.toMatch(/["<> ]/);
    expect(evidenceUrl.parse("")).toBeNull();
    expect(evidenceUrl.parse("https://exemplo.org/a")).toBe(
      "https://exemplo.org/a"
    );
  });
});
