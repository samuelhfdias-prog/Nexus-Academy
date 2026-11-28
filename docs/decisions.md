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
