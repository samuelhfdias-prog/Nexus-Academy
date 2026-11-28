import { describe, expect, it } from "vitest";
import { loginUrlWithNext, safeNextPath } from "../const";

describe("safeNextPath (proteção contra open redirect)", () => {
  it.each(["/perfil", "/projetos/12", "/projetos?area=IoT"])(
    "aceita caminho interno %s",
    p => {
      expect(safeNextPath(p)).toBe(p);
    }
  );

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "evil.com",
    "",
    null,
    undefined,
    "/login",
    "/login?next=/x",
  ])("recusa %s e usa o padrão", p => {
    expect(safeNextPath(p as string)).toBe("/dashboard");
  });

  it("monta a URL de login com o destino codificado", () => {
    expect(loginUrlWithNext("/projetos/3?aba=x")).toBe(
      "/login?next=%2Fprojetos%2F3%3Faba%3Dx"
    );
    expect(loginUrlWithNext("/")).toBe("/login");
  });
});
