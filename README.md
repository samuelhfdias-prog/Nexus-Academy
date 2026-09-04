# Nexus Academic — Plataforma de Gestão de PD&I

> Plataforma integrada para gestão e visibilidade de projetos de Pesquisa, Desenvolvimento e Inovação da FATEC Pompéia.

---

## Índice

1. [Visão Geral](#visão-geral)
2. [Objetivo do Projeto](#objetivo-do-projeto)
3. [Aprimoramentos para Apresentação](#aprimoramentos-para-apresentação)
4. [Como o Projeto Foi Desenvolvido](#como-o-projeto-foi-desenvolvido)
5. [Tecnologias](#tecnologias)
6. [Estrutura de Pastas](#estrutura-de-pastas)
7. [Pasta a Pasta](#pasta-a-pasta)
8. [Fluxo de Funcionamento](#fluxo-de-funcionamento)
9. [Instalação e Execução](#instalação-e-execução)
10. [Comandos Disponíveis](#comandos-disponíveis)
11. [Decisões para o Professor](#decisões-para-o-professor)
12. [Considerações Finais](#considerações-finais)

---

## Visão Geral

O **Nexus Academic** é uma aplicação full stack que permite o gerenciamento de projetos de pesquisa e desenvolvimento dentro de uma instituição acadêmica.

Ela integra:

- cadastro e autenticação de usuários;
- gestão de projetos de professores;
- submissão e revisão de propostas de alunos;
- editais, bolsas, eventos, oficinas e vagas com inscrição registrada;
- controle de competências e membros de projeto;
- dashboards com indicadores e notificações.

---

## Objetivo do Projeto

Este projeto foi desenvolvido para:

- demonstrar uma solução full stack moderna;
- conectar frontend React com backend Node.js/Express e tRPC;
- aplicar um modelo de dados relacional com Drizzle ORM;
- suportar papéis distintos: aluno, professor e admin;
- simular um fluxo completo de PD&I em ambiente acadêmico.

---

## Aprimoramentos para Apresentação

Esta versão consolida as **Fases 0 a 12**, combinando fundação técnica, segurança, reorganização arquitetural, fortalecimento do modelo de dados, funcionalidades acadêmicas completas, revisão visual, bateria ampliada de testes, material de apresentação, plano de piloto, privacidade/LGPD, auditoria humanizada e operação diária dos projetos.

Melhorias entregues:

- falhas de banco agora propagam erro real em vez de retornar listas vazias ou descartar escritas silenciosamente;
- fluxos com múltiplas escritas usam transação, incluindo aprovação de proposta de aluno, revisão de solicitação, criação de projeto com competências e criação de tarefa com notificação;
- criação de registros usa `returning({ id })`, removendo dependência frágil de `lastInsertRowid`;
- listagens públicas só exibem projetos `aprovado`, públicos e ativos/concluídos;
- regras de autorização foram centralizadas em `servidor/_core/policy.ts`;
- rotas de professor/admin usam procedures próprias no tRPC;
- exclusão e revisão de solicitações passaram a validar dono, projeto e permissão;
- tarefas de projeto agora validam participação, atribuição, autoria ou propriedade antes de alteração;
- migration `0001_integrity` remove duplicatas existentes e adiciona índices únicos para e-mail preenchido, competências, membros e solicitações pendentes;
- testes cobrem falha de banco, filtro público de aprovação e rollback de aprovação de proposta;
- estrutura principal reorganizada em `cliente/`, `servidor/` e `compartilhado/`;
- rotas tRPC separadas por domínio em `servidor/rotas/`;
- acesso ao banco agrupado em `servidor/repositorios/`;
- validações Zod movidas para `compartilhado/esquemas/`;
- serviços de projetos e propostas adotados em `servidor/dominio/`, removendo código de exemplo e concentrando regras de negócio;
- migration `0003_modelo_dados` adiciona `deletedAt`, auditoria institucional e tags normalizadas;
- datas antigas são normalizadas para ISO UTC, preservando compatibilidade com o frontend;
- aprovações, rejeições, mudanças de papel e exclusões passam a gerar trilha de auditoria.
- migration `0004_editais_chamadas` cria editais/chamadas e inscrições de alunos;
- página `/editais` torna bolsas, eventos, oficinas, editais e vagas uma vitrine funcional;
- professor/admin pode publicar, encerrar, remover e revisar interesses recebidos;
- aluno pode manifestar interesse em chamada aberta, com notificação e auditoria da revisão.
- migration `0005_fase_4_completa` adiciona anexos, relatórios, recuperação de senha, convites diretos, comentários de revisão, avaliadores, grupos e linhas de pesquisa;
- projetos ganharam área operacional para anexos, relatórios, pareceres, convites e emissão de certificado;
- aluno ganhou página de compatibilidade para encontrar projetos aderentes às suas competências;
- professor/admin ganhou gestão acadêmica com visão de coordenação, exportação CSV/PDF, prévia de digest e organização de grupos de pesquisa;
- perfis públicos de pesquisadores, ORCID, Lattes, ResearchGate e preferência de resumo semanal foram adicionados;
- a interface passou a contar com PWA, tema claro/escuro e central de notificações.
- a experiência visual foi revisada com tokens de tema, rotas sob demanda, estados de carregamento/erro/vazio e validação visual em navegador;
- a suíte automatizada chegou a 138 testes, com cobertura de domínio acima da meta definida para apresentação;
- o comando `pnpm seed:demo` cria uma base local com perfis de aluno, professor e admin para demonstração;
- a apresentação `docs/Nexus_Academic_Pitch.pptx` e o roteiro `docs/ROTEIRO_APRESENTACAO.md` foram preparados para defesa da proposta ao professor.
- a rota pública `/privacidade` apresenta, em português simples, o tratamento de dados do protótipo e os cuidados necessários antes de produção;
- o layout exibe aviso de consentimento, armazenado apenas no navegador para não repetir a mensagem;
- a trilha de auditoria em `/gestao` mostra ações institucionais com rótulos compreensíveis para professor e coordenação;
- a área operacional do projeto permite criar tarefas, escolher responsável, definir prazo e registrar diário de bordo com auditoria;
- `docs/PLANO_PILOTO.md` e `docs/FASES_8_A_12.md` documentam a continuação do roadmap e apoiam a conversa de validação com o professor.

Resultado: o projeto fica mais defensável para apresentação porque deixa claro que a plataforma não é apenas uma tela bonita; ela protege consistência, permissões e histórico de dados desde a base.

---

## Como o Projeto Foi Desenvolvido

O desenvolvimento seguiu estas etapas principais:

1. montar a estrutura de projeto com `pnpm`, `vite`, `React` e `TypeScript`;
2. projetar o esquema de dados em `drizzle/schema.ts` para refletir usuários, projetos, demandas e aprovações;
3. criar o backend em `servidor/_core/index.ts` e `servidor/rotas/index.ts` usando Express e tRPC;
4. implementar autenticação local com cookie de sessão segura em `auth-local.ts`;
5. construir o frontend em `cliente/src`, com rotas públicas e protegidas e componentes reutilizáveis;
6. compartilhar configurações críticas em `compartilhado/const.ts` para garantir consistência;
7. validar o código com testes `vitest` e checagens TypeScript.

---

## Tecnologias

### Frontend

- React 19
- TypeScript 5.9
- Vite
- Wouter
- Tailwind CSS
- shadcn/ui
- Recharts
- @tanstack/react-query
- tRPC Client

### Backend

- Node.js 22
- Express
- tRPC Server
- Drizzle ORM
- Zod
- bcrypt
- jose
- dotenv

---

## Estrutura de Pastas

```
nexus_academic/
├── cliente/                    # Frontend React com Vite
├── drizzle/                    # Schema e migrations versionadas do banco
├── servidor/                   # Backend Express e tRPC
├── compartilhado/              # Constantes, tipos e validações compartilhadas
├── docs/                       # Arquitetura, convenções, testes, melhorias, piloto, roteiro e apresentação
├── APRESENTACAO_PROFESSOR.md   # Roteiro curto para defesa do projeto
├── package.json                # Scripts e dependências
├── tsconfig.json               # Configuração TypeScript
├── vite.config.ts              # Configuração Vite
└── README.md                   # Documentação do projeto
```

---

## Pasta a Pasta

### `cliente/`

Esta pasta contém o frontend em React.

- `cliente/publico/`
  - arquivos estáticos expostos diretamente pelo servidor.

- `cliente/src/main.tsx`
  - ponto de entrada do React.
  - inicializa o app e monta no DOM.

- `cliente/src/App.tsx`
  - define o roteamento da aplicação com `wouter`.
  - envolve a UI em providers globais como `ThemeProvider`, `TooltipProvider` e `Toaster`.
  - separa rotas públicas de rotas protegidas por autenticação.

- `cliente/src/index.css`
  - estilos globais e reset CSS.
  - define o design system básico do aplicativo.

- `cliente/src/componentes/`
  - componentes reutilizáveis.
  - `layout/`: componentes de layout como `Navbar`, `Footer` e `AppLayout`.
  - `projects/`: componentes relacionados a projetos e aprovação.
  - `auth/ProtectedRoute.tsx`: bloqueia rotas para usuários não autenticados.
  - `ui/`: componentes compartilhados de interface.

- `cliente/src/funcionalidades/tema/ThemeContext.tsx`
  - gerencia tema claro/escuro da interface.

- `cliente/src/ganchos/`
  - hooks customizados para lógica reutilizável.
  - `useComposition.ts`: composição de funções.
  - `useMobile.tsx`: detecção de dispositivo móvel.
  - `usePersistFn.ts`: mantém funções estáveis entre renderizações.

- `cliente/src/biblioteca/trpc.ts`
  - configura o cliente tRPC para chamadas tipadas ao backend.

- `cliente/src/paginas/`
  - páginas principais da interface.
  - cada arquivo representa uma rota distinta da aplicação.

### `drizzle/`

Define o modelo de dados do banco.

- `drizzle/schema.ts`
  - declara todas as tabelas e seus relacionamentos usando Drizzle ORM.
  - modela entidades como usuários, projetos, competências e solicitações.

- `drizzle/0001_integrity.sql`
  - adiciona constraints de integridade e faz limpeza prévia de duplicatas.
  - impede cadastros repetidos de competências, membros e solicitações pendentes.
  - garante unicidade de e-mails preenchidos.

- `drizzle/0002_projects_fts.sql`
  - cria busca FTS5 para projetos, incluindo título, descrição e tags.

- `drizzle/0003_modelo_dados.sql`
  - adiciona exclusão lógica em projetos, propostas e tarefas.
  - cria `tags`, `project_tags` e `audit_log`.
  - normaliza datas legadas para ISO UTC.
  - recria os gatilhos de FTS respeitando projetos excluídos logicamente.

- `drizzle/0004_editais_chamadas.sql`
  - cria `calls` para editais, chamadas, bolsas, eventos, oficinas e vagas.
  - cria `call_applications` para manifestações de interesse dos alunos.
  - adiciona índices por status, categoria, período, responsável, chamada, usuário e status da inscrição.

- `drizzle/0005_fase_4_completa.sql`
  - cria anexos de projeto, relatórios, tokens de recuperação de senha, fila de e-mails, convites diretos, comentários de revisão, avaliadores, grupos e linhas de pesquisa.
  - amplia o perfil público do usuário com ORCID, Lattes, ResearchGate e preferência de resumo semanal.

O esquema inclui tabelas para:

- usuários (`users`);
- competências (`skills`);
- competências de usuário (`user_skills`);
- projetos de professores (`projects`);
- propostas de alunos (`student_projects`);
- editais e chamadas (`calls`);
- inscrições em chamadas (`call_applications`);
- anexos de projeto (`project_attachments`);
- relatórios e pareceres (`project_reports`, `review_comments`, `project_reviewers`);
- convites diretos (`project_invitations`);
- recuperação de senha e e-mails (`password_reset_tokens`, `email_outbox`);
- grupos e linhas de pesquisa (`research_groups`, `research_lines`);
- tags normalizadas (`tags`, `project_tags`);
- demandas de projeto (`project_skills`);
- membros de projeto (`project_members`);
- solicitações de participação (`participation_requests`);
- eventos de cronograma (`project_timeline`);
- notificações (`notifications`);
- tarefas de projeto (`project_tasks`);
- auditoria institucional (`audit_log`).

### `servidor/`

Contém o backend e a API.

- `servidor/_core/index.ts`
  - inicializa o servidor Express.
  - configura parsers para JSON e URL-encoded.
  - registra rotas de OAuth e proxy de armazenamento.
  - monta o middleware tRPC em `/api/trpc`.
  - em modo dev, integra Vite; em produção, serve arquivos estáticos.

- `servidor/_core/trpc.ts`
  - configura o tRPC com `superjson`.
  - exporta `router`, `publicProcedure`, `protectedProcedure`, `professorProcedure` e `adminProcedure`.
  - `protectedProcedure` exige que o usuário esteja autenticado.
  - `professorProcedure` exige papel `professor` ou `admin`.
  - `adminProcedure` exige que o usuário tenha papel `admin`.

- `servidor/_core/policy.ts`
  - centraliza regras de autorização de projeto, leitura pública e revisão de proposta.
  - reduz checagens manuais espalhadas nos routers.

- `servidor/_core/context.ts`
  - constrói o contexto para cada requisição tRPC.
  - faz leitura do cookie de sessão e busca dados do usuário.

- `servidor/_core/cookies.ts`
  - define as opções do cookie de sessão na aplicação.

- `servidor/_core/oauth.ts`
  - implementa rotas de OAuth para autenticação externa.

- `servidor/_core/storageProxy.ts`
  - gerencia uploads/downloads de arquivos através de proxy.

- `servidor/auth-local.ts`
  - implementa autenticação local.
  - valida senha, gera hash bcrypt e controla bloqueios de login.

- `servidor/repositorios/`
  - concentra o acesso ao banco de dados usando Drizzle.
  - agrupa consultas por domínio: usuários, projetos, competências, propostas, solicitações, tarefas, indicadores, notificações, auditoria, chamadas e funcionalidades acadêmicas da Fase 4.
  - lança erro quando o banco não está disponível.
  - oferece helper de transação para fluxos multi-tabela.
  - sincroniza tags legadas de projeto com as tabelas normalizadas.

- `servidor/dominio/`
  - concentra regras de negócio que antes estavam misturadas às rotas.
  - inclui serviços reais para aprovação de projetos, revisão de propostas de alunos, gestão de editais/chamadas, anexos, relatórios, recuperação de senha, matching, convites, grupos de pesquisa e painel de coordenação.

- `servidor/rotas/`
  - organiza as procedures tRPC por domínio.
  - mantém a API tipada sem centralizar tudo em um único arquivo extenso.

- `servidor/routers.ts`
  - ponte de compatibilidade para imports antigos.
  - reexporta o roteador principal de `servidor/rotas`.

- `servidor/storage.ts`
  - helpers de armazenamento de arquivos.

- `servidor/auth-local.test.ts` e `servidor/auth.logout.test.ts`
  - testes de autenticação e logout.

- `servidor/db.test.ts`
  - testes de fundação com SQLite temporário.
  - valida falha explícita de banco, filtro público de aprovação, rollback transacional, exclusão lógica, tags normalizadas e auditoria.

### `compartilhado/`

Código utilizado tanto pelo frontend quanto pelo backend.

- `compartilhado/const.ts`
  - constantes e whitelists compartilhadas.
  - ex.: áreas temáticas, categorias de competência, nomes de cookie e mensagens de erro.

- `compartilhado/types.ts`
  - tipos TypeScript globais usados por ambas as camadas.

- `compartilhado/esquemas/`
  - schemas Zod compartilháveis entre cliente e servidor.
  - centraliza contratos de entrada de projetos, propostas, membros, competências, solicitações e chamadas.

---

## Fluxo de Funcionamento

### Autenticação

1. O usuário submete email e senha na tela de login.
2. O frontend envia a requisição ao endpoint tRPC `auth.login`.
3. `servidor/auth-local.ts` valida as credenciais e cria um token JWT.
4. O token é gravado como cookie seguro no navegador.
5. Cada requisição tRPC subsequente usa `servidor/_core/context.ts` para carregar o usuário.
6. Rotas protegidas usam `protectedProcedure` para exigir login.

### Projetos e Propostas

- Professores criam e editam projetos.
- Alunos podem criar propostas de projeto.
- Professores e admins revisam propostas e aprovam ou rejeitam.
- Propostas aprovadas podem ser vinculadas a projetos oficiais.
- Os dados são persistidos em tabelas normalizadas no banco.

### Editais e Chamadas

- Visitantes e alunos acessam `/editais` para ver oportunidades publicadas.
- Alunos autenticados manifestam interesse quando a chamada está aberta.
- Professor/admin cria, encerra, remove e acompanha inscrições recebidas.
- Revisões de inscrição geram notificação para o aluno e registro em auditoria.
- O limite de vagas é validado no momento da aprovação.

### Operação do Projeto

- Participantes autorizados acessam `/projetos/:id/operacional`.
- O projeto reúne anexos, relatório parcial/final, comentários de revisão, avaliadores, convites, certificado, tarefas e diário de bordo.
- Professor/admin cria tarefas, define responsável e prazo, registra marcos, reuniões, entregas e publicações no cronograma.
- Professor/admin mantém as decisões administrativas; aluno participa do envio de materiais, acompanhamento e produção acadêmica.

### Matching e Portfólio

- Aluno acessa `/compatibilidade` para encontrar projetos alinhados às próprias competências.
- Visitantes acessam `/pesquisadores` para conhecer perfis públicos, áreas de atuação e vínculos acadêmicos.
- A busca de projetos aceita filtros avançados por competência, tag, período e orientador.

### Gestão Acadêmica

- Professor/admin acessa `/gestao` para acompanhar indicadores, exportar relatórios CSV/PDF, consultar a trilha de auditoria institucional, revisar digest semanal e organizar grupos e linhas de pesquisa.

### Privacidade e Piloto

- Visitantes, alunos e professores podem acessar `/privacidade` sem login.
- O aviso de consentimento explica o uso de dados no protótipo e fica salvo apenas no navegador.
- `docs/PLANO_PILOTO.md` orienta um teste controlado de 4 a 6 semanas, com métricas, riscos e decisões esperadas do professor.

### Proteção de Rotas

- `cliente/src/App.tsx` controla acessos com `ProtectedRoute`.
- Rotas como `/dashboard`, `/perfil`, `/minhas-propostas` e `/admin` exigem autenticação.
- A verificação de papel ocorre tanto no frontend quanto no backend.

### Dados Compartilhados

- `compartilhado/const.ts` mantém listas comuns entre frontend e backend.
- Isso evita divergências entre valores permitidos e validação.

### Modelo de Dados

- `docs/MODELO_DADOS.md` descreve o modelo relacional atualizado até a Fase 4.
- `deletedAt` preserva histórico acadêmico sem exibir registros removidos nas leituras comuns.
- `audit_log` registra decisões sensíveis para rastreabilidade institucional.
- `tags` e `project_tags` preparam filtros reais por tag sem quebrar o campo legado usado pela interface atual.
- As tabelas de Fase 4 completam oportunidades, operação de projetos, recuperação de senha, matching, convites, pesquisadores públicos e gestão acadêmica.

---

## Instalação e Execução

### Requisitos

- Node.js >= 22
- pnpm >= 10
- SQLite/MySQL/TiDB conforme configuração
- Variáveis de ambiente configuradas

### Passos

```bash
pnpm install
copy .env.example .env
pnpm db:push
pnpm seed:demo
pnpm dev
```

Edite o arquivo `.env` local antes de rodar em produção. O `JWT_SECRET` é obrigatório em produção e precisa ter pelo menos 32 caracteres. O `.env` real nunca deve ser commitado; somente o `.env.example` fica versionado como modelo seguro.

### Dados de demonstração

O comando `pnpm seed:demo` prepara uma base local para apresentação com projetos, editais, tarefas, relatório parcial, grupo de pesquisa e três perfis:

| Papel | E-mail | Senha |
|---|---|---|
| Aluno | `aluno.demo@nexus.edu.br` | `Nexus@2026!` |
| Professor | `professor.demo@nexus.edu.br` | `Nexus@2026!` |
| Admin | `admin.demo@nexus.edu.br` | `Nexus@2026!` |

Esses usuários servem apenas para ambiente local de demonstração. Em produção, as contas devem ser criadas com senha própria ou autenticação institucional.

### Produção

```bash
pnpm build
pnpm start
```

### Variáveis de ambiente principais

- `JWT_SECRET`: obrigatório em produção, com pelo menos 32 caracteres.
- `DATABASE_URL`: caminho do banco SQLite/libSQL.
- `PORT`: porta HTTP desejada.
- `CORS_ORIGINS`: origens permitidas, separadas por vírgula. Em desenvolvimento pode ficar vazio para aceitar `localhost` e `127.0.0.1`.
- `LOG_LEVEL`: nível do logger do servidor (`info`, `warn`, `error`, etc.).

### Healthcheck

- `GET /saude`: retorna estado do processo, conexão com o banco, tempo de atividade e `correlationId` para rastrear logs.

---

## Comandos Disponíveis

- `pnpm dev`: inicia servidor de desenvolvimento.
- `pnpm build`: compila o frontend e empacota o backend.
- `pnpm start`: executa a aplicação de produção.
- `pnpm check`: verifica tipos TypeScript.
- `pnpm lint`: executa a análise estática do código.
- `pnpm verificar`: executa lint, checagem de tipos e testes.
- `pnpm format`: formata o código com Prettier.
- `pnpm test`: executa testes.
- `pnpm db:push`: gera e aplica migrações Drizzle.
- `pnpm seed:demo`: cria dados e usuários locais para demonstração.

---

## Considerações Finais

Este projeto foi concebido como uma plataforma completa de PD&I para um ambiente acadêmico, combinando:

- experiência de usuário responsiva;
- autenticação e autorização segura;
- arquitetura de dados bem definida;
- integração entre frontend e backend tipados.

Ele pode ser apresentado ao professor como uma solução robusta e extensível para gestão de projetos acadêmicos.

### Rotas da API (tRPC)

| Namespace         | Procedures                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`            | `me`, `logout`, `login`, `register`, `checkPasswordStrength`                                                                                            |
| `projects`        | `list`, `byId`, `create`, `update`, `delete`, `myProjects`, `addMember`, `removeMember`, `addSkill`, `removeSkill`, `addTimelineEvent`, `becomeAdvisor` |
| `projectApproval` | `submit`, `approve`, `reject`, `resubmit`, `listPending`                                                                                                |
| `studentProjects` | `create`, `submit`, `listMine`, `listPending`, `review`, `deleteDraft`                                                                                  |
| `requests`        | `create`, `listByProject`, `myRequests`, `allPending`, `review`, `delete`                                                                               |
| `calls`           | `list`, `byId`, `manageList`, `create`, `update`, `delete`, `applyToCall`, `myApplications`, `applicationsByCall`, `reviewApplication`                  |
| `phase4`          | `searchProjects`, `publicResearchers`, `publicResearcher`, `requestPasswordReset`, `resetPassword`, `matches`, `listAttachments`, `createAttachment`, `downloadAttachment`, `deleteAttachment`, `listReports`, `createReport`, `submitReport`, `reviewReport`, `inviteStudent`, `projectInvitations`, `myInvitations`, `respondInvitation`, `addReviewComment`, `reviewComments`, `assignReviewer`, `projectReviewers`, `createResearchGroup`, `researchGroups`, `coordination`, `exportProjectsCsv`, `exportProjectsPdf`, `certificatePdf`, `weeklyDigestPreview`, `updateDigestPreference` |
| `projectTasks`    | `list`, `create`, `updateStatus`, `delete`                                                                                                              |
| `skills`          | `list`, `create`, `delete`, `mySkills`, `addToProfile`, `removeFromProfile`                                                                             |
| `dashboard`       | `stats`                                                                                                                                                 |
| `profile`         | `get`, `update`                                                                                                                                         |
| `admin`           | `users`, `updateUserRole`, `allProjects`                                                                                                                |
| `notifications`   | `listMine`, `markAsRead`                                                                                                                                |

---

## Decisões para o Professor

Antes das próximas fases, estas decisões precisam ser tomadas com o responsável pelo projeto:

1. Onde a aplicação vai rodar: servidor da FATEC, VPS, Vercel/Railway ou outro ambiente?
2. SQLite continuará suficiente ou haverá necessidade de Postgres/libSQL gerenciado?
3. Anexos ficarão em disco local, MinIO/S3 institucional ou outro storage?
4. Quantos professores usarão o sistema no primeiro semestre de uso?
5. A instituição terá alunos menores de 18 anos no sistema?
6. O login será local ou haverá integração com autenticação institucional?
7. Existe SMTP institucional para recuperação de senha e notificações?
8. O portfólio será público na internet ou restrito a usuários autenticados?
9. Por quanto tempo projetos e anexos de ex-alunos serão mantidos?
10. Qual é o prazo real da equipe para concluir as próximas fases?

---

## Licença

MIT — Projeto Integrador FATEC Pompéia · 2026
