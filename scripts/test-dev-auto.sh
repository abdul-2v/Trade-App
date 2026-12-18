#!/usr/bin/env bash
set -euo pipefail
SOURCE="$(cd "$(dirname "$0")" && pwd)/dev-auto.sh"
TMP="$(mktemp -d)"
PID=""
cleanup() {
  if [ -n "$PID" ]; then kill -TERM "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true; fi
  rm -rf "$TMP"
}
trap cleanup EXIT
export EVENTS="$TMP/events"
touch "$EVENTS"
mkdir "$TMP/bin"
export PATH="$TMP/bin:$PATH"
git init -q -b main "$TMP/upstream"
cd "$TMP/upstream"
git config user.name Test; git config user.email test@example.com
printf '{}' > package.json; printf '{}' > package-lock.json; printf 'app' > app.js
mkdir scripts; cp "$SOURCE" scripts/dev-auto.sh
git add .; git commit -qm initial
git clone -q . "$TMP/checkout"
cat > "$TMP/bin/npm" <<'SH'
#!/usr/bin/env bash
set -eu
if [ -f metro.running ]; then echo RACE >>"$EVENTS"; exit 97; fi
echo "install $*" >> "$EVENTS"
if grep -q fail-install package.json; then exit 41; fi
mkdir -p node_modules/expo/bin
cat > node_modules/expo/bin/cli <<'JS'
const fs=require('node:fs');const flags=process.argv.slice(2).join(' ');
fs.writeFileSync('metro.running','started');
fs.appendFileSync(process.env.EVENTS,'start '+flags+'\n');
process.on('SIGTERM',()=>{fs.unlinkSync('metro.running');fs.appendFileSync(process.env.EVENTS,'stop\n');process.exit(0)});
setInterval(()=>{},100);
JS
SH
chmod +x "$TMP/bin/npm"
cd "$TMP/checkout"
TRADARR_SYNC_INTERVAL=0.1 bash scripts/dev-auto.sh > "$TMP/terminal" 2>&1 &
PID=$!
until_count() {
  for _ in {1..100}; do
    [ "$(grep -c "$1" "$2" || true)" -ge "$3" ] && return 0
    sleep .1
  done
  cat "$EVENTS" "$TMP/terminal"
  echo "Timed out waiting for $1" >&2; return 1
}
until_count '^start' "$EVENTS" 1
cd "$TMP/upstream"; printf 'updated' > app.js; git commit -qam 'only source'
until_count 'Fast Refresh automatically' "$TMP/terminal" 1
[ "$(grep -c '^start' "$EVENTS")" -eq 1 ]
cd "$TMP/upstream"; printf '{"changed":true}' > package-lock.json; git commit -qam 'lockfile update'
until_count '^start' "$EVENTS" 2
expected="$(printf 'install ci\nstart start --lan --go --clear\nstop\ninstall ci\nstart start --lan --go --clear')"
[ "$(cat "$EVENTS")" = "$expected" ]
cd "$TMP/upstream"; printf '{"fail-install":true}' > package.json; git commit -qam 'broken dependency'
until_count 'Expo is stopped' "$TMP/terminal" 1
if wait "$PID"; then echo 'Expected a failed install to stop the supervisor'; exit 1; fi
PID=""
[ "$(grep -c '^start' "$EVENTS")" -eq 2 ]
[ "$(tail -2 "$EVENTS")" = "$(printf 'stop\ninstall ci')" ]
[ ! -f "$TMP/checkout/metro.running" ]
echo 'PASS dependency updates stop Metro before npm ci, restart clean, and fail closed; code-only updates keep Fast Refresh.'
