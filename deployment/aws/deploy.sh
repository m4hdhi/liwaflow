#!/usr/bin/env bash
# Ships both API servers to the host and (re)starts the stack.
# Copies server/ from this repository and server/ from a Liwa Roots checkout
# (../liwaroots next to this repository, or LIWAROOTS_DIR=...), plus
# docker-compose.yml, Caddyfile, scripts/ and .env, then builds on the host.
#
# Usage: ./deploy.sh            (host from .deploy-state, or HOST=1.2.3.4 ./deploy.sh)
#        ./deploy.sh roots      (only rebuild liwaroots-api)
#        ./deploy.sh flow       (only rebuild liwaflow-api)
set -euo pipefail

cd "$(dirname "$0")"
REPO_ROOT="$(cd ../.. && pwd)"
LIWAROOTS_DIR="${LIWAROOTS_DIR:-$REPO_ROOT/../liwaroots}"
server_dir() {
  case "$1" in
    liwaflow) echo "$REPO_ROOT/server" ;;
    liwaroots) echo "$LIWAROOTS_DIR/server" ;;
  esac
}
[ -f .deploy-state ] && . ./.deploy-state
HOST="${HOST:?No host. Run aws/bootstrap.sh or set HOST=}"
SSH_USER="${SSH_USER:-ubuntu}"
TARGET="$SSH_USER@$HOST"
REMOTE=/opt/liwa
SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15)

[ -f .env ] || { echo "Missing .env (cp .env.example .env and fill it in)" >&2; exit 1; }
case "${1:-all}" in
  roots) REPOS="liwaroots"; SERVICES="liwaroots-api caddy" ;;
  flow) REPOS="liwaflow"; SERVICES="liwaflow-api caddy" ;;
  all) REPOS="liwaroots liwaflow"; SERVICES="" ;;
  *) echo "Unknown target: $1 (use roots, flow or nothing)" >&2; exit 1 ;;
esac
for repo in $REPOS; do
  [ -f "$(server_dir "$repo")/Dockerfile" ] || { echo "Missing $(server_dir "$repo")/Dockerfile (for Liwa Roots, clone m4hdhi/liwaroots next to this repository or set LIWAROOTS_DIR)" >&2; exit 1; }
done

echo "→ Waiting for Docker on $HOST"
for _ in $(seq 1 30); do
  ssh "${SSH_OPTS[@]}" "$TARGET" 'test -f /var/lib/cloud/instance/liwa-ready && docker info >/dev/null 2>&1' && break
  sleep 10
done

EXCLUDES=(--exclude node_modules --exclude dist --exclude data --exclude coverage --exclude '.env' --exclude '.env.*' --exclude '*.db*')
echo "→ Uploading sources"
ssh "${SSH_OPTS[@]}" "$TARGET" "mkdir -p $REMOTE/src/liwaroots-server $REMOTE/src/liwaflow-server"
for repo in $REPOS; do
  rsync -az --delete -e "ssh ${SSH_OPTS[*]}" "${EXCLUDES[@]}" "$(server_dir "$repo")/" "$TARGET:$REMOTE/src/$repo-server/"
done
rsync -az -e "ssh ${SSH_OPTS[*]}" docker-compose.yml Caddyfile "$TARGET:$REMOTE/"
ssh "${SSH_OPTS[@]}" "$TARGET" "umask 077 && cat > $REMOTE/.env" < .env
rsync -az -e "ssh ${SSH_OPTS[*]}" scripts/ "$TARGET:$REMOTE/scripts/"
ssh "${SSH_OPTS[@]}" "$TARGET" "chmod 600 $REMOTE/.env && chmod 755 $REMOTE/scripts/*.sh"

echo "→ Building and starting ${SERVICES:-all services}"
# shellcheck disable=SC2086
ssh "${SSH_OPTS[@]}" "$TARGET" "cd $REMOTE && docker compose up -d --build --remove-orphans $SERVICES && docker image prune -f >/dev/null && docker compose ps"

echo "→ Smoke test"
set -a; . ./.env; set +a
case "${1:-all}" in
  roots) ./scripts/smoke-test.sh roots "https://$ROOTS_API_HOST" ;;
  flow) ./scripts/smoke-test.sh flow "https://$FLOW_API_HOST" ;;
  *) ./scripts/smoke-test.sh roots "https://$ROOTS_API_HOST" && ./scripts/smoke-test.sh flow "https://$FLOW_API_HOST" ;;
esac
