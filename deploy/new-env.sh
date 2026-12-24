#!/usr/bin/env bash
# Creates the production .env with new keys. Never overwrites one that exists.
set -euo pipefail
cd "$(dirname "$0")"

if [ -e .env ]; then
    echo "deploy/.env ja existe; nada foi mudado."
    exit 1
fi

url_safe() { base64 -w0 | tr '+/' '-_' | tr -d '='; }

umask 077
key=$(mktemp)
trap 'rm -f "$key"' EXIT
# In this format the private key are 32 bytes after the first 7, and the public one is the last 65.
openssl ecparam -name prime256v1 -genkey -noout -outform DER -out "$key"

sed -e "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" \
    -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(openssl rand -hex 24)|" \
    -e "s|^VAPID_PUBLIC_KEY=.*|VAPID_PUBLIC_KEY=$(tail -c 65 "$key" | url_safe)|" \
    -e "s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=$(tail -c +8 "$key" | head -c 32 | url_safe)|" \
    .env.example > .env

echo "deploy/.env criado. Preencha o dominio, o responsavel, o Resend, o Google e a copia de seguranca."
