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
