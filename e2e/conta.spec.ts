/** Redirecionamento pós-login e redefinição de senha pelo link do admin. */
import { expect, test } from "@playwright/test";
import { ADMIN, PROFESSOR } from "./fixtures";
import { login, newPage, register } from "./helpers";

test("página protegida leva ao login e volta para ela depois", async ({
  browser,
}) => {
  const page = await newPage(browser);
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/login\?next=%2Fperfil$/);
  await page.getByLabel("Email").fill(PROFESSOR.email);
  await page.getByLabel("Senha", { exact: true }).fill(PROFESSOR.password);
  await page.getByRole("button", { name: /^Entrar/ }).click();
  await expect(page).toHaveURL(/\/perfil$/);
});

test("?next= externo é ignorado (sem open redirect)", async ({ browser }) => {
  const page = await newPage(browser);
  await page.goto("/login?next=https%3A%2F%2Fevil.example");
  await page.getByLabel("Email").fill(PROFESSOR.email);
  await page.getByLabel("Senha", { exact: true }).fill(PROFESSOR.password);
  await page.getByRole("button", { name: /^Entrar/ }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/dashboard$/);
});

test("admin gera link de redefinição; usuário troca a senha e as sessões antigas caem", async ({
  browser,
}) => {
  const user = {
    name: "Carla Esquecida",
    email: `carla.${Date.now()}@e2e.dev`,
    password: "frase original da carla",
  };
  const userPage = await newPage(browser);
  await register(userPage, user);
  await expect(userPage).toHaveURL(/\/dashboard$/);

  const admin = await newPage(browser);
  await login(admin, ADMIN.email, ADMIN.password);
  await admin.goto("/admin");
  await admin.getByRole("tab", { name: "Usuários" }).click();
  await admin
    .getByRole("button", {
      name: `Gerar link de redefinição de senha para ${user.name}`,
    })
    .click();
  const url = await admin
    .getByRole("textbox", { name: "Link de redefinição" })
    .inputValue();
  expect(url).toMatch(/\/redefinir-senha\?token=/);

  const reset = await newPage(browser);
  await reset.goto(url);
  const nova = "nova frase secreta da carla";
  await reset.locator("#new-password").fill(nova);
  await reset.locator("#confirm-password").fill(nova);
  await reset.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(
    reset.getByRole("heading", { name: "Senha alterada" })
  ).toBeVisible();

  // O mesmo link não funciona de novo
  await reset.goto(url);
  await reset.locator("#new-password").fill("outra frase qualquer aqui");
  await reset.locator("#confirm-password").fill("outra frase qualquer aqui");
  await reset.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(reset.getByRole("alert")).toContainText("inválido ou expirou");

  // A sessão aberta antes da troca foi encerrada
  await userPage.goto("/perfil");
  await expect(userPage).toHaveURL(/\/login\?next=%2Fperfil$/);
  await login(userPage, user.email, nova, "/perfil");
});
