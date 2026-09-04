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

## Verificação final da Fase 5

Data da medição: 2026-09-04.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e testes após a revisão visual e de experiência. |
| `pnpm lint` | Passou | Frontend sem cores hexadecimais ou RGB hardcoded em `.tsx`; regra de lint adicionada para impedir regressão. |
| `pnpm check` | Passou | TypeScript sem emissão após code splitting por rota e ajustes de tema. |
| `pnpm test` | Passou | 11 arquivos de teste, 94 testes passando no fechamento da fase. |
| `pnpm build` | Passou | Build de produção passou após divisão de rotas com `React.lazy`. |

## Regressões e qualidade cobertas na Fase 5

- Modo escuro funcional com alternância no cabeçalho, persistência local e respeito ao tema do sistema.
- Tokens semânticos centralizados em `cliente/src/index.css`, evitando dependência de cores soltas nos componentes.
- Estados de carregamento, vazio, erro e retry padronizados em páginas críticas.
- Rotas principais carregadas sob demanda para reduzir o pacote inicial.
- Onboarding por papel no painel, com foco em aluno, professor e administração.
- Cabeçalho, menu mobile, botões de ícone e guardas de rota revisados com rótulos acessíveis.
- Validação visual feita no navegador local nas rotas `/`, `/projetos`, `/editais`, `/dashboard`, `/gestao` e `/projetos/6`.

## Verificação final da Fase 6

Data da medição: 2026-09-04.

| Comando | Resultado | Observações |
|---|---|---|
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e 136 testes em sequência; restou apenas aviso externo de atualização do `baseline-browser-mapping`. |
| `pnpm check` | Passou | TypeScript sem emissão após ampliação da bateria. |
| `pnpm test` | Passou | 18 arquivos de teste, 136 testes passando. |
| `pnpm test:coverage` | Passou | 18 arquivos de teste, 136 testes, 34,20s de execução com cobertura V8. |
| Cobertura de `servidor/dominio/` | Passou | 90,30% de statements/linhas, acima da meta de 80%. |
| `pnpm build` | Passou | Build de produção gerado após a bateria de testes. |

## Cobertura de domínio na Fase 6

| Módulo | Statements | Branches | Funções | Linhas |
|---|---:|---:|---:|---:|
| `administracao/servico.ts` | 100% | 100% | 100% | 100% |
| `chamadas/servico.ts` | 89,94% | 73,23% | 94,73% | 89,94% |
| `competencias/servico.ts` | 100% | 100% | 100% | 100% |
| `fase4/servico.ts` | 89,05% | 61,06% | 100% | 89,05% |
| `indicadores/servico.ts` | 100% | 100% | 100% | 100% |
| `notificacoes/servico.ts` | 100% | 100% | 100% | 100% |
| `participacao/servico.ts` | 88,77% | 70,73% | 100% | 88,77% |
| `perfil/servico.ts` | 100% | 100% | 100% | 100% |
| `projetos/servico.ts` | 98,82% | 93,33% | 100% | 98,82% |
| `propostas/servico.ts` | 81,57% | 55,88% | 100% | 81,57% |
| `tarefas/servico.ts` | 82,90% | 65,00% | 100% | 82,90% |

## Segurança coberta na Fase 6

| Item obrigatório | Cobertura |
|---|---|
| `auth.me` sem `passwordHash` e sem lockout | Coberto por testes de autenticação local e contrato tRPC. |
| Aluno sem acesso a rota de professor/admin | Coberto por bateria explícita de segurança. |
| Usuário sem editar projeto de terceiro | Coberto por bateria explícita de segurança. |
| Projeto privado, pausado ou pendente fora da listagem pública | Coberto por integração com SQLite. |
| Lockout após 5 tentativas falhas | Coberto em `auth-local.test.ts`. |
| Rate limit por IP | Coberto em `http-security.test.ts`. |
| Sessão inválida ou expirada | Coberto em `session-security.test.ts`. |
| `maxMembers` respeitado por solicitação, convite e adição manual | Coberto por fluxos, segurança e serviços de domínio. |

## Bugs e riscos tratados durante a Fase 6

| Achado | Correção |
|---|---|
| Cobertura de domínio não era medida isoladamente. | Adicionado `test:coverage` com escopo em `servidor/dominio/` e meta mínima configurada. |
| Serviços grandes da Fase 4 estavam pouco exercitados por testes unitários. | Adicionados cenários para anexos, relatórios, convites, grupos, exportações, certificados e recuperação de senha. |
| Algumas tipagens internas mantinham `any` e non-null assertions em testes/camada auxiliar. | Substituídas por tipos explícitos e checagens antes do uso. |
| Validação de sessão inválida dependia mais de comportamento implícito. | Criado teste direto para sessão ausente, inválida e expirada. |

## Fora do escopo automatizado nesta rodada

- Playwright não foi adicionado como dependência porque exigiria instalar navegadores e aumentaria bastante o peso do projeto. Os cinco fluxos críticos estão cobertos por Vitest com tRPC e SQLite em memória, que validam o resultado real das operações.
- `axe-core` ainda não foi incorporado como suíte automática. A Fase 5 revisou acessibilidade visual e estrutural, e a Fase 6 adicionou testes de componentes para estados acessíveis; a automação com axe fica como próximo incremento antes de produção.
- Teste de carga com 1.000 projetos, 5.000 usuários e 20.000 solicitações ainda não foi executado. O relatório de apresentação deve citar esse item como pendente, sem inflar número.

## Verificação final da Fase 7

Data da medição: 2026-09-04.

| Comando ou verificação | Resultado | Observações |
|---|---|---|
| `pnpm seed:demo` | Passou | Criou/atualizou perfis demo de aluno, professor e admin com dados acadêmicos para apresentação. |
| Geração do PPTX | Passou | `docs/Nexus_Academic_Pitch.pptx` criado com 19 slides, notas do apresentador e tabela nativa no slide 15. |
| Validação estrutural do PPTX | Passou | Integridade do pacote, contagem de slides, tamanho 16:9, fontes aprovadas e reimportação pela ferramenta de apresentação sem achados. |
| Renderização visual do PPTX | Passou | 19 slides renderizados em PNG para conferência; slides de vitrine, tabela e encerramento revisados visualmente. |
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e 136 testes em sequência; restou apenas aviso externo do `baseline-browser-mapping`. |
| `pnpm build` | Passou | Build de produção gerado com frontend e backend empacotados. |

## Materiais de apresentação da Fase 7

- `docs/Nexus_Academic_Pitch.pptx`: apresentação para o professor com problema, solução, fluxo, telas reais, arquitetura, segurança, antes/depois, qualidade, roadmap e pedido de validação.
- `docs/ROTEIRO_APRESENTACAO.md`: fala sugerida por slide, roteiro de demonstração com usuários demo e respostas para perguntas prováveis.
- `servidor/seeds/demo.ts`: seed local idempotente para carregar projetos, chamadas, proposta de aluno, anexos, relatório, tarefas, grupo de pesquisa e competências.

## Verificação final das Fases 8 a 12

Data da medição: 2026-09-04.

| Comando ou verificação | Resultado | Observações |
|---|---|---|
| Página `/privacidade` | Passou | Rota pública adicionada ao app, com texto de piloto acadêmico e LGPD sem exigir autenticação. |
| Aviso de consentimento | Passou | Componente testado no cliente; o aceite é salvo apenas em `localStorage`. |
| Diário de bordo | Passou | Registro de evento usa o fluxo real de projeto e gera auditoria na mesma transação. |
| Auditoria institucional | Passou | A página `/gestao` mostra ações com rótulos humanizados, autor, entidade, data e detalhe resumido. |
| `pnpm verificar` | Passou | Executou lint, checagem de tipos e 138 testes em 19 arquivos. |
| `pnpm build` | Passou | Build de produção gerado com frontend e backend empacotados. |

## Regressões cobertas nas Fases 8 a 12

- Aviso de privacidade aparece até o usuário confirmar e não reaparece após consentimento local.
- Registro de diário de bordo gera `audit_log` para rastreabilidade institucional.
- A criação de tarefas e registros operacionais foi integrada aos formulários reais da área do projeto.
- A documentação de apresentação diferencia o que está pronto para piloto do que ainda exige decisão institucional antes de produção.
