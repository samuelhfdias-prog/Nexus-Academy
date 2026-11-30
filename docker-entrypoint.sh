#!/bin/sh
# Início do contêiner: migrações → seed (idempotente) → servidor.
# Os discos dos provedores costumam montar /data como root: ajusta o dono e
# roda a aplicação como o usuário sem privilégios "node".
set -eu

if [ "$(id -u)" = "0" ]; then
  mkdir -p /data
  chown -R node:node /data
  exec setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi

node dist/migrate.js
# Cria o 1º admin se SEED_ADMIN_EMAIL estiver definido; nas próximas vezes só confirma.
node dist/seed.js
exec node dist/index.js
