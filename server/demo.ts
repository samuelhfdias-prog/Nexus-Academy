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
 *   DEMO_EMAIL_DOMAIN    domínio dos e-mails demo (padrão: demo.nexus)
 */
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { THEMATIC_AREAS } from "@shared/const";
import {
  projectMembers,
  projectSkills,
  projects,
  skills,
} from "../drizzle/schema";
import type { Db } from "./db/client";
import { ensureUser, seedBaseSkills } from "./seed-core";

export async function prepareDemoDatabase(db: Db, migrationsFolder: string) {
  await migrate(db, { migrationsFolder });

  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error("[Demo] Defina DEMO_PASSWORD");
  const domain = process.env.DEMO_EMAIL_DOMAIN ?? "demo.nexus";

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
    if (s === samples[0])
      await db
        .insert(projectMembers)
        .values({ projectId: p.id, userId: aluno.id });
  }
}
