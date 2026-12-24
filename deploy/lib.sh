# Shared by the scripts of this folder.
cd "$(dirname "${BASH_SOURCE[0]}")"

setting() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | tr -d '"\r'; }

current_version() { cat .version 2> /dev/null || true; }

compose() { TAG=${TAG:?} docker compose "$@"; }
