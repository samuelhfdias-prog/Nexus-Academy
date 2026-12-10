# Nexus Academic — estrutura do código e skills usadas

Documento de referência. Descreve o que existe **hoje** no repositório (branch
`main` após o PR #8) e como as skills do Claude foram e podem ser usadas para
manter o projeto. O que não foi verificado está marcado como tal.

Sumário: [1. Visão geral](#1-visão-geral) · [2. Estrutura de pastas](#2-estrutura-de-pastas)
· [3. Back-end](#3-back-end) · [4. Banco de dados](#4-banco-de-dados) ·
[5. Front-end](#5-front-end) · [6. Funcionalidades-chave](#6-funcionalidades-chave)
· [7. Segurança](#7-segurança) · [8. Testes e CI](#8-testes-e-ci) ·
[9. Execução, variáveis e deploy](#9-execução-variáveis-e-deploy) ·
[10. Skills](#10-skills) · [11. Pendências e limites](#11-pendências-e-limites)

---

## 1. Visão geral

Plataforma de gestão de projetos de PD&I da FATEC Pompéia. Três papéis:
**aluno**, **professor** (professora) e **admin**. A marca na interface é
**Nexus Academic** (o repositório e o projeto na Vercel se chamam
`nexus-academy`).

| Camada      | Tecnologia                                                                 |
| ----------- | -------------------------------------------------------------------------- |
| Front-end   | React 19, Vite 7, Tailwind v4, shadcn/ui, wouter (rotas), TanStack Query   |
| API         | tRPC 11 (superjson) sobre Express                                          |
| Validação   | zod 4                                                                      |
| Banco       | Drizzle ORM + SQLite/libSQL (arquivo local ou Turso)                       |
| PDF         | jsPDF + qrcode (carregados sob demanda)                                    |
| Testes      | Vitest (unitários/integração), Playwright + axe-core (E2E, acessibilidade) |
| Gerenciador | pnpm 10.4.1                                                                |

Fluxo de dados: `pages (React) → trpc client → server/api/<domínio>.ts →
server/services/* (regras) → server/db/* (consultas) → SQLite/libSQL`.

## 2. Estrutura de pastas

```
client/                 front-end (Vite)
  src/pages/            uma tela por rota
  src/components/       layout, auth, admin, projects, ui (shadcn)
  src/lib/              trpc, format (BRL/duração), participationPdf, utils
  src/hooks/ contexts/  hooks e tema
  src/_core/hooks/      useAuth
server/
  _core/                infraestrutura: app Express, trpc, authz, env, logger,
                        mailer, rateLimit, cookies, demoGuard, dev/start
  api/                  um router tRPC por domínio (17 arquivos)
  services/             regras de negócio (lançam DomainError)
  db/                   consultas Drizzle por tabela/domínio
  demo.ts               banco efêmero da demonstração (Vercel)
  routers.ts            agrega os routers; exporta o tipo AppRouter
shared/                 código comum cliente/servidor (csv, report, password,
                        const, types, demo)
drizzle/                schema.ts, relations.ts e migrações 0000–0007
scripts/                migrate, seed, backup, retention, build-vercel
e2e/                    specs Playwright + fixtures/helpers
deploy/oracle/          docker-compose + Caddy + setup (Oracle Always Free)
docs/                   decisions.md, deploy.md e este arquivo
.github/workflows/      ci.yml (verify, e2e, docker)
Dockerfile, render.yaml, vercel.json   alvos de deploy
```

## 3. Back-end

### 3.1 Routers tRPC (`server/routers.ts`)

`system`, `auth`, `projects`, `projectApproval`, `studentProjects`, `requests`,
`projectTasks`, `skills`, `dashboard`, `profile`, `admin`, `notifications`,
`finance`, `timeEntries`, `reports`, `recommendations`, `indicators`,
`privacy`.

### 3.2 Autorização

- Procedures: `publicProcedure`, `protectedProcedure`, `professorProcedure`
  (professor ou admin), `adminProcedure` (`server/_core/trpc.ts`).
- Helpers de recurso em `server/_core/authz.ts`:
  `requireProjectManager` (dono do projeto ou admin) e
  `requireProjectParticipant` (membro, dono ou admin).
- Serviços lançam `DomainError` (`badRequest`, `forbidden`, `notFound`), que é
  convertido em `TRPCError`.
- Matriz de permissões testada em `server/authz-matrix.test.ts`.

### 3.3 Serviços (`server/services`)

| Arquivo                 | Responsabilidade                                       |
| ----------------------- | ------------------------------------------------------ |
| `projectService`        | ciclo de vida do projeto e membros                     |
| `studentProjectService` | proposta de projeto do aluno e revisão                 |
| `timeEntryService`      | validação e registro de horas; notifica o responsável  |
| `reportService`         | gera o comprovante, código, hash e verificação pública |
| `passwordResetService`  | redefinição de senha                                   |
| `recommendationService` | recomendação aluno↔projeto com motivos explicados     |
| `indicatorService`      | KPIs, lacuna de competências e alertas automáticos     |
| `auditService`          | trilha de auditoria (LGPD, art. 37)                    |
| `privacyService`        | exportação dos dados e exclusão da conta pelo titular  |
| `retentionService`      | retenção e descarte nos prazos de `shared/privacy.ts`  |

`server/services/matching.ts` concentra a pontuação (funções puras, testadas):
70% competências (obrigatória pesa 1, desejável 0,5; nível avançado 1,
intermediário 0,85, básico 0,6), 20% termos em comum entre a descrição do
projeto e a bio/interesses do aluno, 10% mesma área temática. Abaixo de 15
pontos nada é sugerido. Os alertas (`deriveAlerts`) também são puros: orçamento
acima de 100% ou de 80%, tarefas atrasadas, horas pendentes há mais de 7 dias,
projeto ativo sem atividade há 21 dias e gasto sem comprovação.

### 3.4 Regra de ouro das transações

Dentro de `db.transaction(async tx => …)` use **somente** `tx`
(`DbOrTx`), nunca `getDb()`: o cliente SQLite tem mutex e uma segunda conexão
causa deadlock (timeout de 15 s).

### 3.5 Convenções de dados

- Dinheiro em **centavos inteiros**; formatação em `client/src/lib/format.ts`.
- Datas `AAAA-MM-DD`, validadas por `ymd`/`isValidYmd`. O servidor tolera ±1 dia
  porque o navegador envia a data local (UTC-3) e o servidor compara em UTC.

## 4. Banco de dados

### 4.1 Tabelas (17)

`users`, `skills`, `user_skills`, `projects`, `student_projects`,
`project_skills`, `project_members`, `participation_requests`,
`project_timeline`, `notifications`, `project_tasks`, `password_reset_tokens`,
`rate_limits`, `project_budgets`, `project_expenses`, `time_entries`,
`participation_reports`.

### 4.2 Migrações (`drizzle/`)

| #    | Conteúdo                                                                                      |
| ---- | --------------------------------------------------------------------------------------------- |
| 0000 | esquema inicial                                                                               |
| 0001 | versão de sessão (revogação de tokens)                                                        |
| 0002 | integridade, notificações, redefinição de senha                                               |
| 0003 | rate limit em banco                                                                           |
| 0004 | financeiro, horas de dedicação, relatórios de participação                                    |
| 0005 | 8 índices em chaves estrangeiras + gatilhos de integridade                                    |
| 0006 | horário e link de comprovação nas horas; nº do documento e link do comprovante nas despesas   |
| 0007 | LGPD: tabela `audit_log` imutável, aceite da política e exclusão na conta, nascimento apagado |

A 0005 foi escrita à mão (`drizzle-kit generate --custom`). Os gatilhos **não
aparecem em `schema.ts`**. Eles garantem: datas válidas, teto de 16 h por dia,
conteúdo de hora aprovada imutável, ninguém aprova a própria hora, snapshot do
relatório imutável e revogação irreversível. A 0006 segue o mesmo padrão:
horário `HH:MM` válido e sem passar da meia-noite, sem sobreposição de horários
do mesmo aluno no mesmo dia, horário e comprovação congelados após a aprovação
e links só `http(s)` com até 500 caracteres. O Drizzle encapsula o erro de
gatilho como "Failed query" e a mensagem fica em `err.cause`.

### 4.3 Armazenamento por ambiente

| Cenário                | Armazenamento                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| Uma máquina            | arquivo SQLite local (WAL)                                                                                  |
| Várias instâncias      | Turso/libSQL (`DATABASE_URL=libsql://…` + `DATABASE_AUTH_TOKEN`); na Vercel, também `NEXUS_MODE=production` |
| Demonstração na Vercel | SQLite efêmero em `/tmp`, recriado a cada _cold start_                                                      |

## 5. Front-end

### 5.1 Rotas (`client/src/App.tsx`)

| Rota                                                                                                                      | Acesso                                    |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `/`, `/projetos`, `/projetos/:id`, `/sobre`, `/competencias`, `/login`, `/registro`, `/esqueci-senha`, `/redefinir-senha` | público                                   |
| `/verificar/:codigo`                                                                                                      | público (verificação do comprovante)      |
| `/privacidade`                                                                                                            | público (política de privacidade)         |
| `/dashboard`, `/perfil`, `/minhas-horas`, `/projetos/:id/horas`, `/projetos/:id/financeiro`, `/projetos/:id/editar`       | autenticado (a API restringe por projeto) |
| `/projetos/novo`, `/aprovacoes`, `/indicadores`                                                                           | professor ou admin                        |
| `/minhas-propostas`                                                                                                       | aluno                                     |
| `/admin`                                                                                                                  | admin                                     |

### 5.2 Páginas

Home, About, Projects, ProjectDetail, ProjectForm, ProjectApprovals,
ProjectFinance, ProjectHours, MinhasHoras, MinhasPropostas, Dashboard, Profile,
Skills, Admin, Indicadores, Privacidade, Login, Register, ForgotPassword, ResetPassword,
VerificarRelatorio, NotFound.

### 5.3 Acessibilidade e UI

- axe-core (WCAG 2.0–2.2 AA) sem violações sérias/críticas; além disso, o E2E
  **exige** `heading-order`, `region` e `page-has-heading-one` nas telas
  cobertas.
- Estrutura de títulos: um `h1` por página; seções diretamente sob ele são `h2`.
- Link "Pular para o conteúdo", menu mobile operável por teclado, nenhuma tela
  com rolagem horizontal em 390 px.
- Banner de demonstração é um landmark `<aside>`; no celular as contas de teste
  ficam recolhidas.

## 6. Funcionalidades-chave

**Horas de dedicação.** O aluno registra horas (duração `1:30`, `2h`, `45m`;
máx. 16 h/dia). O responsável aprova ou rejeita (com motivo). Só horas
**aprovadas** entram no comprovante. O responsável recebe a notificação
"Horas para aprovar" (uma não lida por projeto) e vê o alerta no dashboard e na
página do projeto.

**Financeiro.** Orçamento por projeto, lançamento de gastos por categoria,
resumo por categoria (participação no total) e por mês, exportação CSV. Acesso
só para o responsável do projeto ou admin.

**Comprovante de participação.** PDF com atividades concluídas, período e horas.
Código `NX-XXXX-XXXX-XXXX` (alfabeto de 31 caracteres, ~59 bits), snapshot em
JSON e hash SHA-256. A página pública `/verificar/:codigo` (30 req/min por IP)
detecta PDF alterado, registro adulterado e revogação, sem expor e-mail. Um
comprovante revogado deixa de mostrar o conteúdo.

## 7. Segurança

Auditoria completa, riscos residuais e checklist para dados reais:
[`auditoria-seguranca.md`](auditoria-seguranca.md). LGPD (trilha de
auditoria, direitos do titular, retenção): [`lgpd.md`](lgpd.md).

- Sessão por JWT em cookie `httpOnly`; `JWT_SECRET` obrigatório em produção (≥ 32 bytes);
  logout revoga todos os tokens do usuário (coluna `sessionVersion`).
- Senhas conforme NIST SP 800-63B (frase-senha, lista de senhas comuns).
- `helmet` com CSP (`script-src 'self'`), rate limit (memória ou tabela
  `rate_limits`) e `TRUST_PROXY` para IP real atrás de proxy.
- `?next=` externo é ignorado (sem _open redirect_).
- Gatilhos no banco como segunda barreira de integridade (seção 4.2).
- A demonstração pública mantém credenciais públicas **por decisão**
  (`admin@demo.nexus`, `professora@demo.nexus`, `aluno@demo.nexus`); em
  produção real defina `DEMO_PASSWORD` (o build da Vercel então oculta as
  credenciais no banner).

## 8. Testes e CI

| Comando             | O que roda                             |
| ------------------- | -------------------------------------- |
| `pnpm check`        | `tsc` do app e dos testes              |
| `pnpm lint`         | ESLint (0 erros, 0 avisos)             |
| `pnpm format:check` | Prettier                               |
| `pnpm test`         | Vitest: 476 testes em 17 arquivos      |
| `pnpm build`        | build de produção (cliente + servidor) |
| `pnpm test:e2e`     | Playwright contra o build (35 testes)  |

Specs E2E: `acessibilidade`, `conta`, `financeiro-horas`, `participacao`,
`proposta`. Testes de Vitest úteis: `authz-matrix`, `integridade-banco`,
`financeiro-horas`, `security`, `hardening`, `demo-seed`.

CI (`.github/workflows/ci.yml`): `verify` (check, lint, format, test, build),
`e2e` e `docker` (build da imagem + _smoke test_ em `/healthz`).

Rodar o E2E fora do CI com o Chromium já instalado:

```bash
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm exec playwright test --trace off
```

## 9. Execução, variáveis e deploy

```bash
pnpm install
pnpm db:migrate        # aplica as migrações
pnpm db:seed           # cria o primeiro admin (usa SEED_ADMIN_*)
pnpm dev               # desenvolvimento
pnpm build && pnpm start
pnpm db:backup         # backup do banco
```

Variáveis (veja `.env.example`): `JWT_SECRET`, `NODE_ENV`, `PORT`,
`DATABASE_URL` (+ `DATABASE_AUTH_TOKEN` no Turso), `RATE_LIMIT_STORE`,
`VITE_APP_ID`, `TRUST_PROXY`, `APP_URL`, `SMTP_URL`, `MAIL_FROM`, `LOG_LEVEL`,
`SEED_ADMIN_*`, analytics opcional (`VITE_ANALYTICS_*`). Só no deploy da Vercel: `NEXUS_MODE` (`production` exige Turso), `DEMO_PASSWORD` (se definida, as credenciais de teste deixam de aparecer no banner).

Deploy (detalhes em `docs/deploy.md`): Oracle Cloud Always Free
(`deploy/oracle`), Render (`render.yaml`), Railway, e Vercel só para
demonstração (`vercel.json`, `scripts/build-vercel.mjs`).

## 10. Skills

### 10.1 O que é e como usar

Uma skill é um conjunto de instruções que o Claude carrega quando a tarefa
pede; ela muda **como** o trabalho é feito, não o que o Claude consegue fazer.
Há três jeitos de usar (fonte: _Guia das suas skills no Claude_, 9/12/2026):

1. **Pedido normal**: descreva a tarefa; se combinar com a descrição de uma
   skill, ela é carregada sozinha.
2. **Pelo nome**: cite a skill ou use o comando de barra, por exemplo
   `/design:design-critique`.
3. **Com dados**: quase todas funcionam sem conectores; envie arquivo, print ou
   cole o texto. Conectores só ampliam o alcance.

Cuidados do próprio guia: skills que agem fora da conversa (CRM, e-mail,
navegador) só enviam ou alteram algo quando você pede ou aprova; finanças, RH e
jurídico produzem material para revisão profissional; `deep-research` e modos
com vários agentes são os mais caros.

### 10.2 Skills efetivamente usadas neste projeto

| Skill                    | Uso                                                                         | Resultado                                 |
| ------------------------ | --------------------------------------------------------------------------- | ----------------------------------------- |
| `data:write-query`       | análise do banco e ajuste de integridade                                    | migração 0005 (índices + gatilhos), PR #7 |
| `design:design-critique` | crítica do site publicado (visitante, aluno, professora; desktop e celular) | ajustes do PR #8 e desta rodada           |

Como pedir (exemplos reais usados):

```
/data:write-query analise o banco já criado e ajuste os dados necessários …
/design-critique analisar o site <URL> (desktop e celular, visitante, aluno, professora)
```

### 10.3 Skills do guia relevantes para este código

Filtro feito a partir dos 12 pacotes do guia. As colunas dizem se a skill foi
**invocada** nesta rodada ou se apenas os mesmos critérios foram aplicados à mão.

| Skill                                          | Serve para                                                        | Como pedir                                      | Situação nesta rodada                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------- |
| `design:accessibility-review`                  | auditoria WCAG 2.1 AA (contraste, teclado, toque, leitor de tela) | "Esta tela é acessível?"                        | **não invocada**; critérios equivalentes aplicados com axe-core no E2E           |
| `design:ux-copy`                               | textos de interface, erros, estados vazios                        | "O que este botão deveria dizer?"               | **não invocada**; revisão manual de textos (achou "Nexus Academy" no PDF)        |
| `design:design-system`                         | auditar nomes e valores fixos de componentes                      | "Audita os valores fixos dos meus componentes." | não usada; sugerida (há cores fixas como `text-gray-900` ao lado de tokens)      |
| `design:design-handoff`                        | especificação para devs                                           | "Faz o handoff desta tela."                     | não aplicável (não há Figma)                                                     |
| `data:validate-data`                           | revisar uma análise antes de apresentar                           | "Confira esta análise antes da reunião."        | útil para os números do dashboard; não usada                                     |
| `data:sql-queries`                             | SQL correto e performático por dialeto                            | "Otimiza esta query lenta."                     | útil para `server/db/*`; não usada                                               |
| `pdf`                                          | juntar, extrair, preencher PDFs                                   | "Extrai o texto deste PDF."                     | útil para testar o comprovante; não usada (testes cobrem o PDF)                  |
| `artifact-emulator`                            | abrir e conferir uma página publicada                             | "Me mostra como ficou no celular."              | não usada; o rastreio usou Playwright direto                                     |
| `code-review` / `security-review` / `simplify` | revisão do diff, segurança e limpeza                              | `/code-review`, `/security-review`, `/simplify` | **não invocadas** nesta rodada; a auditoria de segurança foi feita antes (PR #4) |
| `deep-research`                                | pesquisa ampla com fontes                                         | "Faz uma pesquisa aprofundada sobre …"          | não usada; consome muito                                                         |

Skills do guia **sem relação** com este repositório (vendas, RH, finanças
contábeis, Figma, produtividade, etc.) foram ignoradas de propósito.

### 10.4 Skills do anexo do guia (site central-material)

O guia verificou um site de terceiros e aprovou 3 skills, mas informa que elas
**ainda não estão salvas** na conta: `conselho-decisao`, `entrega-verificada` e
`pagina-interativa`. Não estavam disponíveis nesta sessão e **não foram usadas**.
A skill `preview-site` foi rejeitada no guia por risco de uso. A regra do guia
vale para qualquer skill de terceiros: leia o `SKILL.md` inteiro antes de
instalar.

## 11. Pendências e limites

**Decisões suas, em aberto**

- Excluir um projeto apaga gastos e horas em cascata; excluir um usuário
  apagaria horas e relatórios; gestores podem reverter aprovações.
- Links sociais do rodapé: os ícones de GitHub e LinkedIn apontavam para
  `github.com` e `linkedin.com` (páginas iniciais) e foram removidos. Informe os
  endereços reais para recolocá-los.
- Nome da marca: "Nexus Academic" na interface contra "Nexus Academy" no nome do
  repositório e do projeto Vercel. Decida qual é o oficial.

**Operacionais**

- O projeto Vercel `nexus-academy-deploy` falha em todo merge e pode ser
  apagado; remover também o token inválido salvo.
- Os dados da demonstração são efêmeros. Dados reais exigem Turso
  (na Vercel, com `NEXUS_MODE=production`); isso nunca foi validado contra um Turso real.

**Não verificado**

- Comportamento em aparelhos reais e com leitor de tela (só Chromium headless).
- Formato exibido do campo de data: o widget nativo segue o idioma do navegador;
  o valor enviado é sempre `AAAA-MM-DD`, então não há risco de dado.

**Aceito como está**

- Metade direita do hero vazia no desktop (escolha estética).
- Lista de "Registros" em Minhas Horas já separa título e descrição em duas
  linhas.
