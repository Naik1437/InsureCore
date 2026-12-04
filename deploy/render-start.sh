#!/bin/bash
set -Eeuo pipefail
# Run the same application components behind a single free Render HTTP service.
# Stateful data and evidence are stored outside this ephemeral container.
: "${DATABASE_URL:?required}" "${MIGRATION_DATABASE_URL:?required}" "${WORKER_DATABASE_URL:?required}"
: "${JWT_SECRET:?required}" "${REFRESH_SECRET:?required}" "${PAYMENT_WEBHOOK_SECRET:?required}"
: "${S3_ENDPOINT:?required}" "${S3_ACCESS_KEY:?required}" "${S3_SECRET_KEY:?required}"
: "${RENDER_EXTERNAL_URL:?required}"
if [[ "${DEMO_MODE:-false}" == true ]]; then : "${DEMO_PASSWORD:?required}"; fi
export PUBLIC_ORIGIN="$RENDER_EXTERNAL_URL" SECURE_COOKIES=true TRUST_PROXY=true
export PREMIUM_URL=http://127.0.0.1:8100 ANALYTICS_URL=http://127.0.0.1:8101 REDIS_HOST=127.0.0.1
export XDG_DATA_HOME=/tmp/caddy-data XDG_CONFIG_HOME=/tmp/caddy-config
# Migrate before starting the API; retry database startup while Neon wakes.
cd /srv/api
for attempt in {1..8}; do
  if DATABASE_URL="$MIGRATION_DATABASE_URL" node migrate.mjs; then break; fi
  if [[ "$attempt" == 8 ]]; then exit 1; fi
  sleep 3
done
unset MIGRATION_DATABASE_URL DEMO_PASSWORD
pids=()
cleanup() {
  trap - EXIT TERM INT
  if (("${#pids[@]}")); then kill "${pids[@]}" 2>/dev/null || true; wait "${pids[@]}" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 143' TERM INT
redis-server --bind 127.0.0.1 --port 6379 --save "" --appendonly no --maxmemory 24mb --maxmemory-policy noeviction --loglevel warning &
pids+=("$!")
cd /srv/python
/opt/venv/bin/uvicorn premium:app --host 127.0.0.1 --port 8100 --no-access-log &
pids+=("$!")
/opt/venv/bin/uvicorn analytics:app --host 127.0.0.1 --port 8101 --no-access-log &
pids+=("$!")
cd /srv/web
PORT=3000 HOSTNAME=127.0.0.1 NODE_OPTIONS=--max-old-space-size=96 node server.js &
pids+=("$!")
cd /srv/api
PORT=4172 NODE_OPTIONS=--max-old-space-size=96 node server.mjs &
pids+=("$!")
DATABASE_URL="$WORKER_DATABASE_URL" NODE_OPTIONS=--max-old-space-size=64 node worker.mjs &
pids+=("$!")
unset WORKER_DATABASE_URL
caddy run --config /srv/deploy/Caddyfile.render --adapter caddyfile &
pids+=("$!")
# A component termination fails the service; Render restarts it.
wait -n "${pids[@]}"
exit 1
