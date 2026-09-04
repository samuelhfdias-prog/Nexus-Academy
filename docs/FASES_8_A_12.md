# Fases 8 a 12 - Continuação do Nexus Academic

O prompt original do projeto definia entregas até a Fase 7. As Fases 8 a 12 foram estruturadas como continuação natural do roadmap já registrado na apresentação: preparar o Nexus Academic para um piloto acadêmico mais defensável, com privacidade, auditoria, operação diária e critérios de produção.

## Fase 8 - Piloto e LGPD

Objetivo: deixar claro como o protótipo trata dados no contexto de demonstração e piloto.

Entregas:

- página pública `/privacidade` com explicação em português sobre dados usados, transparência, direitos e pendências antes de produção;
- aviso de consentimento discreto no layout, com persistência local apenas para ocultar o aviso;
- link de privacidade no rodapé;
- documentação de piloto para orientar a conversa com o professor.

## Fase 9 - Auditoria humanizada

Objetivo: tornar a auditoria institucional compreensível para professor e coordenação.

Entregas:

- a seção de atividade recente em `/gestao` virou trilha de auditoria institucional;
- ações técnicas, como `fase4.relatorio.enviado`, passaram a aparecer com rótulos humanos;
- entidade, autor, data e detalhes relevantes do payload ficaram visíveis sem expor jargão técnico.

## Fase 10 - Operação diária do projeto

Objetivo: transformar a área operacional do projeto em ambiente de trabalho mais completo.

Entregas:

- criação de tarefas diretamente no Kanban do projeto;
- seleção de responsável, prazo e descrição da tarefa;
- registro de diário de bordo com tipo, data, descrição e auditoria;
- atualização do cronograma visual com descrições dos marcos.

## Fase 11 - Rede de qualidade leve

Objetivo: ampliar a cobertura sem adicionar dependências pesadas nesta rodada.

Entregas:

- teste de componente para o aviso de privacidade;
- teste de domínio garantindo que registro de diário de bordo gera auditoria;
- manutenção de `pnpm verificar` como porta de qualidade;
- build de produção como validação final antes do commit.

## Fase 12 - Prontidão para produção e defesa

Objetivo: deixar claro o que está pronto para piloto e o que ainda precisa existir antes de produção institucional.

Entregas:

- plano de piloto documentado em `docs/PLANO_PILOTO.md`;
- decisões arquiteturais das Fases 8 a 12 registradas;
- README atualizado com privacidade, materiais do professor e checklist de execução;
- relatório de testes atualizado com validações finais.

## Critérios de aceite das Fases 8 a 12

- A página pública de privacidade deve abrir sem autenticação.
- O aviso de consentimento deve ser dismissível e não armazenar dado pessoal.
- Professor/admin deve criar tarefas e registros de diário pela área operacional.
- Registro de diário deve gerar auditoria no backend.
- A trilha de auditoria deve usar rótulos compreensíveis em português.
- `pnpm verificar` e `pnpm build` devem passar antes do envio ao GitHub.
