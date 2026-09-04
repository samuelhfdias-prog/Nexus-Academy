# Plano de Piloto - Nexus Academic

## Objetivo

Validar o Nexus Academic em um cenário pequeno, controlado e próximo da rotina do LMPP, antes de qualquer adoção institucional ampla.

O piloto deve responder a quatro perguntas:

- os alunos conseguem encontrar oportunidades de projeto com clareza?
- o professor consegue revisar propostas e acompanhar equipes com menos retrabalho?
- os relatórios, anexos e tarefas ajudam a organizar o histórico do projeto?
- os indicadores gerados são úteis para coordenação e prestação de contas?

## Escopo sugerido

Tempo recomendado: 4 a 6 semanas.

Participantes:

- 1 professor responsável;
- 1 turma ou grupo de 8 a 15 alunos;
- 3 a 5 projetos reais ou semirreais do laboratório;
- 1 pessoa com papel admin para acompanhar permissões e indicadores.

Rotas usadas no piloto:

- `/editais`: divulgação de bolsas, eventos, oficinas, editais e vagas;
- `/projetos`: vitrine pública de projetos;
- `/compatibilidade`: recomendação aluno-projeto por competência;
- `/minhas-propostas`: propostas criadas por alunos;
- `/aprovacoes`: revisão professoral;
- `/projetos/:id/operacional`: anexos, relatórios, tarefas, convites, diário de bordo e cronograma;
- `/gestao`: coordenação, exportações, grupos, indicadores e auditoria;
- `/privacidade`: orientação de dados e LGPD para piloto.

## Roteiro de execução

### Semana 1 - Preparação

- Criar usuários de demonstração ou contas reais controladas.
- Cadastrar competências dos alunos participantes.
- Publicar pelo menos uma chamada de bolsa, uma oficina e uma vaga.
- Cadastrar projetos com áreas, competências esperadas e limite de membros.
- Apresentar a página de privacidade e confirmar escopo dos dados usados.

### Semanas 2 e 3 - Entrada dos alunos

- Alunos acessam editais, projetos e compatibilidade.
- Alunos manifestam interesse em chamadas e solicitam participação em projetos.
- Alunos criam ao menos uma proposta própria.
- Professor revisa inscrições, convites e propostas.

### Semanas 4 e 5 - Operação

- Professor registra tarefas e marcos no diário de bordo.
- Equipe envia anexos e relatórios parciais.
- Professor emite parecer e solicita ajustes quando necessário.
- Coordenação acompanha auditoria, grupos, indicadores e exportações.

### Semana 6 - Fechamento

- Exportar CSV/PDF de projetos.
- Revisar relatório de testes e pendências técnicas.
- Coletar feedback dos participantes.
- Definir se a próxima etapa será novo piloto, expansão ou pausa para refatoração técnica.

## Indicadores mínimos

| Indicador | Como medir | Meta inicial |
|---|---|---|
| Alunos que acessaram oportunidades | inscrições ou solicitações registradas | 70% do grupo piloto |
| Propostas submetidas | registros em `student_projects` | pelo menos 3 |
| Tempo médio de revisão | diferença entre submissão e parecer | até 7 dias |
| Projetos com tarefa ativa | tarefas em `project_tasks` | 100% dos projetos piloto |
| Projetos com diário de bordo | eventos em `project_timeline` | 100% dos projetos piloto |
| Relatórios enviados | registros em `project_reports` | pelo menos 1 por projeto |
| Pendências críticas | erros bloqueantes reportados | 0 no fechamento |

## Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Aluno não entende por onde começar | Usar `/editais` como porta de entrada e orientar o cadastro de competências. |
| Professor sentir aumento de trabalho | Limitar o piloto a poucos projetos e usar tarefas/diário apenas para marcos relevantes. |
| Dados pessoais sem governança formal | Usar apenas dados mínimos e revisar `/privacidade` com o responsável antes do piloto. |
| Banco local limitar colaboração real | Manter SQLite na apresentação e planejar Postgres/libSQL antes de uso multiusuário contínuo. |
| Falta de evidência para banca | Exportar relatório, capturas, auditoria e métricas ao fim do ciclo. |

## Checklist antes do piloto

- `pnpm verificar` passando.
- `pnpm build` passando.
- `pnpm seed:demo` funcionando em ambiente local.
- Professor consegue acessar `/gestao`.
- Aluno consegue acessar `/editais`, `/compatibilidade` e `/minhas-propostas`.
- Projeto piloto tem tarefas, cronograma, anexos e relatório planejado.
- Página `/privacidade` revisada com o professor responsável.
- Pendências de produção registradas para não serem confundidas com entrega pronta.

## Decisão esperada do professor

Ao final da apresentação, pedir validação sobre três pontos:

- se o fluxo proposto representa bem a rotina do LMPP;
- quais dados acadêmicos devem ser obrigatórios ou opcionais;
- qual turma, laboratório ou conjunto de projetos seria adequado para um primeiro piloto.
