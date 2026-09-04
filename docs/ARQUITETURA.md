# Arquitetura do Nexus Academic

## Decisões da Fase 1

### Usuário público como DTO

O servidor nunca deve devolver o registro bruto da tabela `users` para o navegador. A resposta de sessão usa `toPublicUser`, em `compartilhado/dto/user.ts`, para expor apenas campos de perfil e ocultar `passwordHash`, tentativas de login e dados de bloqueio.

**Troca feita:** há uma pequena camada a mais de mapeamento, mas ela reduz muito o risco de vazamento por descuido em novas rotas.

### Busca de projetos com FTS5

A busca pública de projetos passou a usar uma tabela virtual FTS5 (`projects_fts`) com tokenizer `unicode61 remove_diacritics 2`. Isso permite encontrar termos com diferenças de caixa e acento, como `inovacao` encontrando `Inovação`.

Para proteger bancos locais antigos, o repositório cria o índice FTS de forma idempotente quando a busca é usada. A migration `drizzle/0002_projects_fts.sql` deixa a estrutura explícita para ambientes novos.

**Troca feita:** a Fase 1 adiciona uma criação defensiva em runtime. Na Fase 3, o modelo de dados deve consolidar a busca e auditoria em migrations formais.

### Dashboard por escopo de papel

O painel deixou de usar métricas globais para qualquer usuário autenticado:

- aluno vê projetos públicos aprovados e projetos em que participa ou é dono;
- professor vê projetos públicos aprovados e projetos próprios;
- admin vê todos os projetos.

**Troca feita:** a consulta ficou um pouco mais específica, mas evita exposição administrativa para usuários comuns.

### Segurança HTTP

O Express agora aplica:

- `helmet` para cabeçalhos de segurança;
- CORS explícito com lista de origens permitidas;
- `express-rate-limit` nas rotas HTTP de autenticação local;
- `pino`/`pino-http` para logs estruturados;
- `GET /saude` para verificar processo e banco;
- `errorFormatter` no tRPC com `correlationId`.

Em produção, o `JWT_SECRET` precisa existir e ter pelo menos 32 caracteres. O segredo local padrão só é aceito fora de produção.

**Troca feita:** CORS sem configuração em produção não libera origens de terceiros. Para frontends externos, `CORS_ORIGINS` precisa ser preenchido explicitamente.

## Decisões da Fase 2

### Estrutura em português

As camadas principais passaram a usar nomes alinhados ao contexto acadêmico brasileiro:

- `cliente/` concentra a aplicação React;
- `servidor/` concentra Express, tRPC, serviços e repositórios;
- `compartilhado/` concentra contratos usados pelos dois lados.

Nomes de tabelas, colunas e APIs de framework continuam em inglês quando pertencem ao banco ou às bibliotecas, para evitar migrações desnecessárias e preservar compatibilidade técnica.

### Rotas por domínio

O arquivo central de rotas foi dividido em `servidor/rotas/`. Cada domínio tem um arquivo próprio: autenticação, projetos, aprovação, propostas de alunos, solicitações, tarefas, competências, perfil, indicadores, notificações e administração.

`servidor/routers.ts` permanece como ponte de compatibilidade e reexporta `servidor/rotas`. Assim, imports antigos continuam funcionando enquanto o código novo já aponta para a organização definitiva.

### Repositórios por agregado

A implementação de banco foi movida para `servidor/repositorios/base.ts`, com arquivos de fachada por área. O objetivo é deixar claro qual parte do sistema consulta usuários, projetos, propostas, solicitações, tarefas ou notificações.

**Troca feita:** a base ainda preserva as consultas originais em um arquivo único para reduzir risco nesta fase. A separação por fachada melhora a leitura agora e permite, nas próximas fases, mover a implementação interna aos poucos sem quebrar a API.

### Serviços de domínio adotados

Os serviços antigos de projetos e propostas deixaram de ser código solto. Agora ficam em `servidor/dominio/` e concentram fluxos como aprovação, rejeição, retorno para edição, criação de proposta, submissão e revisão por professor.

Isso reduz regra de negócio dentro das rotas tRPC. As rotas recebem entrada, validam contrato e chamam o serviço responsável.

### Esquemas compartilhados

Validações Zod foram movidas para `compartilhado/esquemas/projetos.ts`. A validação de propostas de alunos já é usada diretamente pela rota, e os demais contratos ficam prontos para adoção gradual pelo cliente e pelo servidor.

## Decisões da Fase 3

### Datas em ISO UTC

As datas permanecem como texto, mas agora seguem um padrão único ISO-8601 em UTC. A alternativa de converter todas as colunas para `integer` com modo timestamp exigiria reconstruir tabelas já usadas pelo app e traria muito risco para esta fase.

**Troca feita:** abrimos mão do ganho técnico de comparação numérica nativa agora, mas mantemos compatibilidade com o cliente, com o tRPC e com os dados existentes. A migration `0003_modelo_dados` normaliza valores antigos e os repositórios continuam gravando novas datas em ISO.

### Exclusão lógica

Projetos, propostas de aluno e tarefas ganharam `deletedAt`. As leituras principais filtram registros excluídos, enquanto o dado permanece disponível para histórico acadêmico, auditoria e recuperação futura.

### Tags normalizadas

`projects.tags` continua existindo como campo legado usado pela interface atual. Em paralelo, `tags` e `project_tags` guardam a estrutura normalizada, com índice e vínculo por projeto. O repositório sincroniza a tabela normalizada ao criar ou atualizar projeto.

### Auditoria institucional

Foi criada a tabela `audit_log`. Serviços de domínio registram eventos sensíveis como aprovação/rejeição de projetos e propostas, mudança de papel de usuário, troca de orientador e exclusões lógicas.

## Decisões da Fase 4

### Fase 4 como domínio acadêmico integrado

Bolsas, eventos, oficinas, editais e vagas deixaram de ser apenas atalhos visuais. A Fase 4 criou o domínio `chamadas`, com rota tRPC própria (`calls`), serviço de regra de negócio e fachada de repositório.

Aluno acessa a vitrine pública em `/editais`, filtra oportunidades e manifesta interesse quando a chamada está publicada e dentro do período de inscrição. Professor/admin cria chamadas, encerra ou remove publicações e revisa inscrições recebidas.

Além disso, a Fase 4 passou a reunir os blocos operacionais do fluxo acadêmico em `phase4`: anexos, relatórios, comentários de revisão, avaliadores, convites diretos, recuperação de senha, matching aluno-projeto, perfis públicos de pesquisadores, grupos de pesquisa, linhas de pesquisa, exportações e digest semanal.

**Troca feita:** o namespace `phase4` concentra recursos novos que ainda compartilham o mesmo contexto acadêmico. Essa escolha evita espalhar pequenos routers prematuros e deixa claro para a apresentação quais blocos fazem parte da evolução funcional entregue.

### Permissões e rastreabilidade

As regras seguem o padrão já adotado nas fases anteriores:

- visitante só vê chamadas publicadas;
- aluno só envia uma manifestação de interesse por chamada aberta;
- professor gerencia apenas chamadas próprias;
- admin pode gerenciar chamadas de todos;
- revisão de inscrição gera notificação para o aluno e registro em `audit_log`;
- limite de vagas é validado na aprovação da inscrição.
- anexos, relatórios, convites, pareceres e certificados exigem vínculo real com o projeto ou papel professor/admin;
- recuperação de senha usa token com hash e resposta genérica para reduzir enumeração de contas;
- exportações e visão de coordenação ficam restritas a professor/admin.

### Separação entre aluno e professor

A interface foi ajustada para deixar o aluno no caminho de participação: oportunidades, projetos, compatibilidade, perfil, notificações e colaboração operacional. A parte administrativa fica reservada ao professor/admin em `/gestao` e nas ações de gestão de cada projeto.

Essa separação ajuda a apresentar o produto como uma plataforma institucional, não apenas como um conjunto de telas: o aluno encontra motivos para participar, enquanto o professor mantém controle sobre decisão, registro, acompanhamento e prestação de contas.

## Decisões das Fases 8 a 12

### Privacidade como rota pública

A página `/privacidade` foi adicionada como rota pública para explicar o tratamento de dados em contexto de piloto acadêmico. A decisão foi manter o texto em linguagem simples, separado da tela de cadastro, para que aluno, professor e banca possam consultar a política sem autenticação.

O aviso de consentimento grava apenas uma chave local de aceite no navegador. Ele não cria novo dado pessoal, não envia evento para o servidor e não substitui a política institucional definitiva exigida antes de produção.

**Troca feita:** a implementação atual cobre transparência do protótipo e piloto. Produção institucional ainda exige governança formal de LGPD, canal de atendimento, política de retenção e revisão jurídica.

### Auditoria humanizada na gestão

O painel `/gestao` já recebia eventos de `audit_log`, mas os nomes eram técnicos. As Fases 8 a 12 passaram a apresentar esses eventos com rótulos compreensíveis para professor e coordenação.

**Troca feita:** a camada visual traduz ações conhecidas, mantendo a ação original no banco. Assim, a auditoria continua tecnicamente rastreável e a interface fica mais clara.

### Diário de bordo com auditoria

O cronograma operacional ganhou registro direto pela tela do projeto. Cada marco adicionado pelo professor/admin passa a gerar evento em `project_timeline` e registro em `audit_log` dentro da mesma transação.

**Troca feita:** integrantes do projeto continuam podendo acompanhar o histórico, mas a criação de marco permanece administrativa para reduzir ruído e preservar responsabilidade professoral.

### Tarefas no fluxo operacional

O Kanban já permitia mudança de status, mas não criação de tarefa pela tela operacional. A interface agora usa a procedure existente de tarefas para criar item com título, descrição, responsável e prazo.

**Troca feita:** a Fase 10 não criou uma tela separada de Kanban. A escolha foi concentrar o trabalho no contexto do projeto, onde professor e equipe já acompanham anexos e relatórios.

### Qualidade sem dependência pesada nesta rodada

As Fases 8 a 12 adicionam testes de componente e regressão de domínio, mantendo `pnpm verificar` e `pnpm build` como portas finais. Playwright, axe automatizado e teste de carga seguem como próximos incrementos porque exigem dependências e ambiente maiores.

**Troca feita:** a rodada melhora a rede de segurança sem inflar a promessa. O projeto fica mais pronto para piloto, mas ainda não deve ser vendido como produção institucional final.
