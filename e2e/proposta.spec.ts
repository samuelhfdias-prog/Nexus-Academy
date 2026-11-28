/**
 * Aluno propõe um projeto → envia para revisão → professora aprova e vira
 * orientadora → projeto oficial existe e o aluno é notificado.
 */
import { expect, test, type Page } from "@playwright/test";
import { PROFESSOR } from "./fixtures";
import { login, newPage, register } from "./helpers";

test.describe.serial("proposta de projeto de aluno", () => {
  const aluno = {
    name: "Bruno Proponente",
    email: `bruno.${Date.now()}@e2e.dev`,
    password: "frase longa de teste do bruno",
  };
  const titulo = `Compostagem inteligente ${Date.now()}`;
  let alunoPage: Page;

  test("aluno cria a proposta e envia para revisão", async ({ browser }) => {
    alunoPage = await newPage(browser);
    await register(alunoPage, aluno);
    await expect(alunoPage).toHaveURL(/\/dashboard$/);

    await alunoPage.goto("/minhas-propostas");
    await alunoPage
      .getByRole("button", { name: /Nova Proposta|Criar Primeira Proposta/ })
      .first()
      .click();
    await alunoPage.locator("#title").fill(titulo);
    await alunoPage
      .locator("#description")
      .fill(
        "Sensores e app para acompanhar a compostagem do restaurante da FATEC."
      );
    await alunoPage.getByRole("combobox").first().click();
    await alunoPage.getByRole("option", { name: "Sustentabilidade" }).click();
    await alunoPage.getByRole("button", { name: "Criar Proposta" }).click();

    await expect(alunoPage.getByText(titulo)).toBeVisible();
    await alunoPage.getByRole("button", { name: "Enviar" }).first().click();
    await expect(
      alunoPage.getByText(/Aguardando|Pendente|Em revisão/i).first()
    ).toBeVisible();
  });

  test("professora aprova e vira orientadora", async ({ browser }) => {
    const prof = await newPage(browser);
    await login(prof, PROFESSOR.email, PROFESSOR.password);
    await prof.goto("/aprovacoes");
    await expect(prof.getByText(titulo)).toBeVisible();
    await prof
      .getByRole("button", { name: "Revisar Proposta" })
      .first()
      .click();
    await prof.getByRole("button", { name: "Aprovar", exact: true }).click();
    await prof.getByRole("button", { name: "Aprovar e Orientar" }).click();
    await expect(prof.getByText(titulo)).toHaveCount(0);

    await prof.goto(`/projetos?q=${encodeURIComponent("Compostagem")}`);
    await expect(prof.getByText(titulo)).toBeVisible();
  });

  test("aluno é notificado e encontra o projeto oficial", async () => {
    await alunoPage.goto("/dashboard");
    await alunoPage
      .getByRole("button", { name: /Notificações: \d+ não lida/ })
      .click();
    await alunoPage.getByText("Proposta aprovada!").click();
    await expect(alunoPage).toHaveURL(/\/projetos\/\d+$/);
    await expect(
      alunoPage.getByRole("heading", { name: titulo })
    ).toBeVisible();
    await expect(alunoPage.getByText(PROFESSOR.name).first()).toBeVisible();
  });
});
