# LGPD no Nexus Academic

O que o sistema faz para cumprir a Lei Geral de Proteção de Dados
(Lei nº 13.709/2018) e o que continua dependendo da instituição.

> **Aviso sobre as citações.** Os artigos abaixo foram citados de memória. O
> texto oficial no planalto.gov.br não pôde ser consultado do ambiente em que
> isto foi escrito (o acesso foi bloqueado). Antes de publicar a política com
> dados reais, confira cada citação no texto oficial e peça a revisão do
> jurídico da instituição.

## 1. Resumo

| Requisito                                | Onde está                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| Política de privacidade pública          | `/privacidade` (`client/src/pages/Privacidade.tsx`)                                |
| Ciência da política, com versão e data   | checkbox no cadastro; aviso para contas antigas; `users.privacyVersion/AcceptedAt` |
| Acesso e portabilidade (art. 18, II e V) | Perfil → "Baixar meus dados (JSON)" (`privacy.exportMyData`)                       |
| Correção (art. 18, III)                  | edição do perfil                                                                   |
| Eliminação (art. 18, VI)                 | Perfil → "Excluir minha conta" (`privacy.deleteAccount`)                           |
| Registro das operações (art. 37)         | tabela `audit_log`, imutável por gatilhos; aba "Auditoria" no admin                |
| Necessidade e minimização (art. 6º, III) | data de nascimento deixou de ser coletada e foi apagada (migração 0007)            |
| Retenção e descarte (art. 15 e 16)       | `server/services/retentionService.ts`; prazos em `shared/privacy.ts`               |
| Segurança (art. 46)                      | ver [`auditoria-seguranca.md`](auditoria-seguranca.md)                             |
| Comprovante revogado                     | a verificação pública responde "revogado" sem mostrar nome, projetos nem horas     |

## 2. Trilha de auditoria

Tabela `audit_log`: quando (`at`, UTC), quem (`actorId`), o quê (`action`),
sobre o quê (`targetType`, `targetId`, `projectId`), metadados sem dado pessoal
(`meta`, JSON até 500 caracteres) e, **só em eventos de acesso**, o IP.

Ações registradas (catálogo em `shared/audit.ts`):

- **Acesso:** login, falha de login (só o id da conta, se existir; nunca o
  e-mail digitado), logout, cadastro, redefinição de senha.
- **Administração:** mudança de papel (de/para), geração de link de
  redefinição, exportação da trilha.
- **Privacidade:** ciência da política, download dos dados, exclusão da conta,
  execução da retenção.
- **Projetos e prestação de contas:** aprovação, rejeição e exclusão de
  projeto; entrada e saída de membros; análise de pedidos, propostas e horas;
  orçamento e gastos (valores); emissão e revogação de comprovantes (só os 4
  primeiros caracteres do código, porque o código completo dá acesso ao
  conteúdo).

**Imutável no banco** (migração 0007), mesmo que alguém altere o código:

- `UPDATE` de qualquer coluna é recusado, exceto apagar o IP (retenção) e
  anular o autor (exigido pela chave estrangeira).
- `DELETE` é recusado enquanto o registro tiver menos de 5 anos.

**Falha ao gravar.** Fora de transação, a falha é registrada no log e a ação do
usuário segue. Na exclusão de conta, o registro é gravado na mesma transação:
sem auditoria, não há exclusão.

**Demo pública.** Com `DEMO_PUBLIC=1` (senha de admin publicada), o IP não é
guardado, porque qualquer visitante entra como admin e veria os IPs.

## 3. Direitos do titular

### 3.1 Baixar meus dados

JSON com conta, competências, projetos dos quais é responsável, participações,
pedidos, propostas, horas, comprovantes (código e datas), tarefas atribuídas,
notificações e a própria trilha de auditoria. Não inclui hash de senha,
contadores de login nem dados de outras pessoas além de títulos de projeto.
Limite: 5 por hora.

### 3.2 Excluir minha conta

Exige a senha e digitar `EXCLUIR`. Recusada quando:

- a pessoa é o **último administrador**;
- a pessoa ainda é **responsável por projetos**: o projeto precisa de outro
  responsável antes (não há tela de transferência; hoje, peça a um admin).

Numa transação, o sistema:

1. revoga os comprovantes emitidos;
2. apaga horas não aprovadas, participações, competências, notificações,
   pedidos, links de redefinição e propostas em rascunho ou pendentes;
3. desfaz a atribuição de tarefas;
4. anonimiza a linha de `users`: nome "Usuário removido"; e-mail, senha, bio,
   foto, instituição, curso e semestre apagados; papel volta a aluno;
   `sessionVersion` + 1 (todas as sessões caem);
5. grava `privacy.account_deleted` na trilha.

**O que fica, e por quê (art. 16):** horas **aprovadas** e gastos fazem parte
da prestação de contas do projeto e continuam ligados a "Usuário removido". A
trilha de auditoria também fica, pelo prazo de guarda.

Observação jurídica: o inciso VI do art. 18 trata da eliminação de dados
tratados com base no **consentimento**. A base aqui é outra (seção 4), então a
exclusão é oferecida como boa prática, nos limites do art. 16.

## 4. Bases legais (art. 7º e 23)

A FATEC integra o Centro Paula Souza, autarquia estadual. O tratamento se
apoia em:

- execução de políticas públicas e atribuições legais (art. 7º, III, e art. 23)
  para a gestão de PD&I e dos registros acadêmicos;
- cumprimento de obrigação legal (art. 7º, II) para registros de acesso e
  prestação de contas;
- exercício regular de direitos (art. 7º, VI) e legítimo interesse em
  segurança (art. 7º, IX) para a trilha de auditoria.

Por isso o aceite no cadastro é **ciência** da política, não consentimento, e o
aviso para contas antigas não bloqueia o uso. Se a instituição preferir o
consentimento como base, ele precisaria ser livre, específico e revogável, e a
revogação teria de existir na interface.

## 5. Retenção

| Dado                              | Prazo                            | Referência                       |
| --------------------------------- | -------------------------------- | -------------------------------- |
| IP dos registros de acesso        | 183 dias, depois apagado         | Marco Civil da Internet, art. 15 |
| Linha da trilha (sem IP)          | 5 anos (também imposto no banco) | decisão de projeto               |
| Notificações lidas / qualquer     | 180 dias / 365 dias              | necessidade                      |
| Pedidos de participação recusados | 365 dias após a análise          | necessidade                      |
| Links de redefinição de senha     | 7 dias após uso ou vencimento    | necessidade                      |
| Contadores de rate limit          | ao vencer                        | necessidade                      |
| Conta e histórico acadêmico       | enquanto a conta existir         | finalidade                       |

O art. 15 do Marco Civil obriga provedores de aplicação com fins econômicos a
guardar registros de acesso por 6 meses. Uma instituição pública de ensino
talvez não se enquadre; o prazo foi usado como referência e é cumprido (o IP
fica **pelo menos** 6 meses).

**Como roda.** Não há cron no serverless: a rotina roda no máximo a cada 12 h
por instância, disparada por um login, e pode ser chamada pelo botão
"Executar retenção agora" (aba Auditoria) ou por `node dist/retention.js`
(`pnpm db:retention` em desenvolvimento). Na VM:
`docker compose exec app node dist/retention.js`. Se ninguém fizer login por
meses, nada roda: agende o comando se isso for um problema.

Os **backups** guardam cópias com os dados anteriores à exclusão ou ao descarte
até que sejam substituídos (14 dias na VM; janela do Turso na nuvem).

## 6. Configuração

| Variável             | Uso                                                              |
| -------------------- | ---------------------------------------------------------------- |
| `PRIVACY_CONTROLLER` | nome do controlador (padrão: FATEC Pompéia / Centro Paula Souza) |
| `PRIVACY_DPO_NAME`   | nome do encarregado (art. 41)                                    |
| `PRIVACY_DPO_EMAIL`  | e-mail do encarregado; sem ele, a política mostra um aviso       |

Ao mudar o texto da política de forma relevante, aumente
`PRIVACY_POLICY_VERSION` em `shared/privacy.ts`: quem aceitou a versão anterior
volta a ver o aviso, e o cadastro com versão desatualizada é recusado.

## 7. Incidente de segurança (art. 48)

1. Conter: trocar `JWT_SECRET` (derruba todas as sessões), revogar o token do
   Turso, bloquear a conta comprometida.
2. Apurar com a aba Auditoria (filtrar por período e pessoa; exportar CSV).
3. Avaliar se há risco ou dano relevante aos titulares.
4. Se houver, comunicar a ANPD e os titulares pelo encarregado, no prazo do
   regulamento da ANPD (Resolução CD/ANPD nº 15/2024, que fala em 3 dias
   úteis; confira a versão vigente).
5. Registrar o incidente e as medidas tomadas.

## 8. Depende da instituição

- Designar o encarregado (DPO) e preencher `PRIVACY_DPO_*`.
- Revisão jurídica do texto de `/privacidade`.
- Registro das operações de tratamento (inventário de dados) e, se o
  jurídico entender necessário, relatório de impacto (RIPD).
- Contratos com os operadores (hospedagem e banco).
- Decidir se menores de 18 anos podem usar a plataforma. O cadastro pede
  declaração de maioridade ou autorização do responsável; o sistema não
  verifica idade.

## 9. Limitações conhecidas

- Sem confirmação de e-mail: alguém pode se cadastrar com o e-mail de outra
  pessoa, e o "titular" desses dados seria um terceiro.
- Responsável por projeto não consegue se excluir sem a ajuda de um admin.
- A retenção é oportunista (seção 5).
- A exportação é JSON; não há versão em PDF ou planilha.
- Os campos livres (bio, descrições, motivos de rejeição) podem conter dados
  pessoais ou sensíveis que a pessoa decidiu escrever; a política pede que não
  o façam, mas o sistema não filtra.
