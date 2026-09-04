# Roteiro de Apresentação - Nexus Academic

Data sugerida: 04/09/2026  
Duração sugerida: 8 minutos de fala + 4 a 6 minutos de demonstração

## Objetivo da apresentação

Apresentar o Nexus Academic como uma proposta funcional para aproximar alunos dos projetos de PD&I e, ao mesmo tempo, entregar ao professor uma área administrativa clara para acompanhar propostas, equipes, cronogramas, anexos, relatórios e indicadores.

A mensagem central é simples: o aluno precisa enxergar oportunidades reais para participar; o professor precisa controlar o fluxo acadêmico sem depender de conversas soltas, planilhas e retrabalho.

## Fala por slide

### 1. Nexus Academic

Abra dizendo que o projeto nasceu para organizar o ciclo de Pesquisa, Desenvolvimento e Inovação em um ambiente acadêmico. Reforce que a plataforma não é apenas uma vitrine: ela também concentra proposta, revisão, participação, execução e relatório.

Fala sugerida:

> Professor, a ideia do Nexus Academic é unir dois lados do mesmo problema: atrair o aluno para projetos reais e dar ao professor uma visão organizada do que está acontecendo em cada etapa.

### 2. Gestão de PD&I hoje

Explique o problema atual de forma próxima da rotina: planilhas, e-mail, WhatsApp e sistemas institucionais acabam dividindo o histórico. O professor precisa reconstruir decisões e o aluno muitas vezes nem descobre que havia uma oportunidade aberta.

### 3. Quem sofre

Separe a dor por papel. Para o aluno, falta clareza de entrada. Para o professor, falta controle do fluxo. Para a coordenação, falta visão consolidada.

### 4. A solução

Use este slide como frase de produto. O Nexus centraliza o ciclo do projeto e respeita papéis: o aluno participa; o professor orienta, aprova e acompanha; a administração vê indicadores e auditoria.

### 5. Fluxo do projeto

Mostre o fluxo inspirado no LMPP: ideia, revisão, equipe, execução e relatório. Explique que cada etapa deixa rastro no sistema, evitando que o projeto dependa só de mensagens informais.

### 6. Papéis e permissões

Reforce o ponto pedido no aprimoramento: as questões administrativas ficam voltadas ao professor e à coordenação. O aluno não recebe telas de gestão institucional; ele vê oportunidades, propostas, tarefas e participação.

### 7. Vitrine para atrair alunos

Este é o chamariz para o aluno. Mostre bolsas, eventos, oficinas, editais e vagas como portas de entrada. Diga que essa parte aumenta o interesse porque transforma o projeto em algo visível e convidativo.

### 8. Painel por papel

Explique que o dashboard muda conforme o perfil. O professor enxerga revisão e indicadores; o aluno tem um caminho mais simples e orientado para oportunidades.

### 9. Proposta do aluno

Mostre que o aluno consegue registrar uma ideia com status. O ganho aqui é comunicação: ele sabe se está em rascunho, aguardando revisão, aprovada ou rejeitada.

### 10. Revisão do professor

Explique que o professor recebe a proposta estruturada, analisa e registra a decisão. Isso reduz perda de histórico e cria base para auditoria.

### 11. Projeto em execução

Mostre o coração operacional: anexos, relatórios, pareceres, convites, avaliadores e cronograma. Essa parte comprova que o projeto não para na aprovação.

### 12. Matching por competência

Explique o diferencial para o aluno: a plataforma aproxima projetos de perfis por competências. Isso ajuda o aluno a encontrar algo compatível com o que sabe e com o que deseja aprender.

### 13. Arquitetura técnica

Fale de forma objetiva. O projeto usa React, tRPC, serviços de domínio, repositórios e Drizzle. A stack atual foi mantida para evoluir sem reescrever tudo.

### 14. Segurança

Mostre os pontos centrais: senha com bcrypt, bloqueio por tentativas falhas, permissões por papel, auditoria e validação compartilhada. Evite prometer segurança absoluta; diga que cobre a base necessária para o protótipo e para uma defesa acadêmica.

### 15. Antes x Depois

Use a tabela como prova objetiva. Destaque: senha não vaza mais, aluno consegue solicitar participação, cores hardcoded em TSX foram zeradas, testes subiram de 62 para 136 e a cobertura de domínio ficou em 90,30%.

Também cite com honestidade a dívida restante: ainda existe arquivo grande na camada de repositório, então o próximo passo técnico é fatiar essa parte com calma.

### 16. Qualidade

Mostre a bateria de validação. O projeto passou em lint, checagem de tipos, testes, cobertura e build. Explique também o que ainda não foi automatizado: Playwright, axe e teste de carga.

### 17. Escalabilidade

Responda antes que perguntem: SQLite serve para demonstração local e protótipo; para piloto maior, o caminho é Postgres ou libSQL gerenciado, storage externo e envio real de e-mail.

### 18. Roadmap

Mostre maturidade. O projeto já é apresentável, mas os próximos passos são testes de ponta a ponta, acessibilidade automatizada, infraestrutura gerenciada, operação acadêmica mais completa e piloto pequeno.

### 19. Encerramento

Feche pedindo validação do fluxo, não só avaliação técnica. A melhor próxima decisão do professor é escolher um piloto controlado: uma turma, um laboratório ou um conjunto pequeno de projetos.

## Demonstração prática

### Preparação local

Use estes comandos antes da apresentação:

```bash
pnpm install
copy .env.example .env
pnpm db:push
pnpm seed:demo
pnpm dev
```

Usuários para demonstração:

| Perfil | E-mail | Senha |
|---|---|---|
| Aluno | `aluno.demo@nexus.edu.br` | `Nexus@2026!` |
| Professor | `professor.demo@nexus.edu.br` | `Nexus@2026!` |
| Admin | `admin.demo@nexus.edu.br` | `Nexus@2026!` |

### Ordem sugerida da demo

1. Abrir `/editais` sem login e mostrar bolsas, eventos, oficinas e vagas.
2. Entrar como aluno e abrir `/compatibilidade` para mostrar projetos recomendados por competências.
3. Abrir `/minhas-propostas` e mostrar a proposta aguardando revisão.
4. Entrar como professor e abrir `/dashboard` para mostrar a visão administrativa.
5. Abrir `/aprovacoes` para mostrar a fila de revisão de propostas.
6. Abrir um projeto em `/projetos/:id/operacional` e mostrar anexos, relatórios, convites e cronograma.
7. Abrir `/gestao` para mostrar coordenação, grupos, exportações e digest.

## Perguntas prováveis e respostas

### 1. Por que não usar só o SIGAA?

O SIGAA continua sendo importante para o registro institucional. O Nexus Academic não tenta substituir esse papel. A proposta é atuar antes e durante o projeto: divulgação de oportunidades, captação de alunos, revisão de proposta, organização da equipe, acompanhamento das entregas e geração de evidências.

### 2. Isso escala para quantos usuários?

Para demonstração e piloto pequeno, a arquitetura atual atende bem. Para um piloto maior, o banco local deve ser trocado por Postgres ou libSQL gerenciado, anexos devem ir para storage externo e o envio de e-mail deve sair da fila simulada para um provedor real. A estrutura de serviços e repositórios foi organizada pensando nessa troca.

### 3. Quanto disso foi feito com IA?

A IA foi usada como apoio de desenvolvimento, revisão e refatoração, mas as decisões do produto, validações, fluxos e critérios de apresentação precisam ser defendidos por quem apresenta. O ponto importante é que o código final está versionado, testado e explicável.

### 4. Por que SQLite?

SQLite facilita rodar a demonstração local sem depender de servidor externo. Para apresentação acadêmica, isso reduz atrito. Em produção ou piloto maior, a escolha recomendada é migrar para Postgres ou libSQL gerenciado.

### 5. Como garantir que um aluno não vê dados de outro aluno?

O sistema separa acesso por papel e por vínculo. Existem rotas protegidas no frontend, procedures protegidas no tRPC e regras de domínio no backend. Além disso, decisões sensíveis geram auditoria. A Fase 6 incluiu testes específicos para impedir acesso indevido a dados e rotas.

### 6. O projeto já está pronto para produção?

Ele está pronto para demonstração estruturada e para um piloto controlado. Antes de produção institucional, ainda faltam teste de carga, acessibilidade automatizada com axe, testes ponta a ponta com Playwright, infraestrutura gerenciada e revisão de segurança mais completa.

### 7. O que foi mais importante melhorar?

A segurança e a clareza do fluxo. O projeto deixou de ser apenas um conjunto de páginas e passou a ter regra de permissão, auditoria, domínio testado e uma vitrine para chamar alunos.

### 8. Como o professor ganha tempo?

O professor ganha uma fila de revisão, controle de chamadas, acompanhamento de relatórios, histórico de decisões e visão por projeto. Isso reduz mensagens soltas e facilita prestar contas sobre andamento.

### 9. E a LGPD?

O protótipo já evita exposição desnecessária, não retorna hash de senha para o cliente, separa permissões e agora possui a rota `/privacidade` com linguagem de piloto acadêmico. Para produção institucional, ainda é necessário validar base legal, retenção de dados, canal de atendimento e rotina formal de exclusão/exportação com o professor responsável.

### 10. Qual seria o primeiro piloto ideal?

Um piloto pequeno: um professor, uma turma ou laboratório e três a cinco projetos. Assim dá para validar se alunos encontram oportunidades, se professores conseguem revisar propostas e se os relatórios realmente ajudam na gestão.

## Fechamento sugerido

> A principal ideia do Nexus Academic é transformar projeto acadêmico em fluxo visível. O aluno encontra oportunidade, o professor acompanha com controle e a coordenação passa a ter evidência. O próximo passo que eu gostaria de validar com o senhor é se esse fluxo faz sentido para um piloto pequeno no LMPP.
