<div align="center">

[English](README.md) | **Português**

</div>

# Nexus Academic — Plataforma de Gestão de PD&I

> Plataforma integrada para gestão e visibilidade de projetos de Pesquisa, Desenvolvimento e Inovação da FATEC Pompéia.

---

## Índice

1. [Visão Geral](#visão-geral)
2. [Objetivo do Projeto](#objetivo-do-projeto)
3. [Como o Projeto Foi Desenvolvido](#como-o-projeto-foi-desenvolvido)
4. [Tecnologias](#tecnologias)
5. [Estrutura de Pastas](#estrutura-de-pastas)
6. [Pasta a Pasta](#pasta-a-pasta)
7. [Fluxo de Funcionamento](#fluxo-de-funcionamento)
8. [Instalação e Execução](#instalação-e-execução)
9. [Comandos Disponíveis](#comandos-disponíveis)
10. [Considerações Finais](#considerações-finais)

---

## Arquitetura em uma visão

```mermaid
flowchart LR
    U["Usuários"] --> W["React + tRPC Client"]
    W --> A["Express + tRPC Server"]
    A --> S["Autenticação + RBAC"]
    A --> O["Drizzle ORM"]
    O --> D[("Banco relacional")]
```

## Visão Geral

O **Nexus Academic** é uma aplicação full stack que permite o gerenciamento de projetos de pesquisa e desenvolvimento dentro de uma instituição acadêmica.

Ela integra:

- cadastro e autenticação de usuários;
- gestão de projetos de professores;
- submissão e revisão de propostas de alunos;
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

## Como o Projeto Foi Desenvolvido

O desenvolvimento seguiu estas etapas principais:

1. montar a estrutura de projeto com `pnpm`, `vite`, `React` e `TypeScript`;
2. projetar o esquema de dados em `drizzle/schema.ts` para refletir usuários, projetos, demandas e aprovações;
3. criar o backend em `server/_core/index.ts` e `server/routers.ts` usando Express e tRPC;
4. implementar autenticação local com cookie de sessão segura em `auth-local.ts`;
5. construir o frontend em `client/src`, com rotas públicas e protegidas e componentes reutilizáveis;
6. compartilhar configurações críticas em `shared/const.ts` para garantir consistência;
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
├── client/src/          # Frontend React + Vite (páginas, componentes, hooks)
├── drizzle/             # Schema, relações e migrações SQL versionadas
├── server/
│   ├── _core/           # App, tRPC, sessão, env, logger, e-mail
│   ├── api/             # Routers tRPC, um arquivo por domínio
│   ├── services/        # Regras de negócio com várias etapas (transações)
│   ├── db/              # Acesso a dados, um módulo por domínio
│   └── data/            # Lista de senhas comuns (SecLists, MIT)
├── shared/              # Código comum a cliente e servidor (constantes, política de senha)
├── scripts/seed.ts      # Cria o primeiro admin e competências básicas
└── docs/decisions.md    # Decisões de segurança e de produto
```

---

## Pasta a Pasta

### `client/`

Esta pasta contém o frontend em React.

- `client/public/`
  - arquivos estáticos expostos diretamente pelo servidor.

- `client/src/main.tsx`
  - ponto de entrada do React.
  - inicializa o app e monta no DOM.

- `client/src/App.tsx`
  - define o roteamento da aplicação com `wouter`.
  - envolve a UI em providers globais como `ThemeProvider`, `TooltipProvider` e `Toaster`.
  - separa rotas públicas de rotas protegidas por autenticação.

- `client/src/index.css`
  - estilos globais e reset CSS.
  - define o design system básico do aplicativo.

- `client/src/components/`
  - componentes reutilizáveis.
  - `layout/`: componentes de layout como `Navbar`, `Footer` e `AppLayout`.
  - `projects/`: componentes relacionados a projetos e aprovação.
  - `auth/ProtectedRoute.tsx`: bloqueia rotas para usuários não autenticados.
  - `ui/`: componentes compartilhados de interface.

- `client/src/contexts/ThemeContext.tsx`
  - gerencia tema claro/escuro da interface.

- `client/src/hooks/`
  - hooks customizados para lógica reutilizável.
  - `useComposition.ts`: composição de funções.
  - `useMobile.tsx`: detecção de dispositivo móvel.
  - `usePersistFn.ts`: mantém funções estáveis entre renderizações.

- `client/src/lib/trpc.ts`
  - configura o cliente tRPC para chamadas tipadas ao backend.

- `client/src/pages/`
  - páginas principais da interface.
  - cada arquivo representa uma rota distinta da aplicação.

### `drizzle/`

Define o modelo de dados do banco.

- `drizzle/schema.ts`
  - declara todas as tabelas e seus relacionamentos usando Drizzle ORM.
  - modela entidades como usuários, projetos, competências e solicitações.

O esquema inclui tabelas para:

- usuários (`users`);
- competências (`skills`);
- competências de usuário (`user_skills`);
- projetos de professores (`projects`);
- propostas de alunos (`student_projects`);
- demandas de projeto (`project_skills`);
- membros de projeto (`project_members`);
- solicitações de participação (`participation_requests`);
- eventos de cronograma (`project_timeline`);
- notificações (`notifications`);
- tarefas de projeto (`project_tasks`).

### `server/`

- `server/_core/app.ts`: monta o Express (cabeçalhos de segurança, logs, `/healthz`, tRPC e arquivos estáticos).
- `server/_core/index.ts`: inicia o servidor e faz o encerramento limpo.
- `server/_core/trpc.ts`: procedures `public`, `protected`, `professor`, `admin` e rate limit.
- `server/_core/sdk.ts` e `context.ts`: sessão em cookie httpOnly com revogação (`sessionVersion`).
- `server/_core/authz.ts`: regras de permissão por recurso (responsável, membro, admin).
- `server/api/*`: routers tRPC por domínio. `server/routers.ts` apenas os agrega.
- `server/services/*`: operações compostas e transacionais (aprovação de proposta, orientador, redefinição de senha).
- `server/db/*`: consultas Drizzle por domínio. `server/db/client.ts` serializa o acesso ao SQLite.
- `server/auth-local.ts`: senha (bcrypt, política NIST), login e bloqueio progressivo.
- Testes: `security.test.ts` e `phase2.test.ts` rodam contra um SQLite real temporário.

### `shared/`

Código utilizado tanto pelo frontend quanto pelo backend.

- `shared/const.ts`
  - constantes e whitelists compartilhadas.
  - ex.: áreas temáticas, categorias de competência, nomes de cookie e mensagens de erro.

- `shared/types.ts`
  - tipos TypeScript globais usados por ambas as camadas.

---

## Fluxo de Funcionamento

### Autenticação

1. O usuário submete email e senha na tela de login.
2. O frontend envia a requisição ao endpoint tRPC `auth.login`.
3. `server/auth-local.ts` valida as credenciais e `server/_core/sdk.ts` cria um token JWT de 7 dias.
4. O token é gravado como cookie seguro no navegador.
5. Cada requisição tRPC subsequente usa `server/_core/context.ts` para carregar o usuário.
6. Rotas protegidas usam `protectedProcedure` para exigir login.

### Projetos e Propostas

- Professores criam e editam projetos.
- Alunos podem criar propostas de projeto.
- Professores revisam propostas de alunos; projetos pendentes são aprovados somente por admins.
- Propostas aprovadas podem ser vinculadas a projetos oficiais.
- Os dados são persistidos em tabelas normalizadas no banco.

### Proteção de Rotas

- `client/src/App.tsx` controla acessos com `ProtectedRoute`.
- Rotas como `/dashboard`, `/perfil`, `/minhas-propostas` e `/admin` exigem autenticação.
- A verificação de papel ocorre tanto no frontend quanto no backend.

### Dados Compartilhados

- `shared/const.ts` mantém listas comuns entre frontend e backend.
- Isso evita divergências entre valores permitidos e validação.

---

## Instalação e Execução

### Requisitos

- Node.js 22+ e pnpm 10 (versão fixada em `packageManager`)
- SQLite via libSQL (arquivo único; rode **uma** instância do servidor por arquivo de banco)

### Primeira configuração

```bash
pnpm install
cp .env.example .env        # defina JWT_SECRET (obrigatório em produção)
pnpm db:migrate
SEED_ADMIN_EMAIL=voce@fatec.sp.gov.br SEED_ADMIN_PASSWORD='uma frase longa e única' pnpm db:seed
pnpm dev
```

O cadastro público sempre cria alunos. Professores são promovidos em **/admin**. A seed é a única
forma de criar o primeiro administrador.

### Produção

```bash
pnpm build
NODE_ENV=production JWT_SECRET=... pnpm start
```

---

## Deploy

Veja [docs/deploy.md](docs/deploy.md) (imagem Docker, blueprint do Render, Railway, custos e limitações). Exige um provedor com disco persistente; plataformas serverless perderiam o banco SQLite.

---

## Comandos Disponíveis

| Comando                             | O que faz                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Servidor de desenvolvimento                                                                                               |
| `pnpm build`                        | Compila o frontend e empacota o backend em `dist/`                                                                        |
| `pnpm start`                        | Executa o build de produção                                                                                               |
| `pnpm check`                        | TypeScript (app e testes)                                                                                                 |
| `pnpm lint`                         | ESLint (TypeScript, React Hooks, acessibilidade)                                                                          |
| `pnpm format` / `pnpm format:check` | Prettier                                                                                                                  |
| `pnpm test`                         | Vitest: testes unitários e de integração em SQLite real, incluindo a matriz de autorização                                |
| `pnpm test:e2e`                     | Playwright: fluxos completos + auditoria de acessibilidade (axe-core) sobre o build de produção (rode `pnpm build` antes) |
| `pnpm db:generate`                  | Gera migração a partir do schema (só em desenvolvimento)                                                                  |
| `pnpm db:migrate`                   | Aplica migrações pendentes (`db:push` é um alias)                                                                         |
| `pnpm db:seed`                      | Cria o primeiro admin e as competências básicas (idempotente)                                                             |

O CI (GitHub Actions) roda install com lockfile congelado, check, lint, verificação de formatação,
testes e build e, em seguida, o job de E2E (Playwright + axe-core). Rode `pnpm audit` antes de cada
release; correções de dependências transitivas ficam em `pnpm.overrides`.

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
| `auth`            | `me`, `login`, `register`, `logout`, `requestPasswordReset`, `resetPassword`                                                                            |
| `projects`        | `list`, `byId`, `create`, `update`, `delete`, `myProjects`, `addMember`, `removeMember`, `addSkill`, `removeSkill`, `addTimelineEvent`, `becomeAdvisor` |
| `projectApproval` | `submit`, `approve`, `reject`, `resubmit`, `listPending`                                                                                                |
| `studentProjects` | `create`, `submit`, `listMine`, `listPending`, `review`, `deleteDraft`                                                                                  |
| `requests`        | `create`, `listByProject`, `myRequests`, `allPending`, `review`, `delete`                                                                               |
| `projectTasks`    | `list`, `create`, `updateStatus`, `delete`                                                                                                              |
| `skills`          | `list`, `create`, `delete`, `mySkills`, `addToProfile`, `removeFromProfile`                                                                             |
| `dashboard`       | `stats`                                                                                                                                                 |
| `profile`         | `get`, `update`                                                                                                                                         |
| `notifications`   | `list`, `unreadCount`, `markAsRead`, `markAllAsRead`                                                                                                    |
| `admin`           | `users`, `updateUserRole`, `allProjects`, `createPasswordResetLink`                                                                                     |

Verificação de saúde: `GET /healthz`.

---

## Licença

MIT — Projeto Integrador FATEC Pompéia · 2026
