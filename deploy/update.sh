#!/usr/bin/env bash
# Only thing the GitHub key can run on the server: publishes a commit of the main branch.
# The commit comes from SSH_ORIGINAL_COMMAND, or as an argument when run by hand.
set -euo pipefail

main() {
    cd "$(dirname "$0")/.."
    local commit=${SSH_ORIGINAL_COMMAND:-${1:-}}

    if [[ ! $commit =~ ^[0-9a-f]{40}$ ]]; then
        echo "Informe o commit completo, com 40 caracteres."
        exit 1
    fi

    git fetch --quiet origin main
    if ! git merge-base --is-ancestor "$commit" origin/main; then
        echo "Esse commit nao esta na main."
        exit 1
    fi

    exec 9> deploy/.lock
    flock -n 9 || { echo "Outra publicacao esta em andamento."; exit 1; }

    git checkout --quiet --detach "$commit"
    bash deploy/deploy.sh "$commit"
}

# Read whole before running: the checkout replaces this file.
main "$@"; exit
