#!/usr/bin/env bash
# Puts a version on the air and goes back to the previous one if the site does not answer.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

required() {
    local name missing=0
    for name in SITE_DOMAIN LEGAL_RESPONSIBLE LEGAL_EMAIL RESEND_API_KEY MAIL_FROM_ADDRESS APP_KEY JWT_SECRET DB_PASSWORD; do
        if [ -z "$(setting "$name")" ]; then
            echo "Falta preencher $name em deploy/.env."
            missing=1
        fi
    done
    return $missing
}

# Asks for the pets because the answer needs the web server, the API and the database.
site_answers() {
    local domain port path try insecure=()
    domain=$(setting SITE_DOMAIN)
    port=$(setting HTTPS_PORT)
    port=${port:-443}
    # Local tests use a certificate made by the web server itself.
    [ "$domain" != localhost ] || insecure=(--insecure)

    for try in $(seq "${CHECK_TRIES:-30}"); do
        for path in api/pets terms; do
            curl --silent --fail --max-time 5 "${insecure[@]}" --resolve "$domain:$port:127.0.0.1" \
                "https://$domain:$port/$path" > /dev/null || { sleep 2; continue 2; }
        done
        return 0
    done
    return 1
}

# Keeps this version and the previous one. Touches only the images of this project.
remove_old_images() {
    local prefix
    prefix=$(setting IMAGE_PREFIX)
    prefix=${prefix:-ghcr.io/devmaycry-code/pet-guardian}
    docker image ls --format '{{.Repository}}:{{.Tag}}' | grep "^$prefix/" \
        | grep -vE ":($1|${2:-$1})$" | xargs -r docker image rm > /dev/null 2>&1 || true
}

start() { compose up --detach --remove-orphans --wait --wait-timeout 120 && site_answers; }

main() {
    local previous
    TAG=${1:?Informe a versao}
    previous=$(current_version)
    required

    echo "Baixando a versao $TAG"
    compose pull --quiet
    compose up --detach --wait postgres redis

    if [ -n "$previous" ]; then
        echo "Copiando o banco e as fotos"
        compose run --rm --no-deps -T backup backup
    fi

    echo "Atualizando o banco"
    compose run --rm --no-deps -T api php artisan migrate --force

    echo "Trocando a versao"
    if start; then
        echo "$TAG" > .version
        remove_old_images "$TAG" "$previous"
        echo "No ar: $TAG"
        return 0
    fi

    echo "A versao $TAG nao respondeu."
    compose logs --tail 40 web api worker || true

    if [ -z "$previous" ]; then
        echo "Nao ha versao anterior. Confira o dominio, as portas 80 e 443 e o deploy/.env."
        return 1
    fi

    echo "Voltando para $previous"
    git checkout --quiet --detach "$previous" || true
    TAG=$previous
    if start; then
        echo "A versao anterior esta no ar. O banco nao foi desfeito; veja restore.sh se precisar."
    else
        echo "A versao anterior tambem nao respondeu."
    fi
    return 1
}

# Read whole before running: going back replaces this file.
main "$@"; exit
