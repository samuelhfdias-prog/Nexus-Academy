# Modelo de Dados

## Decisão da Fase 3

A Fase 3 padroniza datas como texto ISO-8601 em UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`). O prompt sugeria timestamps inteiros, mas a base atual, as telas e os contratos tRPC já consomem datas como strings ISO. A escolha evita uma reconstrução destrutiva de todas as tabelas e mantém compatibilidade com os dados existentes.

A migration `drizzle/0003_modelo_dados.sql` normaliza registros antigos que vinham como `CURRENT_TIMESTAMP` do SQLite, adiciona exclusão lógica e cria tabelas institucionais para tags e auditoria.

## Decisão da Fase 4

A Fase 4 completa a camada de funcionalidades acadêmicas com oportunidades, operação de projetos, recuperação de senha, portfólio público, matching por competências, convites diretos, relatórios, pareceres, avaliadores, grupos de pesquisa e linhas de pesquisa.

## Entidades Principais

- `users`: alunos, professores e administradores.
- `projects`: projetos oficiais de PD&I.
- `student_projects`: propostas criadas por alunos antes da aprovação professoral.
- `calls`: editais, chamadas, bolsas, eventos, oficinas e vagas publicadas.
- `call_applications`: manifestações de interesse dos alunos em chamadas.
- `project_attachments`: arquivos e evidências vinculados a projetos.
- `project_reports`: planos, relatórios parciais/finais e pareceres.
- `password_reset_tokens`: tokens seguros para recuperação de senha.
- `email_outbox`: fila interna para mensagens institucionais.
- `project_invitations`: convites diretos para entrada em projetos.
- `review_comments`: comentários e histórico de revisão de relatórios.
- `project_reviewers`: avaliadores vinculados a projetos.
- `research_groups`: grupos de pesquisa coordenados por professores.
- `research_lines`: linhas de pesquisa vinculadas a grupos.
- `participation_requests`: solicitações de entrada em projetos.
- `project_members`: vínculo entre usuários e projetos.
- `project_tasks`: tarefas operacionais de cada projeto.
- `project_timeline`: marcos, reuniões, entregas e publicações.
- `skills`, `user_skills`, `project_skills`: competências de alunos/professores e demandas de projetos.
- `tags`, `project_tags`: tags normalizadas para busca e filtros.
- `audit_log`: trilha institucional de aprovações, rejeições, mudanças de papel e exclusões.
- `notifications`: avisos exibidos aos usuários.

## Soft Delete

As tabelas `projects`, `student_projects`, `project_tasks`, `calls`, `project_attachments`, `project_invitations` e `research_groups` usam `deletedAt` ou status equivalente. Leituras comuns filtram registros excluídos, mas o histórico permanece no banco para auditoria acadêmica.

## Tags

O campo legado `projects.tags` foi preservado para compatibilidade com as telas atuais. Em paralelo, `tags` e `project_tags` passam a guardar os vínculos normalizados. Ao criar ou atualizar um projeto, o repositório sincroniza as duas representações.

## Auditoria

Eventos sensíveis são gravados em `audit_log` com:

- entidade afetada;
- identificador da entidade;
- ação executada;
- autor da ação;
- payload JSON quando houver contexto adicional;
- data em ISO UTC.

## Diagrama ER

```mermaid
erDiagram
  users ||--o{ projects : orienta
  users ||--o{ student_projects : propoe
  users ||--o{ project_members : participa
  users ||--o{ participation_requests : solicita
  users ||--o{ calls : publica
  users ||--o{ call_applications : demonstra_interesse
  users ||--o{ project_attachments : envia
  users ||--o{ project_reports : submete
  users ||--o{ project_invitations : recebe
  users ||--o{ review_comments : comenta
  users ||--o{ project_reviewers : avalia
  users ||--o{ research_groups : coordena
  users ||--o{ user_skills : possui
  users ||--o{ notifications : recebe
  users ||--o{ audit_log : executa

  projects ||--o{ project_members : tem
  projects ||--o{ participation_requests : recebe
  projects ||--o{ project_tasks : organiza
  projects ||--o{ project_timeline : planeja
  projects ||--o{ project_skills : demanda
  projects ||--o{ project_tags : classifica
  projects ||--o{ project_attachments : documenta
  projects ||--o{ project_reports : entrega
  projects ||--o{ project_invitations : convida
  projects ||--o{ review_comments : recebe_parecer
  projects ||--o{ project_reviewers : possui_avaliador

  student_projects }o--o| projects : gera

  calls ||--o{ call_applications : recebe

  research_groups ||--o{ research_lines : organiza

  skills ||--o{ user_skills : compoe
  skills ||--o{ project_skills : atende

  tags ||--o{ project_tags : vincula

  users {
    integer id PK
    text openId
    text email
    text role
    text createdAt
    text updatedAt
  }

  projects {
    integer id PK
    text title
    text thematicArea
    text status
    text approvalStatus
    integer ownerId FK
    text startDate
    text tags
    text deletedAt
  }

  student_projects {
    integer id PK
    integer studentId FK
    text status
    integer linkedProjectId FK
    text deletedAt
  }

  calls {
    integer id PK
    text title
    text category
    text status
    text startsAt
    text endsAt
    integer createdBy FK
    text deletedAt
  }

  call_applications {
    integer id PK
    integer callId FK
    integer userId FK
    text status
    integer reviewedBy FK
    text reviewedAt
  }

  project_attachments {
    integer id PK
    integer projectId FK
    integer uploadedBy FK
    text fileName
    text visibility
    text deletedAt
  }

  project_reports {
    integer id PK
    integer projectId FK
    integer submittedBy FK
    text type
    text status
    integer reviewedBy FK
  }

  project_invitations {
    integer id PK
    integer projectId FK
    integer invitedUserId FK
    integer invitedBy FK
    text status
    text deletedAt
  }

  research_groups {
    integer id PK
    text name
    integer coordinatorId FK
    text status
    text deletedAt
  }

  research_lines {
    integer id PK
    integer groupId FK
    text title
    text thematicArea
  }

  audit_log {
    integer id PK
    text entity
    integer entityId
    text action
    integer actorId FK
    text payload
    text createdAt
  }
```
