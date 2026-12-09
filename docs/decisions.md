# Decisões de produto e segurança

Registro das escolhas feitas no endurecimento de segurança (Fase 1). Itens marcados
**A CONFIRMAR** usam um padrão conservador e devem ser validados com o orientador
ou cliente do projeto.

## Papéis e cadastro

- **Cadastro público sempre cria `aluno`.** Antes, o cliente escolhia `professor` e ganhava privilégios.
  Professores são promovidos por um administrador em `/admin`.
  - A CONFIRMAR: convite ou código de professor gerado pelo admin (não implementado).
- **Admin não altera o próprio papel**, e o sistema não permite ficar sem nenhum administrador.
- Alterar o papel de alguém **encerra todas as sessões** dessa pessoa (`sessionVersion`).

## Projetos

- **Aprovação de projetos (`projectApproval.approve/reject`) é exclusiva do admin**, e ninguém revisa o próprio projeto.
  Propostas de alunos (`studentProjects.review`) continuam sendo revisadas por professores.
- **Projetos criados por professores continuam nascendo `aprovado`** (comportamento anterior mantido).
  - A CONFIRMAR: exigir submissão e aprovação do admin também para projetos de professores.
- Listagem pública, contagens do dashboard (para não-admins) e solicitações de participação consideram
  apenas projetos **públicos, aprovados e não pausados**. Rascunhos, pendentes e rejeitados ficam visíveis
  só para o responsável, os membros e o admin.
- **"Tornar-se orientador"** só vale para projetos cujo responsável é um **aluno**. O aluno vira
  "proponente" e é notificado. Antes, qualquer professor podia tomar o projeto de outro professor.

## Membros, solicitações e tarefas

- `maxMembers` conta os membros da tabela `project_members` (o responsável não entra nessa conta).
- Uma solicitação só é aprovada se ainda estiver **pendente** e houver vaga. A verificação e a inclusão
  do membro acontecem na mesma transação.
- O autor pode **cancelar** a própria solicitação pendente. O responsável ou o admin pode excluir qualquer
  solicitação do projeto.
- Tarefas: o responsável ou o admin cria e exclui. Quem recebeu a tarefa pode **alterar o status**.
  Tarefas só podem ser atribuídas a membros ou ao responsável.
- Competências são globais: professores criam, **somente o admin exclui**.

## Autenticação e sessão

- Sessão de **7 dias**, renovada automaticamente com o uso. O cookie é `HttpOnly`, `SameSite=Lax` e
  `Secure` quando a conexão é HTTPS.
- O logout **revoga todos os tokens** do usuário (em todos os dispositivos).
- Bloqueio progressivo após 5 falhas de login: 1, 2, 4, 8 e até 15 minutos. Enquanto a conta está
  bloqueada, novas tentativas não estendem o bloqueio (evita que alguém bloqueie a conta de outra pessoa
  indefinidamente).
- Rate limit por IP: login 10/min, cadastro 5 a cada 10 min. O limite fica **em memória**, então em várias
  instâncias é preciso um armazenamento compartilhado (Redis).
- **Mesma mensagem** para e-mail inexistente, senha errada e conta bloqueada.
- Limitação conhecida: o cadastro ainda revela se um e-mail já existe (mensagem de "não foi possível
  concluir"). Resolver isso exige verificação por e-mail (Fase 2).

---

# Fase 2: dados, lógica e arquitetura

## Integridade no banco (migração `0002`)

- Restrições `UNIQUE`: membro por projeto, competência por perfil e por projeto, e **no máximo uma
  solicitação pendente** por usuário/projeto (índice parcial; o histórico de rejeitadas continua permitido).
- `UNIQUE` em `lower(email)`: o e-mail é único sem diferenciar maiúsculas.
- `CHECK` em todos os campos de status, papel, nível e tipo de evento, e `maxMembers` entre 1 e 100.
- **Saneamento automático** antes das restrições: remove duplicatas mantendo o registro mais antigo,
  normaliza e-mails para minúsculas e ajusta `maxMembers` fora da faixa.
- **E-mails duplicados não são resolvidos automaticamente** (não dá para escolher qual conta apagar).
  Nesse caso a migração falha e **nada é alterado** (comportamento testado). Para encontrar os casos:
  `SELECT lower(email), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;`
- Migração testada sobre banco populado: nenhum dado perdido além das duplicatas e `foreign_key_check` limpo.

## Concorrência no SQLite

- No libsql local, transações usam uma conexão separada com `busy_timeout = 0`, o que fazia escritas
  simultâneas falharem com `SQLITE_BUSY`. Agora há um **mutex no processo** (`server/db/client.ts`) por onde
  passam todos os statements e transações inteiras.
- Consequência: **uma única instância** do servidor por arquivo SQLite. Para escalar horizontalmente,
  migre para um banco cliente-servidor (Postgres ou Turso remoto).
- Regra: dentro de `db.transaction(async (tx) => …)`, use sempre `tx`, nunca `getDb()`. Se isso for violado,
  um timeout de 15 s transforma o travamento em erro explícito.

## Transações

- Revisão de proposta de aluno, "tornar-se orientador", aprovação de solicitação e redefinição de senha
  são atômicas. A proposta é "reivindicada" com um `UPDATE` condicional: duas aprovações simultâneas
  resultam em um projeto e um `CONFLICT` (comportamento testado).

## Senhas (NIST SP 800-63B)

- Mínimo de **12** caracteres, sem exigência de maiúscula, número ou símbolo. Recusa senhas comuns ou vazadas
  (10 mil da SecLists, MIT, mais termos em português) e variações delas.
- O medidor de força roda no navegador (`shared/password.ts`); a lista de vazadas é verificada no servidor.
- **Senhas antigas continuam válidas**: a política vale só ao criar ou trocar a senha.

## Redefinição de senha

- Link de uso único, válido por 30 min; o banco guarda apenas o SHA-256 do token. Um link novo invalida o
  anterior. Ao redefinir, todas as sessões são encerradas e o bloqueio de login é zerado.
- A resposta é sempre a mesma, exista ou não a conta.
- **Sem `SMTP_URL`**, o e-mail não é enviado em produção (só um aviso no log, sem o link). O admin pode
  gerar o link no painel (ícone de chave) e entregá-lo ao usuário.
- A CONFIRMAR: provedor de e-mail institucional (SMTP da FATEC ou serviço transacional).

## Notificações

- Paginação por cursor, contador de não lidas no servidor, marcação individual e campo `link`
  (só caminhos internos). Abrir o menu não marca mais tudo como lido.
- Alunos agora são notificados quando a proposta é aprovada ou rejeitada (antes não havia aviso).

## Pendências conhecidas (não feitas nesta fase)

- **Padronização das datas.** O schema mistura texto ISO e `integer timestamp`. Corrigi o efeito visível:
  as notificações mostravam horário com 3 h de erro, porque o `CURRENT_TIMESTAMP` do SQLite é UTC sem "Z".
  Isso agora é tratado em `parseDbDate`. A migração completa de todas as colunas é grande e arriscada;
  sugiro fazê-la isolada.
- Verificação de e-mail no cadastro, que também resolveria a enumeração de e-mails no registro.
- Arquivos do template Manus (`llm.ts`, `map.ts` etc.) e formatação geral do repositório: Fase 0.

---

# Fase 3: design, UI e acessibilidade

## Cor da marca e contraste (WCAG 2.2 AA)

- O verde original **#24B68E com texto branco tem contraste 2,57:1**, abaixo até do mínimo para texto
  grande (3:1). Como texto sobre branco, também 2,57:1. Ele era usado em botões, cabeçalhos e links.
- Escala adotada (tokens em `client/src/index.css`):
  - `brand-500` #24B68E: só decoração;
  - `brand-600` #1E9A78: ícones e bordas (3,5:1);
  - `brand-700` #147A60: texto, links, botões e cabeçalhos (5,3:1);
  - `brand-800` #0F6650: hover;
  - `brand-400` #38C69F: destaque sobre o rodapé escuro.
- **Efeito visível:** botões e cabeçalhos ficaram num verde mais escuro. A cor original continua na marca
  e nos detalhes decorativos.
  - A CONFIRMAR: se a identidade visual exigir o tom original nos botões, a alternativa acessível é usar
    texto escuro sobre ele (≈ 7:1), em vez de branco.
- Cinzas de texto unificados em `muted-foreground` (#56606E, 6,4:1). Substitui o #9CA3AF, que tinha 2,5:1.
- Cerca de 790 cores hex fixas foram migradas para tokens. Um teste impede o retorno.

## Modo escuro: não habilitado

- O verde de texto não atinge contraste sobre fundo escuro e ainda há cerca de 75 superfícies `bg-white`
  fixas. Lançar um modo escuro que reprova no WCAG seria pior do que não ter.
- Os tokens estão prontos; falta uma variante de cada tom para o tema escuro e a revisão das superfícies.

## Acessibilidade

- Auditoria com axe-core (WCAG 2.0 a 2.2 AA) em 13 telas, logado e deslogado: **0 violações sérias ou
  críticas** (eram dezenas de problemas de contraste, rótulos ausentes, nomes de botão e tamanho de alvo).
  A auditoria automática cobre cerca de 30–40% dos critérios; ainda falta um teste manual com leitor de
  tela (NVDA ou VoiceOver).
- Zoom liberado, link "Pular para o conteúdo", `<main>`, título por página, foco no conteúdo ao navegar,
  menu mobile com `inert`/`aria-expanded`/Esc, gráficos com alternativa textual e `prefers-reduced-motion`.

## Desempenho

- Code splitting por rota e pacotes separados para bibliotecas: **JS inicial de 328 KB para 156 KB**
  (gzip). Os gráficos (~110 KB) só carregam no dashboard.
- Imagens em WebP no tamanho de exibição: logo de 108 KB para 4,5 KB e foto do hero de 656 KB para 100 KB
  (com carregamento sob demanda).

## Funcionalidades de UI

- Painel do admin para **aprovar ou rejeitar projetos**: a API existia, mas não havia tela.
- Botão de participação com estados (visitante, pendente com cancelamento, equipe completa, membro).
- Filtros da listagem na URL; busca com atraso de 300 ms; lista de áreas vinda de `shared/const` (o
  filtro omitia 2 áreas).
- Após o login, volta para a página de origem (`?next=`, só caminhos internos).
- Home com números reais (endpoint público agregado, com cache de 60 s).

## Pendências da Fase 3

- **Modo escuro** (ver acima).
- **Formulários ainda estilizados à mão** em Login e Register. Componentizar com shadcn/react-hook-form
  é trabalho de manutenção, sem mudança visível para o usuário.
- **Dashboard por papel:** já mostra ações diferentes para aluno e professor, mas não lista as tarefas
  atribuídas ao aluno.

---

# Fase 4: testes e verificação

## Dependências

- `pnpm audit` apontava **39 vulnerabilidades em produção** (1 crítica em `proxy-addr`, 14 altas: `@trpc/server`,
  `drizzle-orm`, `zod`, `nanoid`, `path-to-regexp`, `body-parser`, `nodemailer`, entre outras) e **53 no total**.
  Após as atualizações (`express` 4.22, `@trpc/*` 11.32, `drizzle-orm` 0.45, `zod` 4.6, `nodemailer` 10,
  `vitest` 4, `vite` 7.3, `tailwindcss` 4.3) e os overrides em `pnpm.overrides`: **0 vulnerabilidades conhecidas**.
- `nodemailer` 7 → 10 (versões maiores): as mudanças incompatíveis não afetam o uso do projeto, e um teste
  envia por um servidor SMTP real (`server/mailer.test.ts`).
- Os overrides devem ser revistos a cada atualização: quando a dependência direta já trouxer a versão
  corrigida, o override pode sair.

## Testes

- **Matriz de autorização** (`server/authz-matrix.test.ts`): 36 procedures × 6 perfis = 216 casos sobre
  SQLite real. Validei que ela pega regressões removendo de propósito uma checagem; os casos
  correspondentes falharam.
- O antigo `nexus.test.ts`, que usava banco simulado, foi removido: a matriz e os testes de segurança cobrem
  o mesmo, com banco real.
- **E2E (Playwright, 18 testes, ~1 min, estáveis em 3 execuções):**
  - cadastro → solicitação de participação → aprovação → notificação → membro;
  - proposta de aluno → aprovação pela professora → projeto oficial → notificação;
  - `?next=` (inclusive tentativa de open redirect);
  - redefinição de senha pelo admin (link de uso único, sessões encerradas);
  - axe-core por perfil (visitante, aluno, professora, admin);
  - ausência de rolagem horizontal em 390 px;
  - teclado no menu mobile e link "Pular para o conteúdo".
- O E2E roda contra o build de produção com banco descartável (`e2e/prepare-db.ts`). Cada sessão envia seu
  próprio `X-Forwarded-For` (com `TRUST_PROXY=1`), para não esbarrar no rate limit por IP sem afrouxá-lo.

## Problemas encontrados pelos testes da Fase 4 (corrigidos)

- Clicar no título ou na área do card de projeto não abria o projeto (só o "Ver mais" era link).
- Contraste insuficiente em `/aprovacoes` (botão roxo), no formulário de proposta (azul) e no contador
  de notificações (vermelho).
- Seletores de papel no admin sem nome acessível.
- Botão "Propor Projeto" apontando para uma rota inexistente (`/meus-projetos/propor`).

## Limites da verificação

- A auditoria automática cobre cerca de 30–40% dos critérios WCAG. Continua recomendado um teste manual
  com leitor de tela (NVDA ou VoiceOver) e com navegação só por teclado nos fluxos principais.
- O E2E roda apenas no Chromium. Firefox e WebKit podem ser adicionados em `playwright.config.ts`
  (os navegadores precisam estar instalados no CI).
- Não há testes de carga. Com SQLite e o mutex de escrita, o throughput de escrita é limitado a um
  processo; ver a seção de concorrência da Fase 2.

## Financeiro, horas de dedicação e comprovante de participação

**Financeiro (`/projetos/:id/financeiro`)**

- Valores em **centavos inteiros** (sem float). Lançamento: valor 0,01–10 mi, data não futura e ≥ 2000, categoria
  fixa (CHECK no banco). Orçamento previsto opcional; o painel compara orçado × gasto, por categoria e por mês.
- **Leitura e escrita só para o responsável pelo projeto e admins** (`requireProjectManager`). Membros e outros
  professores não veem valores. Excluir/editar verifica o projeto do _lançamento_, não o informado pelo cliente.
- Exportação CSV gerada no navegador (`shared/csv.ts`): células iniciadas por `= + - @` recebem apóstrofo
  (CSV injection); `;` como separador e BOM para o Excel pt-BR. Teto de 5.000 linhas por exportação.
- Não há anexo de comprovantes fiscais (nota/recibo) nem aprovação em duas etapas: é um **registro de controle**,
  não contabilidade. Mudanças são auditadas só em log (`logger.info`), sem tabela de histórico.

**Horas (`/minhas-horas`, `/projetos/:id/horas`)**

- Horas são **autodeclaradas e só contam depois de aprovadas** pelo responsável. Quem registra não aprova as
  próprias (inclusive o responsável). Aprovadas ficam imutáveis (nem edição nem exclusão).
- Regras no servidor, dentro de transação: só participa quem é membro/responsável (admin que não participa
  **não** registra), nada no futuro, nada antes da entrada no projeto, tarefa precisa ser do projeto e teto de
  **16 h/dia somando todos os projetos** (testado com requisições simultâneas).
- Datas têm tolerância de ±1 dia: o navegador envia a data local (UTC-3) e o servidor compara em UTC; sem isso,
  entre 21h e 24h "hoje" seria recusado.

**Comprovante em PDF (`reports.*`, `/verificar/:codigo`)**

- Só entram **horas aprovadas** e tarefas concluídas atribuídas à pessoa em projetos aprovados. Cada emissão grava
  um **instantâneo (JSON) + SHA-256** e um código `NX-XXXX-XXXX-XXXX` (~59 bits, `crypto.randomInt`).
- O PDF é gerado no navegador (jsPDF + qrcode, carregados sob demanda) a partir do instantâneo; o QR aponta para
  `/verificar/<código>?h=<16 primeiros hex do hash>`. A página pública mostra o instantâneo gravado e avisa se o
  PDF em mãos tem hash diferente, se o registro foi alterado no banco ou se foi **revogado** pelo aluno.
- A verificação é pública por desenho e limitada a 30 consultas/min por IP. Expõe só o que consta no PDF
  (nome, instituição, curso, projetos, horas); **sem e-mail nem data de nascimento**.
- Limites assumidos: a data de conclusão de tarefa não é registrada (o relatório lista apenas os títulos); o
  comprovante prova o que o **sistema registra**, não que o aluno de fato trabalhou — a validade depende da
  aprovação do responsável; não há assinatura digital ICP-Brasil, e a instituição pode exigir documento próprio.

## Integridade no banco (migração 0005)

**Auditoria do esquema (17 tabelas, SQLite/libSQL):** `integrity_check` ok, `foreign_key_check` vazio, `foreign_keys=ON`.
Achados: 8 chaves estrangeiras sem índice (apagar o pai varre a tabela filha) e regras de negócio das horas/comprovantes
garantidas só pela aplicação.

**O que a migração faz** (só atua em novas gravações; nenhum dado existente é alterado; validada atualizando um banco
0004 com dados):

- 8 índices nas FKs descobertas (`skillId` em `user_skills`/`project_skills`, `taskId`/`reviewedBy` em `time_entries`, etc.).
- Gatilhos no banco: datas de calendário válidas (`workDate`, `spentOn`); **teto de 16 h/dia** atômico (vale entre
  instâncias do Turso, onde o mutex do processo não ajuda); **horas aprovadas imutáveis** (projeto, pessoa, data, minutos,
  descrição); **ninguém revisa as próprias horas**; **comprovante imutável** (código, dono, instantâneo, hash) e
  **revogação irreversível**.
- Gatilhos não aparecem no `schema.ts` (o drizzle-kit não os modela); vivem só em `drizzle/0005_*.sql` e são cobertos por
  `server/integridade-banco.test.ts`. As cascatas (`ON DELETE CASCADE`/`SET NULL`) continuam funcionando.
- A aplicação continua validando antes (mensagens amigáveis); o banco é a última barreira.

**Riscos conhecidos, não alterados (decisão de produto):**

- Apagar um **projeto** apaga em cascata gastos e horas dele (os comprovantes já emitidos sobrevivem, pois guardam o
  instantâneo). Se isso for indesejável, trocar por arquivamento (soft delete) em vez de `DELETE`.
- `time_entries.userId` e `participation_reports.userId` usam `CASCADE`: se um dia existir exclusão de conta, ela apagaria
  as horas e os comprovantes (a verificação pública passaria a dizer "não encontrado"). Hoje nenhum código apaga usuários.
- O re-review de horas já aprovadas (aprovar → rejeitar) continua permitido ao responsável; comprovantes já emitidos não mudam.

**Armazenamento adequado:** arquivo SQLite local (WAL) só para um servidor; **Turso/libSQL** (`NEXUS_MODE=production`) para
vários servidores/serverless. A demonstração no Vercel usa SQLite em `/tmp`, **efêmero**: não serve para dados reais.
