#!/usr/bin/env bash
# Boots the worker against a local D1 and exercises the main endpoints.
set -euo pipefail
cd "$(dirname "$0")/../api"
export CI=1
PORT=8799
H="authorization: Bearer smoke"
STATE=$(mktemp -d)
mkdir -p public

npx wrangler d1 execute markbase-db --local --persist-to "$STATE" -y --file=schema.sql >/dev/null
for m in migrations/*.sql; do npx wrangler d1 execute markbase-db --local --persist-to "$STATE" -y --file="$m" >/dev/null; done

npx wrangler dev --persist-to "$STATE" --port $PORT --var SYNC_TOKEN:smoke >/dev/null 2>&1 &
trap 'pkill -f "persist-to $STATE"; rm -rf "$STATE"' EXIT
for _ in $(seq 1 60); do curl -sf localhost:$PORT/health >/dev/null && break; sleep 2; done

get() { curl -sf -H "$H" "localhost:$PORT$1"; }
post() { curl -sf -H "$H" -d "$2" "localhost:$PORT$1"; }
expect() { echo "$1" | grep -q "$2" || { echo "FAIL: expected $2 in: $1"; exit 1; }; }

expect "$(post /v1/clip '{"pages":[{"url":"https://rust-lang.org","title":"Learn Rust","content":"ownership","history":true,"device":"Laptop"}]}')" '"saved": 1'
expect "$(get '/v1/search?q=owner')" 'Learn Rust'
expect "$(get '/v1/search?q=rust+device:Laptop')" 'Learn Rust'
expect "$(get '/v1/pages')" '"devices": \["Laptop"\]'
expect "$(post /v1/bookmarks '{"url":"https://example.com","folder_path":"Other bookmarks / Inbox"}')" '"ok": true'
expect "$(get /v1/today)" '"queue"'
expect "$(post /v1/settings '{"inbox":"Saved"}')" '"inbox": "Saved"'
expect "$(post /v1/bookmarks '{"url":"https://phone.dev"}' && get /v1/bookmarks)" '"folder_path": "Saved"'
expect "$(post /v1/folders/rename '{"from":"Saved","to":"Later"}')" '"count": 1'
expect "$(post /v1/folders/delete '{"path":"Later"}')" '"count": 1'
expect "$(curl -s -o /dev/null -w '%{http_code}' -d '{}' localhost:$PORT/v1/auth/google)" '400'
expect "$(curl -s -o /dev/null -w '%{http_code}' localhost:$PORT/v1/bookmarks)" '401'
echo "smoke ok"
