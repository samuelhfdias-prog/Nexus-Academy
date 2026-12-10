# Deploy gratuito no Oracle Cloud (Always Free)

Roda o Nexus Academic numa VM **gratuita** da Oracle, com HTTPS automático e backup diário. É a única
opção gratuita encontrada com CPU suficiente para 3–4 mil usuários cadastrados **e** disco persistente.

Testado localmente: Docker Compose com app + Caddy (HTTPS) + backup; dados persistentes; o limite de
tentativas de login funciona atrás do proxy, sem aceitar IP forjado. O CI constrói e roda a imagem num
runner **Arm** do GitHub (mesmo tipo de processador da VM).

## Antes de começar: o que esperar

|                          |                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Custo**                | US$ 0 dentro dos limites Always Free.                                                                                                                                                                                          |
| **Recursos**             | VM Arm Ampere A1 com até **2 OCPU e 12 GB de RAM** no Always Free.¹ No teste de carga, 1 vCPU respondeu cerca de 290 req/s na API com o login em 0,3 s; a estimativa de uso para 3–4 mil cadastrados é de 15–80 req/s no pico. |
| **Cartão de crédito**    | Exigido no cadastro, para verificação de identidade.                                                                                                                                                                           |
| **Sua responsabilidade** | Você administra a VM: atualizações, backups fora do servidor e monitoramento.                                                                                                                                                  |

**⚠ Risco principal: recuperação de instâncias ociosas.** A Oracle pode recuperar VMs Always Free
consideradas **ociosas**, quando, por 7 dias, o percentil 95 de CPU, rede e memória fica abaixo de 20%.¹
Um sistema acadêmico com pouco uso, por exemplo nas férias, pode cair nessa regra.

- **Proteção recomendada:** fazer upgrade da conta para **Pay As You Go**. Segundo a Oracle, os recursos
  Always Free continuam sem cobrança após o upgrade, e você só paga o que exceder os limites.¹ Usuários
  relatam que contas PAYG não sofrem essa recuperação, mas não encontrei confirmação oficial explícita
  disso. Usuários também relatam uma **pré-autorização no cartão** durante o upgrade.²
- Se fizer o upgrade, **crie um alerta de orçamento** (ex.: US$ 1) em _Billing → Budgets_, para ser
  avisado de qualquer cobrança.
- Não use "geradores de carga falsa" para fugir da regra: isso viola o espírito dos termos e consome
  recursos à toa.

¹ [Always Free Resources (Oracle)](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) ·
[Free Tier (Oracle)](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm) ·
[FAQ do Free Tier](https://www.oracle.com/cloud/free/faq/)
² [Relatos da comunidade Oracle sobre o upgrade](https://community.oracle.com/customerconnect/discussion/674112/upgrade-from-alwaysfree-to-payasyougo-to-avoid-deletion-with-an-initial-charge-of-93)

Os limites mudam: confira as páginas acima no dia em que criar a conta.

## Passo a passo

### 1. Conta e região

1. Crie a conta em [oracle.com/cloud/free](https://www.oracle.com/cloud/free/).
2. **Escolha a região de origem (home region) com cuidado: ela não pode ser trocada depois**, e as VMs
   Always Free são criadas nela. Para usuários no Brasil, **Brazil East (São Paulo)** dá a menor latência.

### 2. Criar a VM

_Compute → Instances → Create instance_:

- **Image:** Canonical **Ubuntu 24.04** (a variante "aarch64", que aparece ao escolher o shape Ampere).
- **Shape:** _Ampere_ → **VM.Standard.A1.Flex**, com **2 OCPU / 12 GB** (ou menos).
- **Networking:** mantenha a VCN padrão e **atribua um IP público**.
- **SSH keys:** envie a sua chave pública (ou baixe a que a Oracle gerar).
- **Boot volume:** o padrão (~50 GB) é suficiente.

Se aparecer **"Out of capacity"**, é falta momentânea de máquinas Arm na região: tente outro
_availability domain_, menos OCPU (ex.: 1 OCPU / 6 GB) ou repita mais tarde.

### 3. Liberar as portas 80 e 443 na Oracle

_Networking → Virtual Cloud Networks → (sua VCN) → Security Lists → Default → Add Ingress Rules_:

| Source CIDR | Protocol | Destination port       |
| ----------- | -------- | ---------------------- |
| 0.0.0.0/0   | TCP      | 80                     |
| 0.0.0.0/0   | TCP      | 443                    |
| 0.0.0.0/0   | UDP      | 443 (HTTP/3, opcional) |

O firewall **dentro** da VM também bloqueia essas portas por padrão nas imagens Ubuntu da Oracle; o
`setup.sh` libera.

### 4. Instalar e subir

Conecte por SSH (`ssh ubuntu@<IP-PÚBLICO>`) e rode:

```bash
git clone https://github.com/samuelhfdias-prog/Nexus-Academy.git
cd Nexus-Academy/deploy/oracle
ACME_EMAIL=voce@exemplo.com \
SEED_ADMIN_EMAIL=admin@fatec.sp.gov.br \
SEED_ADMIN_PASSWORD='uma frase longa e unica' \
./setup.sh
```

O script instala o Docker, libera o firewall, cria o `.env` (com `JWT_SECRET` aleatório), constrói a
imagem e sobe tudo. O primeiro build leva alguns minutos.

- **Sem domínio próprio**, ele usa `<seu-ip>.sslip.io` (ex.: `129-151-10-20.sslip.io`), que aponta para o
  IP da VM e recebe certificado HTTPS normalmente.
- **Com domínio**, crie um registro DNS `A` apontando para o IP e passe `DOMAIN=nexus.seudominio.com` na
  primeira execução.

Regras da senha do admin: 12 ou mais caracteres, não pode ser comum, não pode conter a parte do e-mail
antes do `@`, e não pode ter apóstrofo (`'`).

### 5. Primeiro acesso

Abra `https://<seu-domínio>`, entre com o admin e **apague a linha `SEED_ADMIN_PASSWORD` do `.env`**:

```bash
sed -i '/^SEED_ADMIN_PASSWORD=/d' .env && docker compose up -d
```

## Operação

| Tarefa                                | Comando (em `deploy/oracle`)                         |
| ------------------------------------- | ---------------------------------------------------- |
| Ver estado                            | `docker compose ps`                                  |
| Logs                                  | `docker compose logs -f app` (ou `caddy`, `backup`)  |
| **Atualizar** para a versão mais nova | `git pull && docker compose up -d --build`           |
| Reiniciar                             | `docker compose restart app`                         |
| Backup agora                          | `docker compose run --rm backup node dist/backup.js` |
| Retenção LGPD agora                   | `docker compose exec app node dist/retention.js`     |

As migrações do banco rodam sozinhas a cada atualização. Se uma falhar, nada é alterado e o app não sobe:
veja `docker compose logs app`.

### Backups

- **Automático:** 1 por dia em `deploy/oracle/data/backups/`, mantendo os últimos 14 (`BACKUP_KEEP` no `.env`).
- **Ficam no mesmo disco da VM:** protegem contra exclusão acidental, **não** contra perder a VM. Copie
  periodicamente para fora, a partir do seu computador:
  ```bash
  scp ubuntu@<IP>:~/Nexus-Academy/deploy/oracle/data/backups/*.db ./backups-nexus/
  ```
- **Restaurar:**
  ```bash
  docker compose stop app
  cp data/backups/nexus-AAAA-MM-DD....db data/nexus.db
  rm -f data/nexus.db-wal data/nexus.db-shm
  docker compose start app
  ```

### Monitoramento (opcional, gratuito)

Um monitor externo como o [UptimeRobot](https://uptimerobot.com) consultando
`https://<seu-domínio>/healthz` a cada 5 minutos avisa por e-mail se o site cair.

## Limitações

- **Uma única VM/instância:** o SQLite e o rate limit ficam no processo. Para mais de uma instância seria
  preciso um banco cliente-servidor.
- **A VM é sua:** aplique atualizações de segurança do Ubuntu de vez em quando
  (`sudo apt update && sudo apt upgrade -y`) ou ative o `unattended-upgrades`.
