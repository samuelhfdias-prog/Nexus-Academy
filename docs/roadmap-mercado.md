# Pesquisa de mercado e roadmap de funcionalidades

Resultado da auditoria de segurança desta rodada (dependências e XSS) e de uma
pesquisa sobre serviços comparáveis, com uma ressalva direta antes de começar:
**"funcionalidades completas" e "máximo de cenários" não têm linha de chegada.**
Todo concorrente citado aqui — SUAP, Lattes, Open Badges, Asana — também está
em desenvolvimento contínuo há anos. Entrego uma versão **mais completa do que
estava**, com dois itens corrigidos/implementados nesta rodada e um roadmap
priorizado para o resto, em vez de prometer uma entrega infinita que não existe
na prática.

## 1. Segurança — resultado desta rodada

**`pnpm audit`: 14 vulnerabilidades (3 críticas, 8 altas, 2 moderadas, 1 baixa) → 0.**

| Pacote                                                        | Era           | Agora               | Motivo                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------- | ------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jspdf` (produção, gera o comprovante)                        | 3.0.4         | 4.2.1               | 2 críticas e 6 altas: LFI/path traversal, injeção de HTML, execução de JS via `AcroForm`/`addJS`, DoS por dimensões de BMP/GIF maliciosas. O app só chama `doc.text`, `doc.addImage` (com QR gerado localmente) e `doc.rect` — nunca as APIs vulneráveis — mas a versão antiga mantinha a superfície exposta por nada. |
| `cross-spawn` (via `eslint`/`cross-env`, só build)            | <7.1.1        | ≥7.1.1 (override)   | injeção de argumento/comando, restrita a Windows e a tempo de build; nunca roda em produção.                                                                                                                                                                                                                           |
| `minimatch` (via `eslint-typescript`/`@vercel/nft`, só build) | 11.0.6–11.0.9 | ≥11.0.10 (override) | bypass de cache-key; mesmo escopo de build.                                                                                                                                                                                                                                                                            |

Não subi `eslint` para a v10 porque quebra o peer dependency de
`eslint-plugin-jsx-a11y` e `eslint-plugin-react-hooks` — o risco de regressão
no lint de acessibilidade é maior que o da vulnerabilidade (dev-only,
Windows-only) que essa major resolveria. Resolvi via `pnpm.overrides`, mais
preciso.

### XSS persistente — teste de ponta a ponta no site publicado

Testei com payloads reais (`<img src=x onerror=...>`, `<script>`, `"><svg onload=...>`)
nos três campos de texto livre acessíveis a um aluno comum: nome no cadastro,
bio/instituição/curso do perfil, título/descrição de proposta de projeto.
Depois visualizei o conteúdo como **aluno, professora e admin** (dashboard,
perfil, lista de propostas, tabela de usuários do admin).

**Resultado: nenhum payload executou em nenhuma tela.** O texto aparece sempre
como string literal (`&lt;img src=x onerror=...&gt;`), nunca como tag real —
o React escapa por padrão. Único uso de `dangerouslySetInnerHTML` no projeto
é um componente de gráfico do shadcn/ui que só recebe cores fixas do código,
nunca dado de usuário. CSV já tinha proteção contra _formula injection_ desde
a Fase 4. Não achei vetor de XSS no sistema.

## 2. O que a pesquisa de mercado mostrou

Busquei por fontes primárias: páginas oficiais de institutos federais sobre o
[SUAP](https://docs-dgti.ifce.edu.br/doku.php?id=sistemas:suap:sobre), o
[anúncio do CNPq sobre a nova Plataforma Lattes](https://www.gov.br/cnpq/pt-br/assuntos/noticias/cnpq-em-acao/plataforma-lattes-atinge-10-milhoes-de-curriculos-cadastrados-e-lanca-novo-visual)
(novembro/2026), a especificação [Open Badges 3.0 / 1EdTech](https://www.pok.tech/en/digital-credentials/open-badge-3-0)
para credenciais digitais verificáveis, e comparativos de funcionalidades de
ferramentas de gestão de projeto ([Celoxis](https://www.celoxis.com/article/project-management-software-features),
[ONES](https://ones.com/blog/the-complete-project-management-software-features-list-2026-checklist/)).
Os comparativos de ferramentas de PM são majoritariamente blogs de fornecedores
— tratei como indicativos, não como norma.

| Referência                                                                                                                   | O que ela faz bem                                                                                                              | Relevância para o Nexus Academic                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SUAP** (usado em >70% dos Institutos Federais, segundo nota institucional de um IF — não confirmado de forma independente) | Um sistema único cobre ensino, pesquisa **e** extensão, com módulo de pesquisa oficializado por portaria em pelo menos um IF   | O Nexus já cobre projetos/membros/tarefas/horas/financeiro — o equivalente ao módulo de pesquisa do SUAP. Falta o lado "extensão" (editais, fluxo de submissão de proposta pública) e due integração com o fluxo administrativo da instituição, que é fora do escopo de uma ferramenta de um só campus.                                                    |
| **Plataforma Lattes** (CNPq, ~10 milhões de currículos)                                                                      | Busca por ORCID/ISSN/DOI, QR Code no perfil para compartilhar                                                                  | O Nexus já gera QR Code — só que no comprovante de horas, não no perfil. Lattes não faz verificação de autenticidade por hash como o Nexus faz; nisso o Nexus já está à frente.                                                                                                                                                                            |
| **Open Badges 3.0 / Credly / Badgr**                                                                                         | Credencial é um _Verifiable Credential_ W3C, com assinatura criptográfica e lista de revogação interoperável entre plataformas | O comprovante do Nexus (`NX-XXXX-XXXX-XXXX` + hash SHA-256 + revogação) resolve o mesmo problema (prova verificável, revogável) só que com um padrão **proprietário**, não portável para fora do Nexus. Virar Open Badges 3.0 daria interoperabilidade real (o aluno leva a credencial para o LinkedIn, por exemplo) — mas é reescrever o formato do zero. |
| **Ferramentas de PM (Asana/Trello/Monday/ClickUp)**                                                                          | Múltiplas visões (lista, quadro, calendário, Gantt), rastreamento de tempo, visão de carga de trabalho                         | O Nexus tinha só lista de tarefas e já tinha rastreamento de horas. Faltava o quadro — **implementado nesta rodada** (seção 3). Calendário e Gantt continuam ausentes.                                                                                                                                                                                     |

## 3. O que foi implementado nesta rodada

**Quadro kanban para tarefas do projeto** (`/projetos/:id`, aba Tarefas):
alternância Lista/Quadro, três colunas (Pendente / Em andamento / Concluído).
Arrastar-e-soltar nativo do navegador, **sem nova dependência** — e, como
arrastar não é acessível por teclado nem leitor de tela, cada cartão também
tem um `<select>` que move a tarefa do mesmo jeito. Reaproveita a mutation e a
autorização que já existiam (`projectTasks.updateStatus`: responsável do
projeto, admin, ou a pessoa a quem a tarefa foi atribuída). Coberto por E2E
(criação de tarefa, movimentação pelo seletor, axe no quadro) e pelos 435
testes unitários e 30 E2E totais, todos verdes.

### Segunda rodada: comprovação, relatórios, recomendação e indicadores

- **Comprovação de realização.** Cada registro de horas aceita horário de
  início (opcional) e um link de comprovação (foto, commit, ata, documento).
  Cada despesa aceita nº da nota fiscal/recibo e link do comprovante. Links só
  `http(s)`; o banco recusa horário inválido, sobreposição no mesmo dia e
  alteração de horário/comprovação depois da aprovação (migração 0006).
- **Relatório de Participação e Comprovações (aluno).** PDF com resumo por
  projeto e por mês, tabela Data · Horário · Duração · Atividade · Aprovação ·
  Comprovação (link clicável), anexo numerado com os links completos e QR de
  verificação pública. A página `/verificar/:codigo` mostra os mesmos registros.
- **Relatório financeiro completo (responsável do projeto).** PDF com
  identificação, KPIs, barra de execução, totais por categoria e por mês
  (acumulado), despesas detalhadas com documento e comprovante, conformidade
  documental (lista das despesas sem comprovação), horas por participante e
  campos de assinatura. O CSV ganhou as colunas de documento e comprovante.
- **Recomendação explicada aluno↔projeto** no dashboard do aluno e na página do
  projeto (para o responsável), sempre mostrando por que cada sugestão apareceu.
- **Indicadores e alertas** (`/indicadores`, professor e admin): KPIs, horas
  por mês e por área, lacuna de competências (demanda × oferta), tabela por
  projeto, alertas automáticos e exportação CSV.
- **Home** sem promessas que o sistema não cumpria ("tempo real", "produção
  científica", "conquistas"); **seed de demonstração** com 5 projetos em
  estados diferentes para que todos os alertas e gráficos tenham dados.

## 4. Roadmap priorizado (não implementado)

Dividido por quanto cada item depende de decisão ou acesso que só você pode
dar.

### Sem dependência externa (posso implementar quando autorizado)

1. **Visão de calendário** para datas de entrega de tarefas e período dos
   projetos — dado já existe (`dueDate`, `startDate`/`endDate`); falta só a UI.
2. **Linha do tempo/Gantt simples** — a tabela `project_timeline` já registra
   eventos; hoje aparece como lista cronológica no projeto, não como gráfico.
3. **Perfil público com QR Code** (como o novo Lattes) — reaproveitaria o
   gerador de QR que já existe para o comprovante.

### Precisa de decisão sua (sem dependência de terceiros)

4. **Migrar o comprovante para o padrão Open Badges 3.0** — ganha
   interoperabilidade (o aluno carrega a credencial em qualquer verificador
   compatível, LinkedIn incluso), perde a simplicidade do formato atual e muda
   os dados já emitidos (não é compatível com os comprovantes existentes). É
   uma decisão de arquitetura, não um ajuste pequeno.
5. **Editais / fluxo de extensão (ao estilo SUAP)** — abertura de chamadas
   públicas pela instituição, submissão competitiva. Muda o modelo de dados
   (hoje todo projeto nasce de uma proposta de aluno ou de criação direta por
   professor/admin) e provavelmente o papel da FATEC como instituição, não só
   do campus.

### Precisa de credencial/serviço de terceiro (não posso ligar sem você)

6. **E-mails de verdade** (convite por e-mail, resumo semanal) — o código de
   `sendMail` já existe; falta um `SMTP_URL` real, que só você tem.
7. **ORCID / login único institucional** — exigiria registrar a aplicação num
   provedor OAuth/ORCID e receber client ID/secret.
8. **Qualquer item que precise de um host novo na rede do ambiente de nuvem**
   (ex.: um serviço de assinatura digital de PDF) exige sua aprovação explícita
   antes que eu possa sequer tentar.

## 5. O que não refiz nesta rodada

Não reabri a auditoria de design (PRs #8/#9 já cobriram isso) nem o teste de
carga/DoS. Não testei o quadro kanban em dispositivo real, só Chromium
headless — mesma ressalva de sempre.
