/** LGPD: aceite no cadastro, download dos próprios dados, exclusão da conta e trilha no admin. */
import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { ADMIN } from "./fixtures";
import { login, newPage } from "./helpers";

test("cadastro exige o aceite; titular baixa os dados e exclui a conta", async ({
  browser,
}) => {
  const user = {
    name: "Rita Titular",
    email: `rita.${Date.now()}@e2e.dev`,
    password: "frase longa de teste da rita",
  };
  const page = await newPage(browser);
  await page.goto("/registro");
  await page.locator("#name").fill(user.name);
  await page.locator("#email").fill(user.email);
  await page.locator("#password").fill(user.password);
  await page.locator("#confirmPassword").fill(user.password);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText("É preciso ler e aceitar")).toBeVisible();
  await expect(page).toHaveURL(/\/registro$/);

  await page.getByLabel(/Li a Política de Privacidade/).check();
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  // Quem aceitou no cadastro não vê o aviso de política.
  await expect(
    page.getByRole("region", { name: "Aviso de privacidade" })
  ).toHaveCount(0);

  await page.goto("/perfil");
  const section = page.getByRole("region", {
    name: "Privacidade e seus dados",
  });
  await expect(section).toContainText("Você declarou ciência da política");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    section.getByRole("button", { name: "Baixar meus dados (JSON)" }).click(),
  ]);
  const data = JSON.parse(fs.readFileSync((await download.path())!, "utf8"));
  expect(data.account.email).toBe(user.email);
  expect(JSON.stringify(data)).not.toContain("passwordHash");

  await section.getByRole("button", { name: "Excluir minha conta" }).click();
  const dialog = page.getByRole("dialog", { name: "Excluir minha conta" });
  const confirm = dialog.getByRole("button", {
    name: "Excluir definitivamente",
  });
  await dialog.getByLabel("Sua senha").fill(user.password);
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel("Digite EXCLUIR para confirmar").fill("excluir");
  await confirm.click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);

  // A conta não existe mais para login.
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: /^Entrar/ }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);

  // O admin vê a exclusão na trilha de auditoria (sem o e-mail).
  const admin = await newPage(browser);
  await login(admin, ADMIN.email, ADMIN.password);
  await admin.goto("/admin");
  await admin.getByRole("tab", { name: "Auditoria" }).click();
  const table = admin.getByRole("table");
  await expect(table).toContainText("Eliminou a própria conta");
  await expect(table).not.toContainText(user.email);
});

test("conta sem ciência da política vê o aviso e o dispensa", async ({
  browser,
}) => {
  const admin = await newPage(browser);
  await login(admin, ADMIN.email, ADMIN.password);
  const notice = admin.getByRole("region", { name: "Aviso de privacidade" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Li e estou ciente" }).click();
  await expect(notice).toHaveCount(0);
  await admin.reload();
  await expect(
    admin.getByRole("region", { name: "Aviso de privacidade" })
  ).toHaveCount(0);
});
