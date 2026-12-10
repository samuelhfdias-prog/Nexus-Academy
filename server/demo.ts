/**
 * Modo demonstração (deploy serverless, ex.: Vercel).
 *
 * O banco é um arquivo SQLite em /tmp, que é EFÊMERO e POR INSTÂNCIA: some em
 * cada cold start/redeploy e não é compartilhado entre instâncias. Por isso,
 * a cada inicialização aplicamos as migrações e recriamos contas e projetos de
 * exemplo. Nada aqui é adequado para dados reais.
 *
 * Os dados cobrem ~5 meses (datas relativas a hoje) para que gráficos, alertas,
 * recomendações e relatórios já apareçam preenchidos no primeiro acesso:
 *   - aluno demo: horas aprovadas com horário e comprovação, pendentes e uma
 *     rejeitada; competências que geram recomendações;
 *   - professora demo: 3 projetos aprovados (um com orçamento a 85%, um sem
 *     atividade), um aguardando aprovação, gastos com e sem nota fiscal,
 *     tarefa atrasada e horas paradas há mais de 7 dias;
 *   - admin demo: visão institucional, com um 2º professor cujo projeto
 *     concluído estourou o orçamento.
 *
 * Variáveis:
 *   DEMO_PASSWORD        senha das contas de demonstração (obrigatória)
 */
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { DEMO_EMAIL_DOMAIN } from "@shared/demo";
import {
  projectBudgets,
  projectExpenses,
  projectMembers,
  projectSkills,
  projectTasks,
  projects,
  skills,
  studentProjects,
  timeEntries,
  userSkills,
  users,
} from "../drizzle/schema";
import type { Db } from "./db/client";
import { ensureUser, seedBaseSkills } from "./seed-core";

type Level = "basico" | "intermediario" | "avancado";
type Category =
  | "material"
  | "equipamento"
  | "software"
  | "servicos"
  | "viagem"
  | "bolsa"
  | "outros";

const DAY = 86_400_000;
const daysAgo = (n: number) =>
  new Date(Date.now() - n * DAY).toISOString().slice(0, 10);
/** Timestamp ISO de N dias atrás (para createdAt/reviewedAt/joinedAt). */
const isoAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();
/** Link ilustrativo (domínio reservado para exemplos, RFC 2606). */
const ex = (path: string) => `https://example.org/${path}`;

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

  // Pessoas extras (sem login divulgado): dão volume aos indicadores e às recomendações.
  const marcos = await ensureUser(db, {
    email: `prof.marcos@${domain}`,
    password,
    name: "Prof. Marcos Tavares (demo)",
    role: "professor",
  });
  const ana = await ensureUser(db, {
    email: `ana@${domain}`,
    password,
    name: "Ana Ribeiro (demo)",
    role: "aluno",
  });
  const bruno = await ensureUser(db, {
    email: `bruno@${domain}`,
    password,
    name: "Bruno Sato (demo)",
    role: "aluno",
  });
  const carla = await ensureUser(db, {
    email: `carla@${domain}`,
    password,
    name: "Carla Mendes (demo)",
    role: "aluno",
  });

  const allSkills = await db.select().from(skills);
  const skillId = (name: string) => {
    const s = allSkills.find(x => x.name === name);
    if (!s) throw new Error(`[Demo] competência ausente: ${name}`);
    return s.id;
  };

  // ─── Perfis e competências ─────────────────────────────────────────────────
  const profile = async (
    id: number,
    data: { bio: string; course: string; semester: number },
    list: [string, Level][]
  ) => {
    await db
      .update(users)
      .set({ ...data, institution: "FATEC Pompéia" })
      .where(eq(users.id, id));
    await db
      .insert(userSkills)
      .values(
        list.map(([name, level]) => ({
          userId: id,
          skillId: skillId(name),
          level,
        }))
      )
      .onConflictDoNothing();
  };
  await profile(
    aluno.id,
    {
      bio: "Interesse em sensores, automação e análise de dados ambientais.",
      course: "Análise e Desenvolvimento de Sistemas",
      semester: 4,
    },
    [
      ["Python", "avancado"],
      ["Arduino/Eletrônica", "intermediario"],
      ["Análise de Dados", "intermediario"],
      ["JavaScript/TypeScript", "basico"],
    ]
  );
  await profile(
    ana.id,
    {
      bio: "Aprendizado de máquina aplicado à educação e previsão.",
      course: "Ciência de Dados para Negócios",
      semester: 5,
    },
    [
      ["Machine Learning", "avancado"],
      ["Python", "avancado"],
      ["SQL", "intermediario"],
      ["Análise de Dados", "avancado"],
    ]
  );
  await profile(
    bruno.id,
    {
      bio: "Front-end, acessibilidade e design de interfaces.",
      course: "Análise e Desenvolvimento de Sistemas",
      semester: 3,
    },
    [
      ["JavaScript/TypeScript", "avancado"],
      ["UI/UX Design", "intermediario"],
    ]
  );
  await profile(
    carla.id,
    {
      bio: "Infraestrutura, redes e rastreabilidade no agronegócio.",
      course: "Agronegócio",
      semester: 6,
    },
    [
      ["Docker", "intermediario"],
      ["Redes de Computadores", "basico"],
      ["Segurança da Informação", "basico"],
    ]
  );

  // ─── Projetos ─────────────────────────────────────────────────────────────
  const newProject = async (o: {
    title: string;
    description: string;
    area: string;
    owner: number;
    startedDaysAgo: number;
    endedDaysAgo?: number;
    status?: "ativo" | "concluido" | "em_pausa";
    approval?: "aprovado" | "pendente_aprovacao";
    skills: [string, boolean][];
    tags?: string[];
  }) => {
    const approved = (o.approval ?? "aprovado") === "aprovado";
    const [p] = await db
      .insert(projects)
      .values({
        title: o.title,
        description: o.description,
        thematicArea: o.area,
        ownerId: o.owner,
        startDate: daysAgo(o.startedDaysAgo),
        endDate: o.endedDaysAgo === undefined ? null : daysAgo(o.endedDaysAgo),
        status: o.status ?? "ativo",
        approvalStatus: o.approval ?? "aprovado",
        maxMembers: 8,
        tags: o.tags ? JSON.stringify(o.tags) : null,
        submittedAt: isoAgo(approved ? o.startedDaysAgo + 6 : 2),
        ...(approved
          ? { reviewedBy: admin.id, reviewedAt: isoAgo(o.startedDaysAgo + 2) }
          : {}),
        createdAt: isoAgo(approved ? o.startedDaysAgo + 6 : 2),
      })
      .returning({ id: projects.id });
    await db.insert(projectSkills).values(
      o.skills.map(([name, required]) => ({
        projectId: p.id,
        skillId: skillId(name),
        required,
      }))
    );
    return p.id;
  };

  const horta = await newProject({
    title: "Monitoramento de hortas com sensores IoT",
    description:
      "Rede de sensores de umidade e temperatura com painel web para acompanhar a horta comunitária do campus e acionar a irrigação.",
    area: "IoT",
    owner: prof.id,
    startedDaysAgo: 140,
    skills: [
      ["Arduino/Eletrônica", true],
      ["Python", true],
      ["JavaScript/TypeScript", false],
    ],
    tags: ["sensores", "irrigação", "sustentabilidade"],
  });
  const evasao = await newProject({
    title: "Previsão de evasão escolar com aprendizado de máquina",
    description:
      "Modelo preditivo usando dados anonimizados de frequência e notas para identificar estudantes em risco e apoiar a coordenação.",
    area: "Ciência de Dados",
    owner: prof.id,
    startedDaysAgo: 90,
    skills: [
      ["Machine Learning", true],
      ["Análise de Dados", true],
      ["SQL", true],
    ],
    tags: ["educação", "previsão"],
  });
  await newProject({
    title: "Portal acessível de eventos acadêmicos",
    description:
      "Aplicação web com foco em acessibilidade (WCAG) para divulgar palestras, inscrições e certificados dos eventos da faculdade.",
    area: "Desenvolvimento Web",
    owner: prof.id,
    startedDaysAgo: 60,
    skills: [
      ["JavaScript/TypeScript", true],
      ["UI/UX Design", true],
      // Nenhum aluno demo declara Gestão de Projetos: aparece como lacuna.
      ["Gestão de Projetos", false],
    ],
    tags: ["acessibilidade", "eventos"],
  });
  await newProject({
    title: "Laboratório de segurança ofensiva para ensino",
    description:
      "Ambiente isolado com máquinas vulneráveis para aulas práticas de segurança da informação, com roteiros e trilhas de desafios.",
    area: "Segurança",
    owner: prof.id,
    startedDaysAgo: 0,
    approval: "pendente_aprovacao",
    skills: [
      ["Segurança da Informação", true],
      ["Docker", true],
      ["Redes de Computadores", false],
    ],
  });
  const gado = await newProject({
    title: "Rastreabilidade de gado com RFID",
    description:
      "Leitores RFID e banco de dados para registrar a movimentação do rebanho da fazenda-escola e emitir relatórios sanitários.",
    area: "Agronegócio",
    owner: marcos.id,
    startedDaysAgo: 300,
    endedDaysAgo: 30,
    status: "concluido",
    skills: [
      ["Redes de Computadores", true],
      ["SQL", true],
    ],
  });

  await db.insert(projectMembers).values([
    { projectId: horta, userId: aluno.id, joinedAt: isoAgo(135) },
    { projectId: horta, userId: bruno.id, joinedAt: isoAgo(100) },
    { projectId: evasao, userId: ana.id, joinedAt: isoAgo(88) },
    { projectId: gado, userId: carla.id, joinedAt: isoAgo(290) },
  ]);

  // ─── Tarefas ──────────────────────────────────────────────────────────────
  const task = async (
    projectId: number,
    title: string,
    createdBy: number,
    assignedTo: number | null,
    status: "pendente" | "em_andamento" | "concluido",
    dueInDays: number | null
  ) => {
    // Datas plausíveis: a "última atividade" do projeto não fica sendo hoje.
    const back = dueInDays === null ? 30 : Math.max(-dueInDays, 3);
    const [t] = await db
      .insert(projectTasks)
      .values({
        projectId,
        title,
        createdBy,
        assignedTo,
        status,
        dueDate: dueInDays === null ? null : daysAgo(-dueInDays),
        createdAt: isoAgo(back + 20),
        updatedAt: isoAgo(back),
      })
      .returning({ id: projectTasks.id });
    return t.id;
  };
  const tSensores = await task(
    horta,
    "Instalar sensores de umidade nos canteiros",
    prof.id,
    aluno.id,
    "concluido",
    -110
  );
  const tFirmware = await task(
    horta,
    "Firmware e banco de dados das leituras",
    prof.id,
    aluno.id,
    "concluido",
    -70
  );
  const tPainel = await task(
    horta,
    "Construir o painel web de acompanhamento",
    prof.id,
    aluno.id,
    "em_andamento",
    -5 // vencida: gera alerta de tarefa atrasada
  );
  const tVisual = await task(
    horta,
    "Componentes visuais acessíveis do painel",
    prof.id,
    bruno.id,
    "concluido",
    -30
  );
  await task(
    horta,
    "Guia de manutenção para voluntários",
    prof.id,
    null,
    "pendente",
    20
  );
  const tAnon = await task(
    evasao,
    "Anonimizar a base histórica",
    prof.id,
    ana.id,
    "concluido",
    -50
  );
  const tModelo = await task(
    evasao,
    "Treinar e validar o modelo base",
    prof.id,
    ana.id,
    "em_andamento",
    10
  );
  const tLeitores = await task(
    gado,
    "Instalar leitores RFID no curral",
    marcos.id,
    carla.id,
    "concluido",
    -200
  );

  // ─── Horas (com horário e comprovação) ────────────────────────────────────
  type E = [
    daysBack: number,
    start: string | null,
    minutes: number,
    description: string,
    status: "aprovado" | "pendente" | "rejeitado",
    taskId: number | null,
    evidence: string | null,
    note?: string,
  ];
  const hours = async (
    projectId: number,
    userId: number,
    reviewer: number,
    list: E[],
    createdDaysAgoOverride?: Record<number, number>
  ) => {
    await db.insert(timeEntries).values(
      list.map(
        ([back, start, minutes, description, status, taskId, ev, note]) => ({
          projectId,
          userId,
          taskId,
          workDate: daysAgo(back),
          startTime: start,
          minutes,
          description,
          evidenceUrl: ev,
          status,
          createdAt: isoAgo(createdDaysAgoOverride?.[back] ?? back),
          ...(status === "pendente"
            ? {}
            : {
                reviewedBy: reviewer,
                reviewedAt: isoAgo(Math.max(0, back - 2)),
                reviewNote: note ?? null,
              }),
        })
      )
    );
  };

  await hours(horta, aluno.id, prof.id, [
    [
      130,
      "14:00",
      180,
      "Levantamento dos pontos de instalação na horta",
      "aprovado",
      tSensores,
      ex("horta-iot/fotos/levantamento"),
    ],
    [
      122,
      "09:00",
      240,
      "Montagem e calibração dos sensores de umidade",
      "aprovado",
      tSensores,
      ex("horta-iot/planilha-calibracao"),
    ],
    [
      115,
      "14:00",
      150,
      "Teste de campo e ajuste da leitura dos sensores",
      "aprovado",
      tSensores,
      null,
    ],
    [
      95,
      "13:30",
      210,
      "Firmware de leitura com envio por Wi-Fi",
      "aprovado",
      tFirmware,
      ex("horta-iot/commit/firmware-wifi"),
    ],
    [
      80,
      "10:00",
      120,
      "Banco de dados das leituras e API de consulta",
      "aprovado",
      tFirmware,
      ex("horta-iot/commit/api-leituras"),
    ],
    [
      62,
      "14:00",
      180,
      "Protótipo do painel web (gráficos de umidade)",
      "aprovado",
      tPainel,
      ex("horta-iot/video/prototipo-painel"),
    ],
    [
      45,
      "09:30",
      150,
      "Alertas de irrigação no painel",
      "aprovado",
      tPainel,
      ex("horta-iot/commit/alertas"),
    ],
    [
      30,
      "14:00",
      120,
      "Documentação técnica do módulo de sensores",
      "aprovado",
      null,
      ex("horta-iot/docs/sensores"),
    ],
    [
      20,
      "16:00",
      60,
      "Reunião informal (sem entrega registrada)",
      "rejeitado",
      null,
      null,
      "Reunião sem entrega não conta como atividade do projeto.",
    ],
    [
      6,
      "14:00",
      120,
      "Integração do painel com a API de leituras",
      "pendente",
      tPainel,
      ex("horta-iot/commit/integracao-api"),
    ],
    [
      2,
      "09:00",
      90,
      "Testes de usabilidade com a equipe da horta",
      "pendente",
      null,
      null,
    ],
  ]);
  await hours(horta, bruno.id, prof.id, [
    [
      70,
      "10:00",
      180,
      "Layout do painel web e paleta acessível",
      "aprovado",
      tVisual,
      ex("horta-iot/figma/layout"),
    ],
    [
      40,
      "15:00",
      120,
      "Componentes de gráfico com alternativa textual",
      "aprovado",
      tVisual,
      ex("horta-iot/commit/graficos-acessiveis"),
    ],
  ]);
  await hours(
    evasao,
    ana.id,
    prof.id,
    [
      [
        80,
        "08:00",
        240,
        "Limpeza e anonimização dos dados de frequência",
        "aprovado",
        tAnon,
        ex("evasao-ml/notebook/anonimizacao"),
      ],
      [
        60,
        "13:00",
        180,
        "Análise exploratória e variáveis candidatas",
        "aprovado",
        tAnon,
        ex("evasao-ml/notebook/exploratoria"),
      ],
      [
        35,
        "09:00",
        210,
        "Primeiro modelo (regressão logística) e métricas",
        "aprovado",
        tModelo,
        ex("evasao-ml/relatorio/modelo-base"),
      ],
      [
        12,
        "14:00",
        150,
        "Ajuste de hiperparâmetros do modelo",
        "pendente",
        tModelo,
        null,
      ],
    ],
    { 12: 10 } // registrado há 10 dias e ainda sem análise: alerta de horas paradas
  );
  await hours(gado, carla.id, marcos.id, [
    [
      250,
      "08:00",
      240,
      "Instalação dos leitores RFID no curral",
      "aprovado",
      tLeitores,
      ex("rfid-gado/fotos/instalacao"),
    ],
    [
      180,
      "08:00",
      180,
      "Cadastro do rebanho e testes de leitura",
      "aprovado",
      tLeitores,
      null,
    ],
    [
      90,
      "10:00",
      120,
      "Relatório sanitário automatizado",
      "aprovado",
      null,
      ex("rfid-gado/relatorio-sanitario"),
    ],
  ]);

  // ─── Financeiro (nota fiscal e comprovante) ───────────────────────────────
  const money = async (
    projectId: number,
    budgetCents: number,
    createdBy: number,
    list: [
      daysBack: number,
      category: Category,
      description: string,
      supplier: string,
      amountCents: number,
      documentNumber: string | null,
      receiptUrl: string | null,
    ][]
  ) => {
    await db
      .insert(projectBudgets)
      .values({ projectId, budgetCents, updatedBy: createdBy });
    await db.insert(projectExpenses).values(
      list.map(
        ([back, category, description, supplier, amountCents, doc, url]) => ({
          projectId,
          category,
          description,
          supplier,
          amountCents,
          spentOn: daysAgo(back),
          documentNumber: doc,
          receiptUrl: url,
          createdBy,
          createdAt: isoAgo(back),
        })
      )
    );
  };
  await money(horta, 500_000, prof.id, [
    [
      135,
      "equipamento",
      "10 sensores de umidade de solo capacitivos",
      "Eletrônica Exemplo",
      38_900,
      "NF 4512",
      ex("horta-iot/nf/4512.pdf"),
    ],
    [
      133,
      "material",
      "Cabos, conectores e caixas estanques",
      "Casa dos Componentes",
      21_450,
      "NF 8821",
      null,
    ],
    [
      100,
      "equipamento",
      "Microcontroladores ESP32 (5 unidades)",
      "Eletrônica Exemplo",
      27_500,
      "NF 4630",
      ex("horta-iot/nf/4630.pdf"),
    ],
    [
      90,
      "software",
      "Licença anual de hospedagem do painel",
      "Nuvem Exemplo",
      24_000,
      "Fatura 2026-118",
      ex("horta-iot/fatura-hospedagem.pdf"),
    ],
    [
      55,
      "servicos",
      "Impressão 3D de suportes para os sensores",
      "Maker Lab",
      15_000,
      null,
      null,
    ],
    [
      25,
      "viagem",
      "Apresentação no Workshop de Inovação",
      "Transporte Exemplo",
      18_600,
      "Recibo 77",
      null,
    ],
  ]);
  await money(evasao, 200_000, prof.id, [
    [
      70,
      "software",
      "Créditos de GPU na nuvem para treinamento",
      "Nuvem Exemplo",
      120_000,
      "Fatura 2026-131",
      ex("evasao-ml/fatura-gpu.pdf"),
    ],
    [
      40,
      "servicos",
      "Revisão estatística externa do modelo",
      "Consultoria Exemplo",
      50_000,
      "NFS-e 2093",
      ex("evasao-ml/nfse-2093.pdf"),
    ],
  ]);
  await money(gado, 300_000, marcos.id, [
    [
      280,
      "equipamento",
      "Leitores RFID de longo alcance (2 unidades)",
      "Agro Tech Exemplo",
      210_000,
      "NF 1180",
      ex("rfid-gado/nf-1180.pdf"),
    ],
    [
      200,
      "material",
      "Brincos RFID (200 unidades)",
      "Agro Tech Exemplo",
      105_000,
      "NF 1244",
      null,
    ],
  ]);

  // ─── Propostas de alunos (uma aguardando, uma já analisada) ───────────────
  await db.insert(studentProjects).values([
    {
      title: "App de carona solidária para o campus",
      description:
        "Aplicativo para organizar caronas entre alunos de cidades vizinhas, com validação pelo e-mail institucional.",
      thematicArea: "Desenvolvimento Web",
      studentId: bruno.id,
      status: "pendente_aprovacao",
      submittedAt: isoAgo(3),
      createdAt: isoAgo(4),
    },
    {
      title: "Chatbot de dúvidas da secretaria",
      description:
        "Assistente que responde dúvidas frequentes sobre matrícula e documentos, treinado com o regulamento da faculdade.",
      thematicArea: "Inteligência Artificial",
      studentId: ana.id,
      status: "rejeitado",
      submittedAt: isoAgo(40),
      reviewedBy: prof.id,
      reviewedAt: isoAgo(36),
      rejectionReason:
        "Escopo sobreposto a um projeto institucional já em andamento; sugiro integrar a equipe dele.",
      createdAt: isoAgo(41),
    },
  ]);
}
