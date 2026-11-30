#!/usr/bin/env bash
# Prepara uma VM Ubuntu (22.04/24.04, x86 ou Arm) para rodar o Nexus Academic.
# Idempotente: pode rodar de novo sem estragar nada.
#
# Uso (na VM, dentro de deploy/oracle):
#   ACME_EMAIL=voce@exemplo.com SEED_ADMIN_EMAIL=admin@fatec.sp.gov.br \
#   SEED_ADMIN_PASSWORD='uma frase longa e unica' ./setup.sh
# Opcional: DOMAIN=nexus.seudominio.com (sem ele, usa <ip>.sslip.io)
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\n\033[1;32m▶ %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] && SUDO="" || SUDO="sudo"
. /etc/os-release
[ "${ID:-}" = "ubuntu" ] || die "Este script suporta Ubuntu (a imagem recomendada na Oracle). Detectado: ${PRETTY_NAME:-?}"

# ── 1. Docker (repositório oficial) ──────────────────────────────────────────
if ! command -v docker >/dev/null 2>&1; then
  say "Instalando Docker"
  $SUDO apt-get update -y
  $SUDO apt-get install -y ca-certificates curl
  $SUDO install -m 0755 -d /etc/apt/keyrings
  $SUDO curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  $SUDO chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    | $SUDO tee /etc/apt/sources.list.d/docker.list >/dev/null
  $SUDO apt-get update -y
  $SUDO apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  $SUDO systemctl enable --now docker
  [ -n "$SUDO" ] && $SUDO usermod -aG docker "$USER" || true
else
  say "Docker já instalado: $(docker --version)"
fi

# ── 2. Firewall da VM ────────────────────────────────────────────────────────
# As imagens Ubuntu da Oracle vêm com regras iptables que REJEITAM tudo além do SSH.
# Liberar a Security List no console da Oracle NÃO basta: é preciso liberar aqui também.
say "Liberando portas 80 e 443 no firewall da VM"
for port in 80 443; do
  for proto in tcp udp; do
    [ "$port" = 80 ] && [ "$proto" = udp ] && continue
    if ! $SUDO iptables -C INPUT -p "$proto" --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null; then
      # Insere antes da regra REJECT (se existir), senão no topo.
      pos=$($SUDO iptables -L INPUT --line-numbers -n | awk '/REJECT/ {print $1; exit}')
      $SUDO iptables -I INPUT "${pos:-1}" -p "$proto" --dport "$port" -m state --state NEW -j ACCEPT
    fi
  done
done
if command -v netfilter-persistent >/dev/null 2>&1; then
  $SUDO netfilter-persistent save >/dev/null
else
  $SUDO apt-get install -y iptables-persistent >/dev/null && $SUDO netfilter-persistent save >/dev/null
fi

# ── 3. Configuração (.env) ───────────────────────────────────────────────────
if [ ! -f .env ]; then
  say "Criando .env"
  [ -n "${ACME_EMAIL:-}" ] || die "Defina ACME_EMAIL (e-mail para o certificado HTTPS)."
  if [ -z "${DOMAIN:-}" ]; then
    ip=$(curl -fsS https://api.ipify.org || true)
    [ -n "$ip" ] || die "Não consegui descobrir o IP público. Defina DOMAIN manualmente."
    DOMAIN="${ip//./-}.sslip.io"
    echo "  Sem DOMAIN: usando $DOMAIN (aponta para $ip)"
  fi
  secret=$(openssl rand -base64 48 | tr -d '\n=' | tr '+/' '-_')
  cp .env.example .env
  sed -i \
    -e "s|^DOMAIN=.*|DOMAIN=${DOMAIN}|" \
    -e "s|^ACME_EMAIL=.*|ACME_EMAIL=${ACME_EMAIL}|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=${secret}|" \
    -e "s|^SEED_ADMIN_EMAIL=.*|SEED_ADMIN_EMAIL=${SEED_ADMIN_EMAIL:-}|" \
    .env
  # Senha gravada via Python (não via sed): caracteres especiais como & | \ não quebram nada.
  if [ -n "${SEED_ADMIN_PASSWORD:-}" ]; then
    python3 - "$SEED_ADMIN_PASSWORD" <<'PY'
import sys, re
pw = sys.argv[1]
if "'" in pw or "\n" in pw:
    sys.exit("✖ A senha do admin não pode conter apóstrofo (') nem quebra de linha. Escolha outra.")
p = ".env"; s = open(p).read()
s = re.sub(r"(?m)^SEED_ADMIN_PASSWORD=.*$", lambda m: "SEED_ADMIN_PASSWORD='" + pw + "'", s)
open(p, "w").write(s)
PY
  fi
  chmod 600 .env
else
  say ".env já existe; mantendo"
fi

mkdir -p data

# ── 4. Subir ─────────────────────────────────────────────────────────────────
say "Construindo e subindo (o primeiro build leva alguns minutos)"
$SUDO docker compose up -d --build

say "Aguardando o app ficar saudável"
for _ in $(seq 1 60); do
  status=$($SUDO docker inspect -f '{{.State.Health.Status}}' "$($SUDO docker compose ps -q app)" 2>/dev/null || echo "?")
  [ "$status" = "healthy" ] && break
  sleep 3
done
$SUDO docker compose ps
domain=$(grep '^DOMAIN=' .env | cut -d= -f2)
say "Pronto: https://${domain}"
echo "  • Se o HTTPS demorar, confira as portas 80/443 na Security List da Oracle e: docker compose logs caddy"
echo "  • Depois do primeiro login como admin, APAGUE a linha SEED_ADMIN_PASSWORD do .env"
