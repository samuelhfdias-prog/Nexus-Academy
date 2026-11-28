import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, E2E_PORT } from "./e2e/fixtures";

/**
 * Testes de ponta a ponta contra o BUILD DE PRODUÇÃO (rode `pnpm build` antes).
 * O servidor sobe com um banco SQLite descartável em e2e/.tmp.
 *
 * Fora do CI, se o Chromium já estiver instalado em outro caminho, defina
 * PW_CHROMIUM_PATH (ex.: /opt/pw-browsers/chromium).
 */
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  // Um worker: os fluxos compartilham o mesmo banco e os mesmos usuários.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    screenshot: "only-on-failure",
    launchOptions: { executablePath },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } },
    },
  ],
  webServer: {
    command: "tsx e2e/prepare-db.ts && node dist/index.js",
    url: `${BASE_URL}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      NODE_ENV: "production",
      PORT: String(E2E_PORT),
      DATABASE_URL: "file:e2e/.tmp/e2e.db",
      JWT_SECRET: "segredo-somente-para-testes-e2e-com-mais-de-32-bytes",
      APP_URL: BASE_URL,
      LOG_LEVEL: "warn",
      TRUST_PROXY: "1",
    },
  },
});
