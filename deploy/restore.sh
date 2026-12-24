#!/usr/bin/env bash
# Replaces the data of the site with a backup copy. Without a name, lists the copies.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

main() {
    local answer
    TAG=$(current_version)

    if [ -z "${1:-}" ]; then
        echo "Copias neste servidor:"
        compose run --rm --no-deps -T backup ls /backups
        echo "Use: deploy/restore.sh NOME"
        return 0
    fi

    read -r -p "Os dados de agora serao trocados pela copia $1. Digite RESTAURAR para continuar: " answer
    [ "$answer" = RESTAURAR ] || { echo "Nada foi mudado."; return 1; }

    # What is there now is kept as one more copy.
    compose run --rm --no-deps -T backup backup
    compose stop web api worker scheduler
    if compose run --rm --no-deps -T backup restore "$1"; then
        compose up --detach --wait
        echo "Pronto. Confira o site."
        return 0
    fi

    compose up --detach --wait
    echo "A restauracao falhou. Confira o site; se faltar algo, restaure a copia feita agora ha pouco."
    return 1
}

main "$@"; exit
