/**
 * Acessibilidade e layout responsivo:
 * - axe-core (WCAG 2.0–2.2 AA) sem violações sérias/críticas nas telas
 *   principais, por perfil;
 * - nenhuma tela com rolagem horizontal no celular (390 px);
 * - menu mobile operável por teclado.
 */
import { expect, test, type Page } from "@playwright/test";
import { ADMIN, PROFESSOR, PROJECT_TITLE } from "./fixtures";
import { axeViolations, login, newPage, register } from "./helpers";

async function projectPath(page: Page) {
  await page.goto("/projetos?q=horta");
  const href = await page
    .getByRole("link", { name: PROJECT_TITLE })
    .getAttribute("href");
  return href!;
}

test.describe("axe-core sem violações sérias/críticas", () => {
  test("visitante", async ({ browser }) => {
    const page = await newPage(browser);
    const detail = await projectPath(page);
    for (const path of [
      "/",
      "/projetos",
      "/sobre",
      "/competencias",
      "/login",
      "/registro",
      "/esqueci-senha",
      "/privacidade",
      detail,
      "/nao-existe",
    ]) {
      await page.goto(path);
      expect(await axeViolations(page), path).toEqual([]);
    }
  });

  test("aluno", async ({ browser }) => {
    const page = await newPage(browser);
    await register(page, {
      name: "Dani Acessível",
      email: `dani.${Date.now()}@e2e.dev`,
      password: "frase longa de teste da dani",
    });
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const path of [
      "/dashboard",
      "/perfil",
      "/minhas-propostas",
      await projectPath(page),
    ]) {
      await page.goto(path);
      expect(await axeViolations(page), path).toEqual([]);
    }
  });

  test("professora", async ({ browser }) => {
    const page = await newPage(browser);
    await login(page, PROFESSOR.email, PROFESSOR.password);
    for (const path of [
      "/dashboard",
      "/aprovacoes",
      "/projetos/novo",
      await projectPath(page),
    ]) {
      await page.goto(path);
      expect(await axeViolations(page), path).toEqual([]);
    }
  });

  test("admin", async ({ browser }) => {
    const page = await newPage(browser);
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin");
    expect(await axeViolations(page), "/admin").toEqual([]);
    for (const tab of [
      "Aprovação de projetos",
      "Usuários",
      "Projetos",
      "Auditoria",
    ]) {
      await page.getByRole("tab", { name: new RegExp(tab) }).click();
      expect(await axeViolations(page), `/admin › ${tab}`).toEqual([]);
    }
  });
});

test.describe("celular (390 px)", () => {
  test("nenhuma tela rola na horizontal", async ({ browser }) => {
    const page = await newPage(browser, { mobile: true });
    const detail = await projectPath(page);
    for (const path of [
      "/",
      "/projetos",
      "/sobre",
      "/competencias",
      "/login",
      "/registro",
      "/privacidade",
      detail,
    ]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(
        overflow,
        `${path} rola ${overflow}px na horizontal`
      ).toBeLessThanOrEqual(0);
    }
  });

  test("menu mobile: fechado fica fora do Tab; abre, fecha com Esc e devolve o foco", async ({
    browser,
  }) => {
    const page = await newPage(browser, { mobile: true });
    await page.goto("/projetos");
    const toggle = page.getByRole("button", { name: "Abrir menu" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    // Com o menu fechado, nenhum link dele recebe foco pelo teclado.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const insideMenu = await page.evaluate(
        () => !!document.activeElement?.closest("#mobile-menu")
      );
      expect(insideMenu).toBe(false);
    }

    await toggle.click();
    await expect(
      page.getByRole("button", { name: "Fechar menu" }).first()
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.locator("#mobile-menu").getByRole("link", { name: "Projetos" })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Abrir menu" })
    ).toBeFocused();
  });

  test("link 'Pular para o conteúdo' é o primeiro foco e leva ao <main>", async ({
    browser,
  }) => {
    const page = await newPage(browser);
    await page.goto("/projetos");
    // Espera a rota (carregada sob demanda) renderizar antes de testar o teclado.
    await page.getByRole("heading", { name: "Projetos de PD&I" }).waitFor();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo")).toBeFocused();
  });
});
