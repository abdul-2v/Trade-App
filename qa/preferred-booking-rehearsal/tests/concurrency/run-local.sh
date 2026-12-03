#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
bin="$PWD/node_modules/@embedded-postgres/linux-x64/native/bin"
export LD_LIBRARY_PATH="$PWD/node_modules/@embedded-postgres/linux-x64/native/lib"
export TEST_PG_PORT="${TEST_PG_PORT:-34371}"
export TEST_PG_PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(24).toString('base64url'))")"
tmp="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$tmp/pgdata" -w -m immediate stop >/dev/null 2>&1 || true; rm -rf -- "$tmp"' EXIT
(umask 077 && printf '%s\n' "$TEST_PG_PASSWORD" > "$tmp/password")
"$bin/initdb" -D "$tmp/pgdata" -U postgres -A scram-sha-256 --pwfile="$tmp/password" --no-locale >"$tmp/init.log" 2>&1 || { tail -30 "$tmp/init.log"; exit 1; }
rm -- "$tmp/password"
"$bin/pg_ctl" -D "$tmp/pgdata" -l "$tmp/pg.log" -o "-h 127.0.0.1 -k '' -p $TEST_PG_PORT" -w start || { tail -30 "$tmp/pg.log"; exit 1; }
node concurrency.mjs
