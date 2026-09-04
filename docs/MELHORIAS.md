# Melhorias da Refatoração

## Fase 0

- Criada a política de idioma e qualidade em `docs/CONVENCOES.md`.
- Registrado o baseline real da suíte em `docs/RELATORIO_TESTES.md`.
- Separados os testes entre servidor e cliente com workspace do Vitest.
- Adicionado o comando `pnpm verificar` para rodar lint, tipos e testes em sequência.
- Criado o primeiro teste de cliente com jsdom e React Testing Library.
- Adicionados testes de caracterização para jornadas centrais: cadastro/login local, criação de projeto por professor, proposta de aluno, aprovação de proposta e solicitação de participação.
- Ativadas opções mais rígidas de TypeScript para reduzir acessos indefinidos e objetos com campos opcionais ambíguos.
- Adicionado ESLint como guarda inicial de qualidade, mantendo avisos herdados como dívida técnica documentada.
- Criado `.env.example` para orientar configuração local sem expor segredos reais.
- Removido o coletor de debug do Manus que estava versionado dentro de `cliente/publico/__manus__/`.

## Dívidas técnicas registradas

- Reduzir os 72 avisos atuais do lint em fases menores, sem misturar isso com mudanças funcionais grandes.
- Dividir o bundle principal do cliente, pois o build de produção ainda alerta arquivo JavaScript acima de 500 kB.
- Avançar para a Fase 1 com foco em autenticação, papéis e exposição segura dos dados do usuário.

## Fase 1

- B1: `auth.me` e `profile.get` passaram a retornar `toPublicUser`, sem `passwordHash`, tentativas falhas ou bloqueios de login.
- B2: alunos autenticados podem solicitar participação em projetos públicos, aprovados e com vagas.
- B3: `projects.addMember` valida lotação dentro de transação.
- B4: aprovação de solicitação também respeita `maxMembers` e mantém rollback quando não há vaga.
- B5: `useAuth` não grava mais dados pessoais em `localStorage`.
- B6: a rota `/projetos/:id/editar` passou a exigir autenticação no frontend.
- B7: ambiente validado com Zod; `JWT_SECRET` forte é obrigatório em produção.
- B8: `.env`, bancos locais e artefatos gerados continuam fora do Git, com teste para impedir regressão.
- B9: aprovação, rejeição e retorno para edição de projetos geram notificação ao dono.
- B10: busca de projetos passou a usar FTS5 com normalização de caixa e acentos.
- B11: métricas do dashboard agora são segmentadas por papel.
- B12: Express recebeu `helmet`, CORS explícito, rate limit por IP nas rotas de autenticação, logger estruturado e `/saude`.

## Decisões novas

- Criado `docs/ARQUITETURA.md` para registrar escolhas e trade-offs da refatoração.
- A busca FTS tem criação defensiva em runtime para não quebrar bancos locais antigos, além da migration formal `0002_projects_fts`.
- Avisos de lint herdados seguem como dívida técnica; a Fase 1 priorizou bugs críticos, não limpeza estética ampla.

## Fase 2

- Projeto reorganizado em `cliente/`, `servidor/` e `compartilhado/`.
- Rotas tRPC fatiadas em `servidor/rotas/`, mantendo contrato público compatível com o frontend.
- Serviços de domínio adotados para projetos, propostas, participação, tarefas, competências, perfil, indicadores, notificações e administração.
- Repositórios expostos por fachadas em `servidor/repositorios/`.
- Código morto herdado do boilerplate removido.
- Aliases atualizados para `@cliente`, `@servidor` e `@compartilhado`.

## Fase 3

- Criada a migration `drizzle/0003_modelo_dados.sql`.
- Datas antigas normalizadas para ISO UTC.
- `projects`, `student_projects` e `project_tasks` passaram a usar `deletedAt` para exclusão lógica.
- Criadas as tabelas `tags` e `project_tags` para normalização gradual de tags.
- Criada a tabela `audit_log` para decisões institucionais.
- Serviços passaram a registrar auditoria em aprovações, rejeições, mudanças de papel e exclusões.
- Criado `docs/MODELO_DADOS.md` com diagrama ER em Mermaid.

## Fase 4

- Entrega completa de funcionalidades reais para apresentar a plataforma como produto acadêmico funcional.
- Criada a migration `drizzle/0004_editais_chamadas.sql`.
- Criadas as tabelas `calls` e `call_applications` para publicar oportunidades e registrar interesse dos alunos.
- Adicionado domínio `servidor/dominio/chamadas/servico.ts`, com regras de permissão, período de inscrição, limite de vagas, notificações e auditoria.
- Adicionada a rota tRPC `calls`, com listagem pública, gestão professor/admin, inscrição de aluno e revisão de inscrições.
- Criada a página `/editais`, com filtros, estados de carregamento/erro/vazio, formulário professor/admin e vitrine pública para alunos.
- Atalhos de bolsas, eventos e vagas passaram a apontar para `/editais`, deixando a página de projetos focada em linhas de pesquisa e equipes.
- Criada a migration `drizzle/0005_fase_4_completa.sql`.
- Adicionado o namespace tRPC `phase4`, cobrindo anexos, relatórios, recuperação de senha, matching, pesquisadores públicos, convites, comentários de revisão, avaliadores, grupos de pesquisa, exportações, certificados e digest semanal.
- Criada a área operacional do projeto em `/projetos/:id/operacional`, reunindo documentos, relatórios, pareceres, convites, avaliadores e emissão de certificado.
- Criada a página `/compatibilidade` para alunos encontrarem projetos aderentes às próprias competências.
- Criadas as páginas públicas `/pesquisadores` e `/pesquisadores/:id`, com ORCID, Lattes, ResearchGate, áreas de atuação e participação em projetos.
- Criada a página `/gestao` para professor/admin acompanhar coordenação, atividades recentes, grupos, linhas de pesquisa, exportações e digest.
- Criadas as telas `/recuperar-senha`, `/redefinir-senha` e `/notificacoes`.
- Perfil do usuário passou a editar dados acadêmicos públicos e preferência de resumo semanal.
- Interface recebeu manifesto PWA, service worker, tema claro/escuro e navegação ajustada por papel.
- Testes cobrem vitrine pública, ocultação de rascunhos, inscrição única, revisão professoral, notificação, bloqueio por limite de vagas, anexos, relatórios, matching, convites e recuperação de senha.

## Fase 5

- Revisão visual completa das páginas principais após o ajuste de CSS.
- Tema claro/escuro consolidado com tokens semânticos em `cliente/src/index.css`.
- Removidas cores hexadecimais e RGB hardcoded dos arquivos TSX do cliente.
- Adicionada regra de lint para impedir regressão de cores soltas nos componentes.
- Rotas principais passaram a carregar sob demanda, reduzindo o peso inicial do frontend.
- Estados de carregamento, vazio, erro e retry foram padronizados em páginas críticas.
- Cabeçalho, menu mobile, guardas de rota e botões de ícone receberam ajustes de acessibilidade.
- Validação visual realizada no navegador local em páginas públicas, áreas de aluno, professor e gestão.

## Fase 6

- Suíte automatizada ampliada para 18 arquivos de teste e 136 testes.
- Cobertura V8 configurada com meta mínima para `servidor/dominio/`.
- Cobertura de domínio registrada em 90,30% de statements/linhas.
- Adicionados testes de segurança para sessão inválida, isolamento de papel, bloqueio de acesso indevido e limites de membros.
- Serviços de chamadas, propostas, participação, projetos, relatórios, convites, grupos, exportações e recuperação de senha receberam cenários adicionais.
- Relatório de testes passou a separar itens verificados de pendências ainda não automatizadas, como Playwright, axe e teste de carga.

## Fase 7

- Criado `servidor/seeds/demo.ts` para preparar uma base local humanizada de demonstração.
- Adicionado o comando `pnpm seed:demo`, com perfis de aluno, professor e admin.
- README atualizado com passos de execução, usuários de demonstração e orientação de apresentação.
- Mensagens compartilhadas de autenticação e permissão foram ajustadas para português.
- Capturas reais do site foram usadas como base da apresentação para o professor.
- Gerado `docs/Nexus_Academic_Pitch.pptx` com 19 slides, notas do apresentador e tabela nativa editável.
- Criado `docs/ROTEIRO_APRESENTACAO.md` com fala por slide, roteiro de demonstração e respostas para perguntas prováveis.
- O PPTX passou por validação estrutural, validação de layout, checagem de fontes e reimportação pela ferramenta de apresentação.

## Fase 8

- Criada a rota pública `/privacidade` com linguagem voltada a piloto acadêmico e LGPD.
- Adicionado aviso de consentimento no layout, persistido apenas em `localStorage` e sem envio de dado pessoal ao servidor.
- Rodapé passou a apontar para a política de privacidade.
- Criado `docs/PLANO_PILOTO.md` com escopo, roteiro, indicadores e riscos do piloto.

## Fase 9

- A seção de atividade recente em `/gestao` foi transformada em trilha de auditoria institucional.
- Ações técnicas da auditoria passaram a ter rótulos humanizados em português.
- Payloads conhecidos da auditoria passaram a aparecer como detalhes simples para professor/coordenação.

## Fase 10

- A área operacional do projeto passou a criar tarefas diretamente no Kanban.
- Professor/admin pode escolher responsável, prazo e descrição da tarefa sem sair do projeto.
- Cronograma visual virou diário de bordo, com formulário para registrar marco, entrega, reunião, publicação ou outro evento.
- Registro de diário de bordo agora gera `audit_log` dentro da mesma transação do evento.

## Fase 11

- Adicionado teste de componente para o aviso de consentimento de privacidade.
- Teste de domínio atualizado para garantir auditoria ao registrar diário de bordo.
- `pnpm verificar` passou com 19 arquivos de teste e 138 testes aprovados.
- `pnpm build` passou após as mudanças das Fases 8 a 12.

## Fase 12

- Criado `docs/FASES_8_A_12.md` documentando a continuação das fases além do prompt original.
- `docs/ARQUITETURA.md` recebeu decisões sobre privacidade pública, auditoria humanizada, diário de bordo e qualidade sem dependência pesada.
- README e relatório de testes foram atualizados para refletir o pacote de maturidade pós-apresentação.
