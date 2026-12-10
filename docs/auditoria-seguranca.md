# Auditoria de segurança — dezembro de 2026

Objetivo: verificar se dados reais (alunos, professores, horas, finanças)
podem vazar ou ser roubados, e corrigir o que for possível no código.

**Método.** Revisão de todas as procedures tRPC (autorização e o que cada uma
devolve), da sessão, dos cabeçalhos, dos logs, das exportações (CSV/PDF), dos
backups e das dependências; varredura de segredos no histórico recente do Git;
e ataques reais ao site publicado (`nexus-academy-pied.vercel.app`) com as
contas da demonstração.

## 1. Achados corrigidos nesta rodada

| #   | Gravidade           | Achado                                                                                                                                                                                                                                                         | Correção                                                                                                                                                                       | Teste                                |
| --- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| 1   | **Alta**            | Quando uma consulta ao banco falhava, o erro do Drizzle trazia os **valores** da consulta (`params: e-mail, hash da senha, …`) e era gravado inteiro no log. O `redact` do pino só atua em chaves, não dentro de textos. Quem lê os logs via e-mails e hashes. | Serializador de erros que remove o trecho `params:` exato de cada erro da cadeia (`cause`), também no pino-http. O SQL sem valores continua no log para investigação.          | `server/log-privacy.test.ts`         |
| 2   | Média               | Qualquer conta (o cadastro é aberto e não confirma e-mail) lia o perfil de qualquer usuário por ID (`profile.get`): bastava percorrer 1, 2, 3… para copiar nome, curso, semestre, bio, competências e projetos de todos os alunos. A interface nunca usa isso. | Perfil de terceiro só para professores e admins, para perfis de docentes e para quem trabalha num projeto em comum. Para os demais, a resposta é igual à de um ID inexistente. | `server/auditoria-seguranca.test.ts` |
| 3   | Média               | As respostas da API (com dados pessoais) saíam com `Cache-Control: public, max-age=0` (padrão da Vercel): proxies e o cache do navegador podiam guardá-las, um risco em computadores compartilhados de laboratório.                                            | `Cache-Control: no-store, private` em todo `/api`.                                                                                                                             | `server/auditoria-seguranca.test.ts` |
| 4   | Média (operacional) | Na demonstração pública a senha do administrador está no site. O aviso falava só em dados "temporários" e podia ser fechado; nada dizia que **qualquer visitante vê** o que for cadastrado.                                                                    | Aviso fixo na tela de cadastro e texto explícito no aviso de rodapé ("qualquer visitante pode entrar como administrador e ver o que for cadastrado").                          | E2E (build sem modo demo não exibe)  |
| 5   | Baixa               | Link de comprovação gravado literalmente, com aspas e marcação (`https://x/"><img onerror=…>` foi aceito no site). O React escapa o valor, então não era explorável hoje.                                                                                      | O link é gravado na forma canônica (`%22`, `%3C`…), revalidando o limite de 500 caracteres.                                                                                    | `server/auditoria-seguranca.test.ts` |
| 6   | Baixa               | Backups do SQLite gravados com a permissão padrão: outros usuários da VM podiam lê-los.                                                                                                                                                                        | Pasta `0700` e arquivos `0600`.                                                                                                                                                | —                                    |

O registro de teste criado no site durante o ataque foi apagado.

## 2. Verificado e sem falhas

| Área                         | Evidência                                                                                                                                                                                                                                                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Autorização (IDOR)           | Matriz com 270 casos em `server/authz-matrix.test.ts`. No site: anônimo recebe 401 em tudo que é privado; aluno recebe 403 em financeiro, indicadores, horas da equipe e admin; professora recebe 403 no financeiro de projeto de outro professor; aluno recebe 404 ao alterar ou excluir hora de outro aluno e 403 ao tentar aprová-la. |
| Mass assignment              | `profile.update` com `role: "admin"` é ignorado (zod descarta campos desconhecidos); o papel continua `aluno`.                                                                                                                                                                                                                           |
| Senhas                       | bcrypt custo 12; política NIST 800-63B (mín. 12 caracteres, lista de 10 mil senhas vazadas); bloqueio progressivo por conta; mensagem única e tempo constante no login.                                                                                                                                                                  |
| Sessão                       | JWT HS256 em cookie `httpOnly`, `Secure` e `SameSite=Lax`; revogação de todas as sessões por `sessionVersion` (logout, troca de senha ou papel). Em produção, `JWT_SECRET` é obrigatório e precisa ter ≥ 32 bytes.                                                                                                                       |
| Redefinição de senha         | Token de 256 bits; o banco guarda só o SHA-256; uso único e com validade.                                                                                                                                                                                                                                                                |
| Dados pessoais nas respostas | Usuários só saem por DTO (`server/_core/userDto.ts`); e-mail e nascimento apenas para o próprio usuário e para admin; hash de senha nunca. Na demo pública, e-mails de terceiros saem mascarados.                                                                                                                                        |
| Injeção de SQL               | Todas as consultas são parametrizadas (Drizzle); nenhum `sql.raw` com dado de usuário.                                                                                                                                                                                                                                                   |
| XSS                          | Nenhum `dangerouslySetInnerHTML`; CSP `script-src 'self'`; links de comprovação só `http(s)`, sem credenciais embutidas, abertos com `rel="noopener noreferrer"`.                                                                                                                                                                        |
| Injeção em CSV               | Células que começam com `= + - @` recebem apóstrofo (`shared/csv.ts`).                                                                                                                                                                                                                                                                   |
| Cabeçalhos (site publicado)  | CSP, HSTS (180 dias), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`.                                                                                                                                                                                                                                                |
| Erros                        | Em produção, erros internos não expõem SQL, caminhos nem pilha.                                                                                                                                                                                                                                                                          |
| Abuso                        | Rate limit por IP: login 10/min, cadastro 5/10 min, pedido de redefinição de senha 5/15 min e verificação pública 30/min. Com banco remoto, o contador fica no banco (vale entre instâncias).                                                                                                                                            |
| Dependências                 | `pnpm audit`: nenhuma vulnerabilidade conhecida.                                                                                                                                                                                                                                                                                         |
| Segredos no Git              | Nenhum no histórico recente; só valores de teste e de CI.                                                                                                                                                                                                                                                                                |

## 3. Riscos que continuam (exigem decisão ou serviço externo)

1. **A demonstração não é lugar de dado real, por construção.** A senha de
   admin é pública, o banco é recriado sem aviso e o `JWT_SECRET` é gerado por
   instância. Dados reais só devem entrar num deploy com
   `NEXUS_MODE=production` (checklist abaixo).
2. **Cadastro sem confirmação de e-mail.** Qualquer pessoa cria conta de
   aluno e consegue inferir se um e-mail já está cadastrado (o cadastro falha).
   Resolver exige SMTP (`SMTP_URL`) para confirmar o e-mail e, de preferência,
   restringir o cadastro ao domínio institucional.
3. **Sem segundo fator (MFA) para administradores.** Uma senha de admin
   vazada expõe todos os dados.
4. **Sem trilha de auditoria.** Não há registro de quem mudou papel, gerou
   link de redefinição ou aprovou horas. Isso dificulta investigar um
   incidente.
5. **LGPD.** Faltam: política de privacidade e termo no cadastro; exclusão
   de conta e exportação de dados pelo próprio titular (art. 18); prazo de
   retenção. São requisitos legais, não só boas práticas.
6. **Links de comprovação apontam para serviços externos.** O relatório
   verificável publica esses links para quem tem o código; a permissão do
   documento (Drive, GitHub…) é responsabilidade de quem compartilha.
7. **Backups no mesmo disco e sem criptografia** (deploy em VM). Protegem
   contra exclusão acidental, não contra roubo do servidor.
8. **Bloqueio por conta pode ser usado contra a vítima.** Errar a senha de
   alguém repetidamente bloqueia aquela conta por até 15 minutos. É o
   compromisso usual contra força bruta.

## 4. Checklist antes de usar dados reais

- [ ] Deploy com `NEXUS_MODE=production`, banco Turso (`DATABASE_URL` +
      `DATABASE_AUTH_TOKEN`) e `JWT_SECRET` aleatório de 48 bytes.
- [ ] Nenhuma conta `@demo.nexus` no banco de produção (o modo produção não as
      cria).
- [ ] Senha forte e exclusiva para cada administrador; o mínimo de admins
      necessários.
- [ ] Token do Turso guardado só nas variáveis da Vercel, nunca no Git.
- [ ] `SMTP_URL` configurado, para a redefinição de senha não depender do
      admin.
- [ ] Política de privacidade publicada e caminho para o titular pedir
      exclusão dos dados (pode ser um e-mail institucional até existir a
      função no sistema).
- [ ] Backups do Turso (point-in-time) ativados; na VM, cópias baixadas para
      fora do servidor e criptografadas.
