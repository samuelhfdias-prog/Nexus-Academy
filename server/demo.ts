/**
 * Modo demonstração (deploy serverless, ex.: Vercel).
 *
 * O banco é um arquivo SQLite em /tmp, que é EFÊMERO e POR INSTÂNCIA: some em
 * cada cold start/redeploy e não é compartilhado entre instâncias. Por isso,
 * a cada inicialização aplicamos as migrações e recriamos contas e projetos de
 * exemplo. Nada aqui é adequado para dados reais.
 *
 * Variáveis:
 *   DEMO_PASSWORD        senha das contas de demonstração (obrigatória)
 */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { THEMATIC_AREAS } from "@shared/const";
import { DEMO_EMAIL_DOMAIN } from "@shared/demo";
import {
  projectBudgets,
  projectExpenses,
  projectMembers,
  projectSkills,
  projectTasks,
  projects,
  skills,
  timeEntries,
} from "../drizzle/schema";
import type { Db } from "./db/client";
import { ensureUser, seedBaseSkills } from "./seed-core";

export async function prepareDemoDatabase(db: Db, migrationsFolder: string) {
  await migrate(db, { migrationsFolder });

  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error("[Demo] Defina DEMO_PASSWORD");
  const domain = DEMO_EMAIL_DOMAIN;

  const admin = await ensureUser(db, {
    email: `admin@${domain}`,
    password,
    name: "Administração (demo)",
    role: "admin",
  });
  const prof = await ensureUser(db, {
    email: `professora@${domain}`,
    password,
    name: "Profa. Helena Duarte (demo)",
    role: "professor",
  });
  const aluno = await ensureUser(db, {
    email: `aluno@${domain}`,
    password,
    name: "Lucas Andrade (demo)",
    role: "aluno",
  });
  await seedBaseSkills(db);

  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(projects);
  if (n > 0) return;

  const today = new Date().toISOString().slice(0, 10);
  const samples: {
    title: string;
    description: string;
    area: (typeof THEMATIC_AREAS)[number];
    skills: string[];
    approval: "aprovado" | "pendente_aprovacao";
  }[] = [
    {
      title: "Monitoramento de hortas com sensores IoT",
      description:
        "Rede de sensores de umidade e temperatura com painel web para acompanhar a horta comunitária do campus e acionar a irrigação.",
      area: "IoT",
      skills: ["Arduino/Eletrônica", "Python"],
      approval: "aprovado",
    },
    {
      title: "Previsão de evasão escolar com aprendizado de máquina",
      description:
        "Modelo preditivo usando dados anonimizados de frequência e notas para identificar estudantes em risco e apoiar a coordenação.",
      area: "Ciência de Dados",
      skills: ["Machine Learning", "Análise de Dados", "SQL"],
      approval: "aprovado",
    },
    {
      title: "Portal acessível de eventos acadêmicos",
      description:
        "Aplicação web com foco em acessibilidade (WCAG) para divulgar palestras, inscrições e certificados dos eventos da faculdade.",
      area: "Desenvolvimento Web",
      skills: ["JavaScript/TypeScript", "UI/UX Design"],
      approval: "aprovado",
    },
    {
      title: "Laboratório de segurança ofensiva para ensino",
      description:
        "Ambiente isolado com máquinas vulneráveis para aulas práticas de segurança da informação, com roteiros e trilhas de desafios.",
      area: "Segurança",
      skills: ["Segurança da Informação", "Docker", "Redes de Computadores"],
      approval: "pendente_aprovacao",
    },
  ];

  const allSkills = await db.select().from(skills);
  const skillId = new Map(allSkills.map(s => [s.name, s.id]));

  for (const s of samples) {
    const [p] = await db
      .insert(projects)
      .values({
        title: s.title,
        description: s.description,
        thematicArea: s.area,
        ownerId: prof.id,
        startDate: today,
        approvalStatus: s.approval,
        maxMembers: 8,
        ...(s.approval === "aprovado"
          ? { reviewedBy: admin.id, reviewedAt: new Date().toISOString() }
          : { submittedAt: new Date().toISOString() }),
      })
      .returning({ id: projects.id });
    const ids = s.skills
      .map(name => skillId.get(name))
      .filter((v): v is number => typeof v === "number");
    if (ids.length)
      await db
        .insert(projectSkills)
        .values(ids.map(id => ({ projectId: p.id, skillId: id })));
    if (s === samples[0]) {
      await db.insert(projectMembers).values({
        projectId: p.id,
        userId: aluno.id,
        joinedAt: daysAgo(30) + "T12:00:00.000Z",
      });
      await seedFinanceAndHours(db, p.id, prof.id, aluno.id);
    }
  }
}

const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

/**
 * Dados de exemplo para testar financeiro, aprovação de horas e o comprovante em
 * PDF logo no primeiro acesso: o aluno demo já tem horas aprovadas, pendentes e
 * rejeitadas; a professora demo vê orçamento e gastos.
 */
async function seedFinanceAndHours(
  db: Db,
  projectId: number,
  profId: number,
  alunoId: number
) {
  const [done, doing] = await db
    .insert(projectTasks)
    .values([
      {
        projectId,
        title: "Instalar sensores de umidade nos canteiros",
        createdBy: profId,
        assignedTo: alunoId,
        status: "concluido",
      },
      {
        projectId,
        title: "Construir o painel web de acompanhamento",
        createdBy: profId,
        assignedTo: alunoId,
        status: "em_andamento",
      },
    ])
    .returning({ id: projectTasks.id });

  const reviewed = {
    reviewedBy: profId,
    reviewedAt: new Date().toISOString(),
  };
  const entry = (
    daysBack: number,
    minutes: number,
    description: string,
    status: "aprovado" | "pendente" | "rejeitado",
    taskId: number | null,
    reviewNote?: string
  ) => ({
    projectId,
    userId: alunoId,
    taskId,
    workDate: daysAgo(daysBack),
    minutes,
    description,
    status,
    ...(status === "pendente"
      ? {}
      : { ...reviewed, reviewNote: reviewNote ?? null }),
  });
  await db
    .insert(timeEntries)
    .values([
      entry(
        14,
        180,
        "Levantamento dos pontos de instalação na horta",
        "aprovado",
        done.id
      ),
      entry(
        12,
        240,
        "Montagem e calibração dos sensores de umidade",
        "aprovado",
        done.id
      ),
      entry(
        9,
        150,
        "Teste de campo e ajuste da leitura dos sensores",
        "aprovado",
        done.id
      ),
      entry(
        6,
        210,
        "Protótipo do painel web (gráficos de umidade)",
        "aprovado",
        doing.id
      ),
      entry(
        3,
        120,
        "Integração do painel com a API de leituras",
        "pendente",
        doing.id
      ),
      entry(
        1,
        90,
        "Documentação técnica do módulo de sensores",
        "pendente",
        null
      ),
      entry(
        5,
        60,
        "Reunião informal (sem entrega registrada)",
        "rejeitado",
        null,
        "Reunião não conta como atividade do projeto."
      ),
    ]);

  await db
    .insert(projectBudgets)
    .values({ projectId, budgetCents: 500_000, updatedBy: profId });
  const expense = (
    daysBack: number,
    category: "material" | "equipamento" | "software" | "servicos" | "viagem",
    description: string,
    supplier: string,
    amountCents: number
  ) => ({
    projectId,
    category,
    description,
    supplier,
    amountCents,
    spentOn: daysAgo(daysBack),
    createdBy: profId,
  });
  await db
    .insert(projectExpenses)
    .values([
      expense(
        20,
        "equipamento",
        "10 sensores de umidade de solo capacitivos",
        "Eletrônica Exemplo",
        38_900
      ),
      expense(
        18,
        "material",
        "Cabos, conectores e caixas estanques",
        "Casa dos Componentes",
        21_450
      ),
      expense(
        11,
        "software",
        "Licença anual de hospedagem do painel",
        "Nuvem Exemplo",
        24_000
      ),
      expense(
        4,
        "servicos",
        "Impressão 3D de suportes para os sensores",
        "Maker Lab",
        15_000
      ),
    ]);
}
