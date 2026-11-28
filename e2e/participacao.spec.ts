/**
 * Fluxo completo de participação, com três sessões independentes:
 * aluno se cadastra e pede para participar → professora aprova →
 * aluno recebe a notificação, abre o link e já aparece como membro.
 */
import { expect, test, type Page } from "@playwright/test";
import { PROFESSOR, PROJECT_TITLE } from "./fixtures";
import { login, newPage, register } from "./helpers";

test.describe.serial("participação em projeto", () => {
  const aluno = {
    name: "Ana Participante",
    email: `ana.${Date.now()}@e2e.dev`,
    password: "frase longa de teste da ana",
  };
  let alunoPage: Page;
  let profPage: Page;

  test("aluno se cadastra com frase-senha e cai no dashboard", async ({
    browser,
  }) => {
    alunoPage = await newPage(browser);
    await register(alunoPage, { ...aluno, password: "Senha@2026!" });
    // 11 caracteres: o medidor (mesmas regras do servidor) já recusa no navegador
    await expect(alunoPage.locator("#password-help")).toContainText(
      "pelo menos 12 caracteres"
    );
    await expect(alunoPage).toHaveURL(/\/registro$/);

    await register(alunoPage, aluno);
    await expect(alunoPage).toHaveURL(/\/dashboard$/);
    await expect(
      alunoPage.getByRole("heading", { name: aluno.name })
    ).toBeVisible();
  });

  test("busca na listagem fica na URL e leva ao projeto", async () => {
    await alunoPage.goto("/projetos");
    await alunoPage.getByLabel("Buscar projetos").fill("horta");
    await expect(alunoPage).toHaveURL(/\/projetos\?q=horta$/);
    await alunoPage.getByText(PROJECT_TITLE).click();
    await expect(alunoPage).toHaveTitle(`${PROJECT_TITLE} · Nexus Academic`);
  });

  test("aluno solicita participação e o botão mostra o estado pendente", async () => {
    await alunoPage
      .getByRole("button", { name: "Solicitar Participação" })
      .click();
    await alunoPage
      .getByRole("textbox")
      .fill("Tenho experiência com Arduino e quero ajudar.");
    await alunoPage.getByRole("button", { name: "Enviar Solicitação" }).click();
    await expect(
      alunoPage.getByText("Solicitação enviada", { exact: true })
    ).toBeVisible();
    await expect(
      alunoPage.getByRole("button", { name: "Solicitar Participação" })
    ).toHaveCount(0);
  });

  test("professora aprova a solicitação", async ({ browser }) => {
    profPage = await newPage(browser);
    await login(profPage, PROFESSOR.email, PROFESSOR.password);
    await profPage.goto("/projetos?q=horta");
    await profPage.getByText(PROJECT_TITLE).click();
    await expect(profPage.getByText(aluno.name)).toBeVisible();
    await profPage
      .getByRole("button", { name: "Aprovar", exact: true })
      .click();
    await expect(
      profPage.getByText("Solicitação respondida com sucesso!")
    ).toBeVisible();
    await expect(profPage.getByText("Vagas preenchidas")).toBeVisible();
  });

  test("aluno recebe a notificação, abre o link e já é membro", async () => {
    await alunoPage.goto("/dashboard");
    const bell = alunoPage.getByRole("button", {
      name: /Notificações: 1 não lida/,
    });
    await expect(bell).toBeVisible();
    await bell.click();
    await alunoPage.getByText("Solicitação Aprovada").click();
    await expect(alunoPage).toHaveURL(/\/projetos\/\d+$/);
    await expect(
      alunoPage.getByText("Você é membro deste projeto")
    ).toBeVisible();
    await expect(
      alunoPage.getByRole("button", { name: "Notificações" })
    ).toBeVisible();
  });
});
