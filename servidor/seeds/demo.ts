import { createClient } from "@libsql/client";
import { hashPassword } from "../auth-local";

type PapelDemo = "aluno" | "professor" | "admin";
type ValorBanco = string | number | null;

type UsuarioDemo = {
  openId: string;
  email: string;
  name: string;
  role: PapelDemo;
  bio: string;
  institution: string;
  course: string | null;
  semester: number | null;
  orcid?: string;
  lattesUrl?: string;
  researchGateUrl?: string;
};

const databaseUrl = process.env.DATABASE_URL ?? "file:./sqlite.db";
const senhaDemo = process.env.DEMO_PASSWORD ?? "Nexus@2026!";
const client = createClient({ url: databaseUrl });

async function executar(sql: string, args: ValorBanco[] = []) {
  return client.execute({ sql, args });
}

function numero(valor: unknown, rotulo: string): number {
  if (typeof valor === "number") return valor;
  if (typeof valor === "bigint") return Number(valor);
  if (typeof valor === "string") {
    const convertido = Number(valor);
    if (Number.isFinite(convertido)) return convertido;
  }
  throw new Error(`Não foi possível obter o identificador de ${rotulo}.`);
}

async function idExistente(
  tabela: string,
  coluna: string,
  valor: ValorBanco
): Promise<number | null> {
  const resultado = await executar(
    `select id from ${tabela} where ${coluna} = ? limit 1`,
    [valor]
  );
  const id = resultado.rows[0]?.id;
  return id === undefined ? null : numero(id, `${tabela}.${coluna}`);
}

async function garantirUsuario(usuario: UsuarioDemo, passwordHash: string) {
  const existente = await idExistente("users", "email", usuario.email);
  const valores: ValorBanco[] = [
    usuario.name,
    usuario.role,
    usuario.bio,
    usuario.institution,
    usuario.course,
    usuario.semester,
    usuario.orcid ?? null,
    usuario.lattesUrl ?? null,
    usuario.researchGateUrl ?? null,
    passwordHash,
    usuario.email,
  ];

  if (existente) {
    await executar(
      `update users
       set name = ?, role = ?, bio = ?, institution = ?, course = ?, semester = ?,
           orcid = ?, lattesUrl = ?, researchGateUrl = ?, passwordHash = ?,
           loginMethod = 'local', publicProfile = 1, weeklyDigestEnabled = 1,
           failedLoginAttempts = 0, lockedUntil = null, lastFailedLogin = null,
           updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where email = ?`,
      valores
    );
    return existente;
  }

  const criado = await executar(
    `insert into users
      (openId, email, name, role, bio, institution, course, semester, orcid,
       lattesUrl, researchGateUrl, passwordHash, loginMethod, publicProfile,
       weeklyDigestEnabled, failedLoginAttempts)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'local', 1, 1, 0)
     returning id`,
    [
      usuario.openId,
      usuario.email,
      usuario.name,
      usuario.role,
      usuario.bio,
      usuario.institution,
      usuario.course,
      usuario.semester,
      usuario.orcid ?? null,
      usuario.lattesUrl ?? null,
      usuario.researchGateUrl ?? null,
      passwordHash,
    ]
  );

  return numero(criado.rows[0]?.id, usuario.email);
}

async function garantirCompetencia(name: string, category: string) {
  const existente = await idExistente("skills", "name", name);
  if (existente) {
    await executar("update skills set category = ? where id = ?", [
      category,
      existente,
    ]);
    return existente;
  }

  const criado = await executar(
    "insert into skills (name, category) values (?, ?) returning id",
    [name, category]
  );
  return numero(criado.rows[0]?.id, name);
}

async function vincularCompetenciaUsuario(
  userId: number,
  skillId: number,
  level: "basico" | "intermediario" | "avancado"
) {
  const existente = await executar(
    "select id from user_skills where userId = ? and skillId = ? limit 1",
    [userId, skillId]
  );
  const id = existente.rows[0]?.id;
  if (id !== undefined) {
    await executar("update user_skills set level = ? where id = ?", [
      level,
      numero(id, "competência do usuário"),
    ]);
    return;
  }

  await executar("insert into user_skills (userId, skillId, level) values (?, ?, ?)", [
    userId,
    skillId,
    level,
  ]);
}

async function garantirProjeto(dados: {
  title: string;
  description: string;
  thematicArea: string;
  ownerId: number;
  startDate: string;
  status: "ativo" | "concluido" | "em_pausa";
  tags: string[];
  maxMembers: number;
}) {
  const existente = await idExistente("projects", "title", dados.title);
  const tags = JSON.stringify(dados.tags);
  if (existente) {
    await executar(
      `update projects
       set description = ?, thematicArea = ?, ownerId = ?, startDate = ?,
           status = ?, approvalStatus = 'aprovado', isPublic = 1, tags = ?,
           maxMembers = ?, deletedAt = null,
           updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = ?`,
      [
        dados.description,
        dados.thematicArea,
        dados.ownerId,
        dados.startDate,
        dados.status,
        tags,
        dados.maxMembers,
        existente,
      ]
    );
    return existente;
  }

  const criado = await executar(
    `insert into projects
      (title, description, thematicArea, ownerId, startDate, status,
       approvalStatus, isPublic, tags, maxMembers, submittedAt, reviewedBy, reviewedAt)
     values (?, ?, ?, ?, ?, ?, 'aprovado', 1, ?, ?, ?, ?, ?)
     returning id`,
    [
      dados.title,
      dados.description,
      dados.thematicArea,
      dados.ownerId,
      dados.startDate,
      dados.status,
      tags,
      dados.maxMembers,
      dados.startDate,
      dados.ownerId,
      dados.startDate,
    ]
  );
  return numero(criado.rows[0]?.id, dados.title);
}

async function vincularCompetenciaProjeto(projectId: number, skillId: number) {
  const existente = await executar(
    "select id from project_skills where projectId = ? and skillId = ? limit 1",
    [projectId, skillId]
  );
  if (existente.rows[0]?.id !== undefined) return;

  await executar(
    "insert into project_skills (projectId, skillId, required) values (?, ?, 1)",
    [projectId, skillId]
  );
}

async function vincularMembroProjeto(
  projectId: number,
  userId: number,
  memberRole: string
) {
  const existente = await executar(
    "select id from project_members where projectId = ? and userId = ? limit 1",
    [projectId, userId]
  );
  const id = existente.rows[0]?.id;
  if (id !== undefined) {
    await executar("update project_members set memberRole = ? where id = ?", [
      memberRole,
      numero(id, "membro do projeto"),
    ]);
    return;
  }

  await executar(
    "insert into project_members (projectId, userId, memberRole) values (?, ?, ?)",
    [projectId, userId, memberRole]
  );
}

async function garantirTarefa(dados: {
  projectId: number;
  title: string;
  description: string;
  status: "pendente" | "em_andamento" | "concluido";
  assignedTo: number | null;
  createdBy: number;
  dueDate: string;
}) {
  const resultado = await executar(
    "select id from project_tasks where projectId = ? and title = ? limit 1",
    [dados.projectId, dados.title]
  );
  const existente = resultado.rows[0]?.id;
  if (existente !== undefined) {
    await executar(
      `update project_tasks
       set description = ?, status = ?, assignedTo = ?, createdBy = ?, dueDate = ?,
           deletedAt = null, updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = ?`,
      [
        dados.description,
        dados.status,
        dados.assignedTo,
        dados.createdBy,
        dados.dueDate,
        numero(existente, dados.title),
      ]
    );
    return;
  }

  await executar(
    `insert into project_tasks
      (projectId, title, description, status, assignedTo, createdBy, dueDate)
     values (?, ?, ?, ?, ?, ?, ?)`,
    [
      dados.projectId,
      dados.title,
      dados.description,
      dados.status,
      dados.assignedTo,
      dados.createdBy,
      dados.dueDate,
    ]
  );
}

async function garantirMarco(dados: {
  projectId: number;
  title: string;
  description: string;
  eventDate: string;
  eventType: "marco" | "entrega" | "reuniao" | "publicacao" | "outro";
  createdBy: number;
}) {
  const existente = await executar(
    "select id from project_timeline where projectId = ? and title = ? limit 1",
    [dados.projectId, dados.title]
  );
  if (existente.rows[0]?.id !== undefined) return;
  await executar(
    `insert into project_timeline
      (projectId, title, description, eventDate, eventType, createdBy)
     values (?, ?, ?, ?, ?, ?)`,
    [
      dados.projectId,
      dados.title,
      dados.description,
      dados.eventDate,
      dados.eventType,
      dados.createdBy,
    ]
  );
}

async function garantirChamada(dados: {
  title: string;
  summary: string;
  description: string;
  category: "bolsa" | "evento" | "vaga" | "edital" | "oficina";
  thematicArea: string;
  startsAt: string;
  endsAt: string;
  contactEmail: string;
  maxSlots: number;
  createdBy: number;
}) {
  const existente = await idExistente("calls", "title", dados.title);
  if (existente) {
    await executar(
      `update calls
       set summary = ?, description = ?, category = ?, status = 'publicado',
           thematicArea = ?, startsAt = ?, endsAt = ?, contactEmail = ?,
           maxSlots = ?, createdBy = ?, deletedAt = null,
           updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = ?`,
      [
        dados.summary,
        dados.description,
        dados.category,
        dados.thematicArea,
        dados.startsAt,
        dados.endsAt,
        dados.contactEmail,
        dados.maxSlots,
        dados.createdBy,
        existente,
      ]
    );
    return existente;
  }

  const criado = await executar(
    `insert into calls
      (title, summary, description, category, status, thematicArea,
       startsAt, endsAt, contactEmail, maxSlots, createdBy)
     values (?, ?, ?, ?, 'publicado', ?, ?, ?, ?, ?, ?)
     returning id`,
    [
      dados.title,
      dados.summary,
      dados.description,
      dados.category,
      dados.thematicArea,
      dados.startsAt,
      dados.endsAt,
      dados.contactEmail,
      dados.maxSlots,
      dados.createdBy,
    ]
  );
  return numero(criado.rows[0]?.id, dados.title);
}

async function garantirInscricaoChamada(
  callId: number,
  userId: number,
  reviewedBy: number
) {
  const mensagem =
    "Tenho interesse em participar e posso contribuir com prototipagem, documentação e testes.";
  const parecer = "Perfil aderente. Conversar com o aluno antes da alocação final.";
  const revisadoEm = "2026-09-15T14:00:00.000Z";
  const existente = await executar(
    "select id from call_applications where callId = ? and userId = ? limit 1",
    [callId, userId]
  );
  const id = existente.rows[0]?.id;
  if (id !== undefined) {
    await executar(
      `update call_applications
       set message = ?, status = 'em_analise', reviewNote = ?, reviewedBy = ?,
           reviewedAt = ?, updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = ?`,
      [mensagem, parecer, reviewedBy, revisadoEm, numero(id, "inscrição")]
    );
    return;
  }

  await executar(
    `insert into call_applications
      (callId, userId, message, status, reviewNote, reviewedBy, reviewedAt)
     values (?, ?, ?, 'em_analise', ?, ?, ?)`,
    [callId, userId, mensagem, parecer, reviewedBy, revisadoEm]
  );
}

async function garantirPropostaAluno(studentId: number) {
  const titulo = "Monitoramento inteligente de ambientes acadêmicos";
  const existente = await executar(
    "select id from student_projects where studentId = ? and title = ? limit 1",
    [studentId, titulo]
  );

  const descricao =
    "Projeto para coletar indicadores simples de uso de salas, organizar dados e apoiar decisões de manutenção.";
  const area = "Ciência de Dados";
  const status = "pendente_aprovacao";
  const submittedAt = "2026-09-18T10:00:00.000Z";
  const tags = JSON.stringify(["sensores", "dados", "gestão acadêmica"]);
  const suggestedMaxMembers = 4;

  const propostaId = existente.rows[0]?.id;
  if (propostaId !== undefined) {
    await executar(
      `update student_projects
       set description = ?, thematicArea = ?, status = ?, submittedAt = ?,
           reviewedBy = null, reviewedAt = null, rejectionReason = null,
           linkedProjectId = null, tags = ?, suggestedMaxMembers = ?,
           deletedAt = null, updatedAt = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = ?`,
      [
        descricao,
        area,
        status,
        submittedAt,
        tags,
        suggestedMaxMembers,
        numero(propostaId, titulo),
      ]
    );
    return;
  }

  await executar(
    `insert into student_projects
      (title, description, thematicArea, studentId, status, submittedAt,
       tags, suggestedMaxMembers)
     values (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      titulo,
      descricao,
      area,
      studentId,
      status,
      submittedAt,
      tags,
      suggestedMaxMembers,
    ]
  );
}

async function garantirRelatorio(projectId: number, professorId: number) {
  const titulo = "Relatório parcial de prototipagem";
  const existente = await executar(
    "select id from project_reports where projectId = ? and title = ? limit 1",
    [projectId, titulo]
  );
  if (existente.rows[0]?.id !== undefined) return;

  await executar(
    `insert into project_reports
      (projectId, kind, title, content, dueDate, status, reviewedBy, reviewNote)
     values (?, 'parcial', ?, ?, ?, 'revisao', ?, ?)`,
    [
      projectId,
      titulo,
      "Primeira versão com objetivos, materiais, responsáveis e riscos do protótipo.",
      "2026-10-25T23:59:00.000Z",
      professorId,
      "Completar metodologia antes da versão final.",
    ]
  );
}

async function garantirAnexo(projectId: number, uploadedBy: number) {
  const titulo = "Plano de pesquisa inicial";
  const existente = await executar(
    "select id from project_attachments where projectId = ? and title = ? limit 1",
    [projectId, titulo]
  );
  if (existente.rows[0]?.id !== undefined) return;

  await executar(
    `insert into project_attachments
      (projectId, uploadedBy, kind, title, fileName, contentType, fileSize, fileData)
     values (?, ?, 'plano', ?, 'plano-pesquisa-demo.txt', 'text/plain', ?, ?)`,
    [
      projectId,
      uploadedBy,
      titulo,
      96,
      Buffer.from("Plano de pesquisa demonstrativo do Nexus Academic.").toString(
        "base64"
      ),
    ]
  );
}

async function garantirGrupoPesquisa(professorId: number) {
  const groupName = "LMPP - Projetos de PD&I Aplicada";
  const groupId =
    (await idExistente("research_groups", "name", groupName)) ??
    numero(
      (
        await executar(
          `insert into research_groups (name, description, coordinatorId)
           values (?, ?, ?)
           returning id`,
          [
            groupName,
            "Grupo demonstrativo para organizar linhas, projetos e indicadores da apresentação.",
            professorId,
          ]
        )
      ).rows[0]?.id,
      groupName
    );

  await executar(
    "update research_groups set description = ?, coordinatorId = ? where id = ?",
    [
      "Grupo demonstrativo para organizar linhas, projetos e indicadores da apresentação.",
      professorId,
      groupId,
    ]
  );

  const lineName = "Automação, dados e prototipagem";
  const linha = await executar(
    "select id from research_lines where groupId = ? and name = ? limit 1",
    [groupId, lineName]
  );
  if (linha.rows[0]?.id === undefined) {
    await executar(
      `insert into research_lines (groupId, name, thematicArea, description)
       values (?, ?, ?, ?)`,
      [
        groupId,
        lineName,
        "Inteligência Artificial",
        "Linha de pesquisa para projetos com robótica, visão computacional e análise de dados.",
      ]
    );
  }
}

async function seed() {
  const passwordHash = await hashPassword(senhaDemo);

  const professorId = await garantirUsuario(
    {
      openId: "local_demo_professor_lmpp",
      email: "professor.demo@nexus.edu.br",
      name: "Marcio Thiago da Silva",
      role: "professor",
      bio: "Professor responsável por orientar projetos de PD&I, acompanhar entregas e revisar propostas de alunos.",
      institution: "FATEC Pompéia",
      course: null,
      semester: null,
      orcid: "0000-0002-1825-0097",
      lattesUrl: "https://lattes.cnpq.br/demo-professor",
    },
    passwordHash
  );

  const alunoId = await garantirUsuario(
    {
      openId: "local_demo_aluno_lmpp",
      email: "aluno.demo@nexus.edu.br",
      name: "Ana Beatriz Santos",
      role: "aluno",
      bio: "Aluna interessada em robótica, documentação de projetos e análise de dados aplicada ao laboratório.",
      institution: "FATEC Pompéia",
      course: "Big Data no Agronegócio",
      semester: 4,
      researchGateUrl: "https://www.researchgate.net/profile/demo-aluno",
    },
    passwordHash
  );

  await garantirUsuario(
    {
      openId: "local_demo_admin_lmpp",
      email: "admin.demo@nexus.edu.br",
      name: "Coordenação de PD&I",
      role: "admin",
      bio: "Perfil institucional para auditar projetos, acompanhar indicadores e apoiar decisões de coordenação.",
      institution: "FATEC Pompéia",
      course: null,
      semester: null,
    },
    passwordHash
  );

  const competencias = {
    robotica: await garantirCompetencia("Robótica", "Engenharia"),
    visao: await garantirCompetencia("Visão computacional", "Inteligência Artificial"),
    dados: await garantirCompetencia("Análise de dados", "Ciência de Dados"),
    react: await garantirCompetencia("React", "Desenvolvimento Web"),
    escrita: await garantirCompetencia("Escrita científica", "Pesquisa"),
  };

  await vincularCompetenciaUsuario(alunoId, competencias.robotica, "intermediario");
  await vincularCompetenciaUsuario(alunoId, competencias.react, "intermediario");
  await vincularCompetenciaUsuario(alunoId, competencias.escrita, "avancado");

  const projetoRobo = await garantirProjeto({
    title: "Construção de um robô para apoio em laboratório",
    description:
      "Projeto demonstrativo para desenvolver um protótipo de robô inteligente, registrar etapas e envolver alunos em pesquisa aplicada.",
    thematicArea: "Inteligência Artificial",
    ownerId: professorId,
    startDate: "2026-09-10T09:00:00.000Z",
    status: "ativo",
    tags: ["robótica", "prototipagem", "LMPP"],
    maxMembers: 8,
  });

  const projetoGraos = await garantirProjeto({
    title: "Visão computacional aplicada à qualidade de grãos",
    description:
      "Pesquisa aplicada para identificar padrões visuais em amostras agrícolas e apoiar classificação de qualidade.",
    thematicArea: "Agronegócio",
    ownerId: professorId,
    startDate: "2026-08-20T09:00:00.000Z",
    status: "ativo",
    tags: ["visão computacional", "agro", "qualidade"],
    maxMembers: 6,
  });

  const projetoIndicadores = await garantirProjeto({
    title: "Painel de indicadores para projetos de PD&I",
    description:
      "Construção de painel para acompanhar propostas, participação discente e relatórios pendentes.",
    thematicArea: "Ciência de Dados",
    ownerId: professorId,
    startDate: "2026-07-01T09:00:00.000Z",
    status: "concluido",
    tags: ["indicadores", "coordenação", "gestão"],
    maxMembers: 5,
  });

  await vincularMembroProjeto(projetoRobo, alunoId, "bolsista");
  await vincularCompetenciaProjeto(projetoRobo, competencias.robotica);
  await vincularCompetenciaProjeto(projetoRobo, competencias.react);
  await vincularCompetenciaProjeto(projetoGraos, competencias.visao);
  await vincularCompetenciaProjeto(projetoGraos, competencias.dados);
  await vincularCompetenciaProjeto(projetoIndicadores, competencias.dados);

  await garantirTarefa({
    projectId: projetoRobo,
    title: "Montar protótipo de navegação",
    description: "Registrar materiais, riscos e primeira versão funcional.",
    status: "em_andamento",
    assignedTo: alunoId,
    createdBy: professorId,
    dueDate: "2026-10-12T23:59:00.000Z",
  });
  await garantirTarefa({
    projectId: projetoRobo,
    title: "Preparar relatório parcial",
    description: "Consolidar objetivo, metodologia e próximos testes.",
    status: "pendente",
    assignedTo: alunoId,
    createdBy: professorId,
    dueDate: "2026-10-25T23:59:00.000Z",
  });

  await garantirMarco({
    projectId: projetoRobo,
    title: "Reunião de partida",
    description: "Definição de equipe, escopo e entregas iniciais.",
    eventDate: "2026-09-12T14:00:00.000Z",
    eventType: "reuniao",
    createdBy: professorId,
  });
  await garantirMarco({
    projectId: projetoRobo,
    title: "Entrega do protótipo inicial",
    description: "Demonstração do primeiro ciclo de navegação.",
    eventDate: "2026-10-18T14:00:00.000Z",
    eventType: "entrega",
    createdBy: professorId,
  });

  const chamadaBolsa = await garantirChamada({
    title: "Bolsa de iniciação em robótica aplicada",
    summary: "Seleção de aluno bolsista para atuar no projeto de robótica do LMPP.",
    description:
      "A chamada busca aluno com interesse em prototipagem, testes e documentação técnica. O professor revisa cada manifestação antes da alocação.",
    category: "bolsa",
    thematicArea: "Inteligência Artificial",
    startsAt: "2026-09-05T08:00:00.000Z",
    endsAt: "2026-10-05T23:59:00.000Z",
    contactEmail: "professor.demo@nexus.edu.br",
    maxSlots: 2,
    createdBy: professorId,
  });

  await garantirChamada({
    title: "Mostra de projetos LMPP",
    summary: "Evento para alunos apresentarem protótipos, relatórios e próximos passos.",
    description:
      "A mostra cria um espaço de divulgação para projetos ativos e concluídos, aproximando novos alunos das equipes.",
    category: "evento",
    thematicArea: "Multidisciplinar",
    startsAt: "2026-09-20T08:00:00.000Z",
    endsAt: "2026-10-20T23:59:00.000Z",
    contactEmail: "professor.demo@nexus.edu.br",
    maxSlots: 40,
    createdBy: professorId,
  });

  await garantirChamada({
    title: "Oficina de relatório científico",
    summary: "Oficina prática para transformar andamento de projeto em relatório parcial.",
    description:
      "Atividade voltada a alunos que participam de projetos e precisam organizar problema, objetivo, metodologia e resultados.",
    category: "oficina",
    thematicArea: "Pesquisa Aplicada",
    startsAt: "2026-09-15T08:00:00.000Z",
    endsAt: "2026-10-10T23:59:00.000Z",
    contactEmail: "professor.demo@nexus.edu.br",
    maxSlots: 20,
    createdBy: professorId,
  });

  await garantirInscricaoChamada(chamadaBolsa, alunoId, professorId);
  await garantirPropostaAluno(alunoId);
  await garantirRelatorio(projetoRobo, professorId);
  await garantirAnexo(projetoRobo, professorId);
  await garantirGrupoPesquisa(professorId);

  console.log("Seed de demonstração concluído.");
  console.log(`Senha dos usuários demo: ${senhaDemo}`);
}

async function main() {
  try {
    await seed();
  } finally {
    client.close();
  }
}

void main().catch((erro: unknown) => {
  console.error(erro);
  process.exitCode = 1;
});
