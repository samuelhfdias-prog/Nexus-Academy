import fs from "node:fs";
import path from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { BASE_URL } from "./fixtures";

/**
 * Faz login. Se a página já estiver em /login (ex.: com ?next=), usa o
 * formulário atual para preservar o destino.
 */
export async function login(
  page: Page,
  email: string,
  password: string,
  expectPath = "/dashboard"
) {
  if (!new URL(page.url(), "http://x").pathname.startsWith("/login"))
    await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: /^Entrar/ }).click();
  await expect(page).toHaveURL(
    new RegExp(`${expectPath.replace(/[/?]/g, "\\$&")}$`)
  );
}

export async function register(
  page: Page,
  user: { name: string; email: string; password: string }
) {
  await page.goto("/registro");
  await page.locator("#name").fill(user.name);
  await page.locator("#email").fill(user.email);
  await page.locator("#password").fill(user.password);
  await page.locator("#confirmPassword").fill(user.password);
  const terms = page.locator('input[type="checkbox"]');
  if (await terms.count()) await terms.first().check();
  await page.locator('button[type="submit"]').click();
}

let ipCounter = 0;

/** Contexto novo (sessão isolada). bypassCSP só para injetar o axe-core. */
export async function newPage(
  browser: Browser,
  opts: { mobile?: boolean } = {}
) {
  const ctx = await browser.newContext({
    baseURL: BASE_URL,
    bypassCSP: true,
    locale: "pt-BR",
    // Sem transições: o axe mede cores no estado final, não no meio de uma animação.
    reducedMotion: "reduce",
    // Cada sessão "vem" de um IP diferente (servidor com TRUST_PROXY=1), como
    // usuários reais atrás de proxy. Evita esbarrar no rate limit por IP sem afrouxá-lo.
    extraHTTPHeaders: { "X-Forwarded-For": `198.51.100.${++ipCounter % 250}` },
    ...(opts.mobile
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
        }
      : {}),
  });
  return ctx.newPage();
}

const AXE_SOURCE = fs.readFileSync(
  path.resolve(import.meta.dirname, "../node_modules/axe-core/axe.min.js"),
  "utf8"
);

/** Violações sérias/críticas de WCAG 2.0–2.2 AA na página atual. */
export async function axeViolations(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.addScriptTag({ content: AXE_SOURCE });
  const result = await page.evaluate(async () => {
    // @ts-expect-error — axe é injetado acima
    const r = await window.axe.run(document, {
      runOnly: [
        "wcag2a",
        "wcag2aa",
        "wcag21a",
        "wcag21aa",
        "wcag22aa",
        "best-practice",
      ],
    });
    // Sérias/críticas sempre reprovam; da trilha best-practice exigimos só a
    // estrutura (ordem de títulos e landmarks), que não deve regredir.
    const ESTRUTURA = ["heading-order", "region", "page-has-heading-one"];
    return r.violations
      .filter(
        (v: { id: string; impact: string }) =>
          v.impact === "serious" ||
          v.impact === "critical" ||
          ESTRUTURA.includes(v.id)
      )
      .map(
        (v: { id: string; nodes: { target: string[] }[] }) =>
          `${v.id}: ${v.nodes
            .map(n => n.target.join(" "))
            .slice(0, 3)
            .join(" | ")}`
      );
  });
  return result as string[];
}
