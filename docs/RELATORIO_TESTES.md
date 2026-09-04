# Relatório de Testes

## Baseline inicial da Fase 0

Data da medição: 2026-09-03.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm install` | Passou | Foi necessário liberar rede no ambiente do Codex. |
| `pnpm check` | Passou | TypeScript sem emissão antes dos novos ajustes de qualidade. |
| `pnpm test` | Passou | 4 arquivos de teste, 62 testes passando. |

## Verificação final da Fase 0

Data da medição: 2026-09-03.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes em sequência. |
| `pnpm lint` | Passou | 0 erros e 72 avisos conhecidos, registrados como dívida técnica para fases futuras. |
| `pnpm check` | Passou | TypeScript com `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes` ativos. |
| `pnpm test` | Passou | 6 arquivos de teste, 68 testes passando. |
| `pnpm build` | Passou | Build de produção gerado; há aviso de bundle grande para futura divisão de código. |

## Cobertura relevante

- `servidor/auth-local.test.ts`: valida força de senha, bcrypt cost 12, mensagens anti-enumeração, bloqueio temporário e retorno sem `passwordHash` no login local.
- `servidor/db.test.ts`: valida falha explícita de banco, ocultação de projetos pendentes na listagem pública e rollback na aprovação de proposta.
- `servidor/nexus.test.ts`: valida rotas tRPC básicas de autenticação, projetos, competências, dashboard, administração e solicitações.
- `servidor/auth.logout.test.ts`: valida limpeza do cookie de sessão no logout.
- `servidor/fluxos-caracterizacao.test.ts`: caracteriza jornadas principais de login, criação de projeto por professor, proposta de aluno, aprovação da proposta e solicitação de participação.
- `cliente/src/test/smoke.test.tsx`: valida o ambiente inicial de teste do cliente com React Testing Library e jsdom.

## Avisos conhecidos

- Os testes imprimem aviso de OAuth sem `OAUTH_SERVER_URL`; isso não quebra a suíte atual.
- O Git local imprime aviso de permissão em `C:\Users\samue/.config/git/ignore`; isso não altera o resultado dos testes.
- O lint ainda aponta avisos herdados do código existente, principalmente `any`, variáveis não utilizadas e não-null assertions. Eles foram mantidos como avisos para evitar uma refatoração ampla demais dentro da Fase 0.
- O build aponta bundle principal acima de 500 kB após minificação. A divisão de rotas ou componentes com `dynamic import` deve ser tratada em uma fase de performance.

## Verificação final da Fase 1

Data da medição: 2026-09-03.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes em sequência. |
| `pnpm lint` | Passou | 0 erros e 72 avisos herdados já conhecidos. |
| `pnpm check` | Passou | TypeScript sem emissão. |
| `pnpm test` | Passou | 11 arquivos de teste, 84 testes passando. |
| `pnpm build` | Passou | Build de produção gerado; aviso de bundle grande permanece. |

## Regressões cobertas na Fase 1

- `auth.me` não retorna `passwordHash`, tentativas falhas nem dados de bloqueio.
- Aluno autenticado consegue solicitar participação em projeto público, aprovado e com vaga.
- O dono do projeto não consegue solicitar participação no próprio projeto.
- Inclusão manual de membro respeita `maxMembers`.
- Aprovação de solicitação respeita `maxMembers` e mantém rollback quando o projeto fica sem vagas.
- `useAuth` não persiste dados pessoais em `localStorage`.
- Visitante que tenta acessar `/projetos/:id/editar` é redirecionado para `/login`.
- Produção sem `JWT_SECRET` forte falha no boot.
- O repositório não versiona `.env`, bancos locais, `dist`, logs ou arquivos temporários.
- Aprovação, rejeição e retorno de projeto para edição geram notificações.
- Busca por projetos usa FTS5 e encontra termos normalizados sem acento e com caixa diferente.
- Dashboard apresenta métricas segmentadas por papel.
- Segurança HTTP aplica headers, CORS explícito, rate limit de autenticação e healthcheck `/saude`.

## Verificação final da Fase 2

Data da medição: 2026-09-03.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes em sequência. |
| `pnpm lint` | Passou | 0 erros e 41 avisos herdados/remanescentes. |
| `pnpm check` | Passou | TypeScript sem emissão após reorganização de pastas, aliases e rotas. |
| `pnpm test` | Passou | 11 arquivos de teste, 84 testes passando. |
| `pnpm build` | Passou | Build de produção gerado; aviso de bundle grande permanece para a fase de performance. |

## Regressões cobertas na Fase 2

- As rotas tRPC mantêm o contrato público usado pelo cliente (`auth`, `projects`, `studentProjects`, `skills`, `dashboard`, `profile`, `notifications`, `requests`, `projectTasks` e `admin`).
- Nenhuma rota em `servidor/rotas/` importa `servidor/repositorios/` diretamente; o fluxo passa por serviços de domínio.
- Os serviços de projetos e propostas de aluno foram adotados no fluxo real de aprovação, rejeição, submissão e transformação em projeto oficial.
- Os esquemas Zod compartilhados em `compartilhado/esquemas/` validam propostas de aluno e revisão professoral com a mesma fonte de verdade.
- A estrutura em português (`cliente/`, `servidor/`, `compartilhado/`) compila com os aliases `@cliente`, `@servidor` e `@compartilhado`.

## Verificação final da Fase 3

Data da medição: 2026-09-03.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes em sequência. |
| `pnpm lint` | Passou | 0 erros e 41 avisos herdados/remanescentes. |
| `pnpm check` | Passou | TypeScript sem emissão após migration, soft delete, tags e auditoria. |
| `pnpm test` | Passou | 11 arquivos de teste, 87 testes passando. |
| `pnpm build` | Passou | Build de produção gerado; aviso de bundle grande permanece para a fase de performance. |

## Regressões cobertas na Fase 3

- Projetos excluídos logicamente deixam de aparecer nas leituras comuns e permanecem preservados no banco com `deletedAt`.
- Tags de projeto são sincronizadas para `tags` e `project_tags`, mantendo o campo legado para compatibilidade da interface.
- Aprovação de projeto gera registro em `audit_log`.
- Testes de banco e fluxos aplicam as migrations `0002_projects_fts.sql` e `0003_modelo_dados.sql`.

## Verificação final da Fase 4

Data da medição: 2026-09-04.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes em sequência. |
| `pnpm lint` | Passou | 0 erros e 41 avisos herdados/remanescentes. |
| `pnpm check` | Passou | TypeScript sem emissão após conclusão dos blocos acadêmicos da Fase 4. |
| `pnpm test` | Passou | 11 arquivos de teste, 94 testes passando. |
| `pnpm build` | Passou | Build de produção gerado; aviso de bundle grande permanece para a fase de performance. |

## Regressões cobertas na Fase 4

- A vitrine pública de chamadas mostra apenas registros publicados.
- Rascunhos administrativos ficam ocultos para visitante/aluno.
- Aluno autenticado consegue manifestar interesse em chamada aberta.
- A mesma chamada não aceita inscrição duplicada do mesmo aluno.
- Professor responsável consegue revisar inscrição e gerar notificação para o aluno.
- Revisão de inscrição grava evento em `audit_log`.
- Aprovação respeita o limite de vagas configurado na chamada.
- Testes de banco e fluxos aplicam também a migration `0004_editais_chamadas.sql`.
- Testes de banco aplicam também a migration `0005_fase_4_completa.sql`.
- Anexo de projeto pode ser criado, listado, baixado e removido por usuário autorizado.
- Relatório pode ser planejado, enviado por aluno participante e revisado por professor/admin.
- Matching aluno-projeto ordena oportunidades conforme competências do aluno.
- Convite direto aceito cria vínculo de membro respeitando capacidade do projeto.
- Recuperação de senha gera token seguro, registra mensagem em fila interna e permite redefinir senha válida.
