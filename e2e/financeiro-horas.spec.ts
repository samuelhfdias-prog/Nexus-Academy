/**
 * Horas de dedicação, comprovante em PDF com verificação pública e financeiro.
 * Três sessões: aluno, professora (responsável) e visitante.
 */
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { PROFESSOR, PROJECT_TITLE } from "./fixtures";
import { axeViolations, login, newPage, register } from "./helpers";

test.describe.serial("financeiro, horas e comprovante", () => {
  const aluno = {
    name: "Bia Horas",
    email: `bia.${Date.now()}@e2e.dev`,
    password: "frase longa de teste da bia",
  };
  let alunoPage: Page;
  let profPage: Page;
  let projectPath = "";
  let code = "";
  let hashPrefix = "";

  test("aluno entra no projeto (solicitação aprovada pela professora)", async ({
    browser,
  }) => {
    alunoPage = await newPage(browser);
    await register(alunoPage, aluno);
    await expect(alunoPage).toHaveURL(/\/dashboard$/);
    await alunoPage.goto("/projetos?q=horta");
    await alunoPage.getByText(PROJECT_TITLE).click();
    await alunoPage
      .getByRole("button", { name: "Solicitar Participação" })
      .click();
    await alunoPage.getByRole("textbox").fill("Quero registrar minhas horas.");
    await alunoPage.getByRole("button", { name: "Enviar Solicitação" }).click();
    await expect(
      alunoPage.getByText("Solicitação enviada", { exact: true })
    ).toBeVisible();

    profPage = await newPage(browser);
    await login(profPage, PROFESSOR.email, PROFESSOR.password);
    await profPage.goto("/projetos?q=horta");
    await profPage.getByText(PROJECT_TITLE).click();
    projectPath = new URL(profPage.url()).pathname;
    await profPage
      .getByRole("button", { name: "Aprovar", exact: true })
      .click();
    await expect(
      profPage.getByText("Solicitação respondida com sucesso!")
    ).toBeVisible();
  });

  test("aluno registra horas e elas ficam aguardando aprovação", async () => {
    await alunoPage.goto("/minhas-horas");
    await alunoPage.getByRole("button", { name: "Registrar horas" }).click();
    await alunoPage
      .getByRole("dialog")
      .getByLabel("Projeto")
      .selectOption({ label: PROJECT_TITLE });
    await alunoPage.getByLabel("Duração").fill("1:30");
    await expect(alunoPage.getByText("= 1h30")).toBeVisible();
    await alunoPage.getByLabel("Início (opcional)").fill("14:00");
    await expect(alunoPage.getByText("Das 14:00 às 15:30")).toBeVisible();
    await alunoPage
      .getByLabel("O que foi feito")
      .fill("Calibração dos sensores de umidade");
    // Link perigoso é recusado pelo servidor.
    await alunoPage
      .getByLabel("Link de comprovação (opcional)")
      .fill("javascript:alert(1)");
    await alunoPage.getByRole("button", { name: "Salvar" }).click();
    await expect(
      alunoPage.getByText(/link completo começando com https/).first()
    ).toBeVisible();
    await alunoPage
      .getByLabel("Link de comprovação (opcional)")
      .fill("https://example.org/fotos/calibracao");
    await alunoPage.getByRole("button", { name: "Salvar" }).click();
    await expect(
      alunoPage.getByText(/Horas registradas/).first()
    ).toBeVisible();
    await expect(alunoPage.getByText("Aguardando aprovação")).toBeVisible();
    await expect(alunoPage.getByText("14:00–15:30")).toBeVisible();
    await expect(
      alunoPage.getByRole("link", { name: /Comprovação/ })
    ).toHaveAttribute("href", "https://example.org/fotos/calibracao");

    // Sem horas aprovadas ainda, o comprovante não conta nada.
    await expect(
      alunoPage.getByText("Nenhuma hora aprovada neste filtro ainda.")
    ).toBeVisible();
  });

  test("duração inválida e 16h/dia são recusadas", async () => {
    await alunoPage.getByRole("button", { name: "Registrar horas" }).click();
    await alunoPage
      .getByRole("dialog")
      .getByLabel("Projeto")
      .selectOption({ label: PROJECT_TITLE });
    await alunoPage.getByLabel("Duração").fill("abc");
    await expect(alunoPage.getByText("Formato inválido")).toBeVisible();
    await alunoPage.getByLabel("Duração").fill("16h");
    await alunoPage
      .getByLabel("O que foi feito")
      .fill("Tentando passar do teto");
    await alunoPage.getByRole("button", { name: "Salvar" }).click();
    await expect(alunoPage.getByText(/Limite de 16h por dia/)).toBeVisible();
    await alunoPage.getByRole("button", { name: "Cancelar" }).click();
  });

  test("aluno encontra Minhas Horas no dashboard e a professora vê o alerta de pendências", async () => {
    await alunoPage.goto("/dashboard");
    await alunoPage
      .getByRole("link", { name: /Minhas Horas/ })
      .first()
      .click();
    await expect(alunoPage).toHaveURL(/\/minhas-horas$/);

    await profPage.goto("/dashboard");
    await expect(
      profPage.getByText(/registro\(?s?\)? de horas aguardando aprovação/)
    ).toBeVisible();
    await profPage.goto(projectPath);
    await expect(
      profPage.getByRole("link", { name: /Horas da equipe · 1 para aprovar/ })
    ).toBeVisible();
  });

  test("responsável aprova as horas", async () => {
    await profPage.goto(`${projectPath}/horas`);
    await expect(profPage.getByText("Bia Horas")).toBeVisible();
    // O responsável confere horário e comprovação antes de aprovar.
    await expect(profPage.getByText("14:00–15:30")).toBeVisible();
    const link = profPage.getByRole("link", { name: /Comprovação/ });
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("target", "_blank");
    await profPage.getByRole("button", { name: "Aprovar" }).first().click();
    await expect(profPage.getByText("Registro revisado.")).toBeVisible();
  });

  test("aluno baixa o PDF; o arquivo é um PDF e traz o código", async () => {
    await alunoPage.goto("/minhas-horas");
    await expect(alunoPage.getByText("1h30").first()).toBeVisible();
    const [download] = await Promise.all([
      alunoPage.waitForEvent("download"),
      alunoPage.getByRole("button", { name: "Gerar e baixar PDF" }).click(),
    ]);
    const m = download
      .suggestedFilename()
      .match(/(NX-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})\.pdf$/);
    expect(m, download.suggestedFilename()).not.toBeNull();
    code = m![1];
    const file = await download.path();
    const bytes = fs.readFileSync(file);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(3000);
    await expect(alunoPage.getByText(code, { exact: true })).toBeVisible();
  });

  test("visitante verifica o comprovante pelo código, sem login", async ({
    browser,
  }) => {
    const visitor = await newPage(browser);
    await visitor.goto(`/verificar/${code}`);
    await expect(
      visitor.getByRole("status").getByText("Comprovante autêntico")
    ).toBeVisible();
    await expect(visitor.getByText("Bia Horas")).toBeVisible();
    await expect(visitor.getByText("1h30").first()).toBeVisible();
    await visitor.getByText(/Ver os 1 registro/).click();
    await expect(visitor.getByText(/14:00–15:30/)).toBeVisible();
    await expect(
      visitor.getByText(/Aprovado por Professora E2E/)
    ).toBeVisible();
    // Nenhum dado de contato do aluno aparece.
    await expect(visitor.getByText(aluno.email)).toHaveCount(0);
    hashPrefix = (await visitor.locator("code").last().innerText()).slice(
      0,
      16
    );

    await visitor.goto(`/verificar/${code}?h=${hashPrefix}`);
    await expect(
      visitor.getByText(/o PDF confere com o original/)
    ).toBeVisible();

    await visitor.goto(`/verificar/${code}?h=deadbeefdeadbeef`);
    await expect(
      visitor.getByText("O PDF em mãos NÃO corresponde ao emitido")
    ).toBeVisible();

    await visitor.goto("/verificar/NX-AAAA-BBBB-CCCC");
    await expect(visitor.getByText("Comprovante não encontrado")).toBeVisible();
  });

  test("aluno revoga e a verificação passa a indicar", async ({ browser }) => {
    await alunoPage.goto("/minhas-horas");
    alunoPage.once("dialog", d => d.accept());
    await alunoPage.getByRole("button", { name: `Revogar ${code}` }).click();
    await expect(alunoPage.getByText("Comprovante revogado.")).toBeVisible();
    const visitor = await newPage(browser);
    await visitor.goto(`/verificar/${code}`);
    await expect(
      visitor.getByText("Comprovante revogado").first()
    ).toBeVisible();
  });

  test("financeiro: responsável define orçamento, lança gasto e exporta CSV", async () => {
    await profPage.goto(`${projectPath}/financeiro`);
    await profPage.getByRole("button", { name: "Definir orçamento" }).click();
    await profPage.getByLabel(/Orçamento \(R\$\)/).fill("1.000,00");
    await profPage.getByRole("button", { name: "Salvar" }).click();
    await expect(profPage.getByText("Orçamento atualizado.")).toBeVisible();

    await profPage.getByRole("button", { name: "Novo gasto" }).click();
    await profPage.getByLabel("Valor (R$)").fill("250,50");
    await profPage.getByLabel("Descrição").fill("Sensores de umidade");
    await profPage.getByLabel("Nº da nota fiscal / recibo").fill("NF 4512");
    await profPage
      .getByLabel("Link do comprovante")
      .fill("https://example.org/nf-4512.pdf");
    await profPage.getByRole("button", { name: "Salvar" }).click();
    await expect(profPage.getByText("Gasto salvo.")).toBeVisible();
    await expect(profPage.getByText("R$ 250,50").first()).toBeVisible();
    await expect(profPage.getByText("R$ 749,50")).toBeVisible(); // saldo

    const [dl] = await Promise.all([
      profPage.waitForEvent("download"),
      profPage.getByRole("button", { name: "CSV" }).click(),
    ]);
    const csv = fs.readFileSync((await dl.path())!, "utf8");
    expect(csv).toContain("Sensores de umidade");
    expect(csv).toContain("250,50");
    expect(csv).toContain("NF 4512");
    await expect(profPage.getByText("Doc.: NF 4512")).toBeVisible();

    const [pdf] = await Promise.all([
      profPage.waitForEvent("download"),
      profPage.getByRole("button", { name: "Relatório PDF" }).click(),
    ]);
    expect(pdf.suggestedFilename()).toMatch(
      /^relatorio-financeiro-projeto-\d+-\d{4}-\d{2}-\d{2}\.pdf$/
    );
    const bytes = fs.readFileSync((await pdf.path())!);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(4000);
  });

  test("indicadores: professora vê alertas e exporta; aluno não acessa", async () => {
    await profPage.goto("/dashboard");
    await profPage.getByRole("link", { name: /Indicadores e alertas/ }).click();
    await expect(profPage).toHaveURL(/\/indicadores$/);
    await expect(
      profPage.getByRole("heading", { name: "Indicadores", level: 1 })
    ).toBeVisible();
    await expect(
      profPage.getByText("Os projetos que você coordena")
    ).toBeVisible();
    await expect(profPage.getByText("Horas aprovadas").first()).toBeVisible();
    await expect(
      profPage.getByRole("heading", { name: "Alertas automáticos" })
    ).toBeVisible();
    await expect(profPage.getByText(PROJECT_TITLE).first()).toBeVisible();
    const [dl] = await Promise.all([
      profPage.waitForEvent("download"),
      profPage.getByRole("button", { name: "Exportar CSV" }).click(),
    ]);
    const csv = fs.readFileSync((await dl.path())!, "utf8");
    expect(csv).toContain(PROJECT_TITLE);
    expect(csv).toContain("Execução (%)");

    await alunoPage.goto("/indicadores");
    await expect(
      alunoPage.getByRole("heading", { name: "Alertas automáticos" })
    ).toHaveCount(0);
  });

  test("recomendações: aluno sem competências é orientado; professora vê o painel do projeto", async () => {
    await alunoPage.goto("/dashboard");
    await expect(
      alunoPage.getByRole("heading", {
        name: "Projetos recomendados para você",
      })
    ).toBeVisible();
    await expect(
      alunoPage.getByText(
        "Cadastre suas competências para receber recomendações."
      )
    ).toBeVisible();
    await profPage.goto(projectPath);
    await expect(
      profPage.getByRole("heading", {
        name: "Alunos com perfil para este projeto",
      })
    ).toBeVisible();
  });

  test("aluno (membro) não acessa financeiro nem revisão de horas", async () => {
    await alunoPage.goto(`${projectPath}/financeiro`);
    await expect(alunoPage.getByText("Acesso restrito")).toBeVisible();
    await expect(alunoPage.getByText("R$ 250,50")).toHaveCount(0);
    await alunoPage.goto(`${projectPath}/horas`);
    await expect(alunoPage.getByText(/Acesso restrito/)).toBeVisible();
  });

  test("quadro kanban: professora cria tarefa e move pelo seletor acessível", async () => {
    await profPage.goto(projectPath);
    await profPage.getByRole("button", { name: "Nova Tarefa" }).click();
    await profPage.getByLabel("Título da Tarefa").fill("Calibrar sensores");
    await profPage.getByRole("button", { name: "Criar Tarefa" }).click();
    await expect(
      profPage.getByText("Tarefa criada com sucesso!")
    ).toBeVisible();

    await profPage.getByRole("button", { name: "Quadro" }).click();
    const card = profPage.getByText("Calibrar sensores").locator("..");
    await expect(card.getByLabel(/Mover tarefa Calibrar sensores/)).toHaveValue(
      "pendente"
    );

    // Move sem arrastar: o <select> é a via acessível por teclado/leitor de tela.
    await card
      .getByLabel(/Mover tarefa Calibrar sensores/)
      .selectOption("em_andamento");
    await expect(profPage.getByText("EM ANDAMENTO").first()).toBeVisible();

    await profPage.getByRole("button", { name: "Lista" }).click();
    await expect(
      profPage
        .getByText("Calibrar sensores")
        .locator("..")
        .getByText("EM ANDAMENTO")
    ).toBeVisible();
  });

  test("acessibilidade (axe) das telas novas", async ({ browser }) => {
    for (const path of ["/minhas-horas", "/dashboard", projectPath]) {
      await alunoPage.goto(path);
      expect(await axeViolations(alunoPage), path).toEqual([]);
    }
    for (const path of [
      "/dashboard",
      "/indicadores",
      projectPath,
      `${projectPath}/financeiro`,
      `${projectPath}/horas`,
    ]) {
      await profPage.goto(path);
      expect(await axeViolations(profPage), path).toEqual([]);
    }
    await profPage.goto(projectPath);
    await profPage.getByRole("button", { name: "Quadro" }).click();
    expect(await axeViolations(profPage), `${projectPath} (quadro)`).toEqual(
      []
    );
    const visitor = await newPage(browser);
    await visitor.goto(`/verificar/${code}`);
    expect(await axeViolations(visitor), "/verificar").toEqual([]);
  });

  test("celular: indicadores e financeiro não rolam na horizontal", async ({
    browser,
  }) => {
    const page = await newPage(browser, { mobile: true });
    await login(page, PROFESSOR.email, PROFESSOR.password);
    for (const path of ["/indicadores", `${projectPath}/financeiro`]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `${path} rola ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });
});
