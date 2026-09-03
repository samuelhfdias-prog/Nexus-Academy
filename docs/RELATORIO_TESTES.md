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

- `server/auth-local.test.ts`: valida força de senha, bcrypt cost 12, mensagens anti-enumeração, bloqueio temporário e retorno sem `passwordHash` no login local.
- `server/db.test.ts`: valida falha explícita de banco, ocultação de projetos pendentes na listagem pública e rollback na aprovação de proposta.
- `server/nexus.test.ts`: valida rotas tRPC básicas de autenticação, projetos, competências, dashboard, administração e solicitações.
- `server/auth.logout.test.ts`: valida limpeza do cookie de sessão no logout.
- `server/fluxos-caracterizacao.test.ts`: caracteriza jornadas principais de login, criação de projeto por professor, proposta de aluno, aprovação da proposta e solicitação de participação.
- `client/src/test/smoke.test.tsx`: valida o ambiente inicial de teste do cliente com React Testing Library e jsdom.

## Avisos conhecidos

- Os testes imprimem aviso de OAuth sem `OAUTH_SERVER_URL`; isso não quebra a suíte atual.
- O Git local imprime aviso de permissão em `C:\Users\samue/.config/git/ignore`; isso não altera o resultado dos testes.
- O lint ainda aponta avisos herdados do código existente, principalmente `any`, variáveis não utilizadas e não-null assertions. Eles foram mantidos como avisos para evitar uma refatoração ampla demais dentro da Fase 0.
- O build aponta bundle principal acima de 500 kB após minificação. A divisão de rotas ou componentes com `dynamic import` deve ser tratada em uma fase de performance.
