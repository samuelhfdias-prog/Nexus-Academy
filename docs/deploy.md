# Deploy em produção

O Nexus roda como **um servidor Node contínuo** com o banco **SQLite num arquivo**. Por isso, precisa de
um provedor com **disco persistente**. Plataformas serverless (Vercel, Netlify) apagam o arquivo a cada
deploy ou reinício; ali todos os dados seriam perdidos.

A imagem Docker (`Dockerfile`) foi testada localmente:

- aplica as migrações e cria o admin na subida;
- roda como usuário sem privilégios;
- os dados sobrevivem a recriar o contêiner;
- desliga de forma limpa no SIGTERM;
- não contém ferramentas de desenvolvimento.

## Opção gratuita: Oracle Cloud Always Free

VM Arm gratuita, com CPU suficiente para 3–4 mil usuários cadastrados, HTTPS automático e backup diário.
Exige cartão para verificação e há o risco de a Oracle recuperar instâncias ociosas. Guia completo:
**[deploy/oracle/README.md](../deploy/oracle/README.md)**.

**Por que não Render Free ou Koyeb Free?** Eles têm cerca de 0,1 vCPU e não têm disco. No teste de carga
com 0,1 vCPU, o login levou 4,2 s, 20 logins simultâneos levaram 59 s e a API caiu para cerca de 13 req/s,
com erros. Servem só para demonstração.

## Custos (consultados em 30/11/2026; confira antes de assinar)

| Provedor                                          | Plano mínimo com disco                            | Disco                     |
| ------------------------------------------------- | ------------------------------------------------- | ------------------------- |
| [Render](https://render.com/pricing)              | Starter, US$ 7/mês (o **Free não permite disco**) | US$ 0,25/GB/mês           |
| [Railway](https://docs.railway.com/pricing/plans) | Hobby, US$ 5/mês (inclui US$ 5 de uso)            | US$ 0,15/GB/mês, até 5 GB |

1 GB de disco comporta com folga muitos anos de uso numa instituição.

## Opção A: Render (recomendado; configuração pronta em `render.yaml`)

1. No Render: **New + → Blueprint** → conecte o GitHub e escolha este repositório.
2. O Render lê o `render.yaml` e pede os valores marcados como `sync: false`:
   - `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`: o primeiro administrador. A senha precisa de **12 ou mais
     caracteres**, não pode ser comum nem conter o e-mail (ex.: uma frase de 4 palavras);
   - `SMTP_URL` e `MAIL_FROM`: opcionais (e-mail de redefinição de senha). Pode deixar vazio: o admin
     gera o link de redefinição pelo painel.
3. Confirme. O `JWT_SECRET` é gerado automaticamente; o disco de 1 GB é montado em `/data`.
4. Quando o deploy terminar, abra a URL `https://….onrender.com` e entre com o e-mail e a senha do admin.
5. **Depois do primeiro acesso, apague `SEED_ADMIN_PASSWORD`** em _Environment_ (o admin já existe; a
   variável não é mais usada e não deve ficar guardada).

O `APP_URL` vem sozinho do Render (`RENDER_EXTERNAL_URL`). Se usar um domínio próprio, defina
`APP_URL=https://seu-dominio`.

## Opção B: Railway

1. **New Project → Deploy from GitHub repo** → escolha o repositório (o Railway detecta o `Dockerfile`).
2. No serviço: **Settings → Volumes → Add volume** com _mount path_ `/data`.
3. **Variables:**
   - `JWT_SECRET`: gere com
     `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`;
   - `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD` (mesmas regras acima);
   - `SMTP_URL` e `MAIL_FROM` (opcionais).
4. **Settings → Networking → Generate Domain**. O `APP_URL` vem de `RAILWAY_PUBLIC_DOMAIN`.
5. Depois do primeiro acesso, apague `SEED_ADMIN_PASSWORD`.

> **Se o deploy falhar logo na subida**, veja os logs do serviço. Se aparecer
> `✖ Seed falhou: Senha recusada: …`, a `SEED_ADMIN_PASSWORD` não atende à política (por exemplo, contém a parte
> do e-mail antes do `@`, ou é comum demais). Troque a senha nas variáveis e refaça o deploy. A subida é
> interrompida de propósito, para não publicar o sistema sem administrador.

## O que acontece em cada deploy

`docker-entrypoint.sh`: migrações pendentes → seed (idempotente) → servidor. Uma migração que falha é
revertida e o contêiner não sobe; o deploy anterior continua no ar. Logs em JSON no painel do provedor;
verificação de saúde em `GET /healthz`.

## Limitações importantes

- **Uma única instância.** O SQLite e o rate limit ficam no processo. Não aumente o número de instâncias
  nem ligue autoscaling. Com disco, o Render faz deploys com alguns segundos de indisponibilidade.
  Para escalar, migre para Postgres ou Turso remoto.
- **Backup.** O provedor guarda o disco, mas isso não protege contra apagar dados por engano. O Render faz
  snapshots diários dos discos (ver _Disks_ no painel); no Railway, configure backups do volume. Para uma
  cópia própria:
  `sqlite3 /data/nexus.db ".backup /data/backup-$(date +%F).db"` pelo shell do serviço.
- **`TRUST_PROXY=1`** já vem na imagem (os dois provedores usam proxy). Se rodar o contêiner exposto
  diretamente, sem proxy, defina `TRUST_PROXY=0`; caso contrário, o IP do cliente poderia ser forjado
  pelo cabeçalho `X-Forwarded-For`.

## Rodar a imagem localmente

```bash
docker build -t nexus-academic .
docker run -p 3000:3000 -v nexus-data:/data \
  -e JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")" \
  -e TRUST_PROXY=0 -e APP_URL=http://localhost:3000 \
  -e SEED_ADMIN_EMAIL=admin@exemplo.com -e SEED_ADMIN_PASSWORD='uma frase longa e unica' \
  nexus-academic
```

## Vercel (somente demonstração)

A Vercel roda o backend como função serverless, sem disco persistente. Neste
modo o SQLite fica em `/tmp`, e **todos os dados são recriados a cada cold
start ou redeploy**. Cada instância também tem o próprio banco. Serve para
mostrar o sistema, não para uso real (para isso: Render/Railway com disco ou
`deploy/oracle`).

1. Na Vercel: **Add New → Project** → importe este repositório → **Deploy**.
   O `vercel.json` já define install/build; o preset deve ficar em **Other**.
2. Nenhuma variável é obrigatória. Padrões (`server/vercel-env.ts`):
   `NODE_ENV=production`, `DATABASE_URL=file:/tmp/nexus-demo.db`,
   `TRUST_PROXY=1`, `JWT_SECRET` aleatório por instância e a senha demo pública
   `demonstracao nexus academic`, exibida no aviso do site.
3. Contas criadas a cada inicialização: `admin@demo.nexus`,
   `professora@demo.nexus`, `aluno@demo.nexus`, além de 4 projetos exemplo.
4. Opcional: defina `DEMO_PASSWORD` para uma senha não pública (o aviso deixa
   de mostrar as credenciais) e `JWT_SECRET` (≥ 32 bytes).
5. Se a Vercel exigir login para abrir o link, desative em
   _Settings → Deployment Protection_.

Build local da saída: `pnpm build:vercel` (gera `.vercel/output`).

### Proteções da demo pública

Sem `DEMO_PASSWORD`, a senha (inclusive a do admin) aparece no site e o modo
`DEMO_PUBLIC` é ativado automaticamente:

- e-mail e data de nascimento de quem se cadastrou são mascarados em todas as
  respostas da API (`m•••@g•••`), exceto para a própria pessoa;
- o admin demo não altera o papel nem gera link de redefinição de senha para
  contas que não sejam `@demo.nexus`.

### Vercel em produção (escala com várias instâncias)

Defina `NEXUS_MODE=production` e um banco remoto libSQL (Turso, pelo
Marketplace da Vercel):

| Variável              | Valor                                                     |
| --------------------- | --------------------------------------------------------- |
| `NEXUS_MODE`          | `production`                                              |
| `DATABASE_URL`        | `libsql://<banco>-<org>.turso.io`                         |
| `DATABASE_AUTH_TOKEN` | token do banco                                            |
| `JWT_SECRET`          | ≥ 32 bytes, fixo (sessões valem entre instâncias)         |
| `SEED_ADMIN_*`        | opcional, via `pnpm db:seed` apontando para o mesmo banco |

Nesse modo não há contas demo nem aviso; as migrações rodam no cold start e o
rate limit passa a ser guardado no banco (tabela `rate_limits`, upsert
atômico), valendo para todas as instâncias. O bloqueio por conta já ficava no
banco.

> Validar ao ativar o Turso: o schema usa `ON DELETE CASCADE`, que depende de
> `PRAGMA foreign_keys = ON` na conexão. O app executa o PRAGMA ao conectar,
> mas confirme com um teste de exclusão de projeto no banco remoto.
