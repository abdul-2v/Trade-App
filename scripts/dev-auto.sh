#!/usr/bin/env bash
set -u

cd "$(dirname "$0")/.."

echo "Tradarr auto-dev is starting..."
echo "Keep this Terminal window open while testing in Expo Go."
echo "Using Expo Go on the local Wi-Fi by default for a simple direct QR and fast refresh."
echo "Both Mac and iPhone must be on the same Wi-Fi for the default mode."
echo "If your network blocks LAN traffic, use npm run dev:auto:tunnel."
SYNC_INTERVAL="${TRADARR_SYNC_INTERVAL:-8}"
echo "GitHub main will be checked every ${SYNC_INTERVAL} seconds."
echo "A physical iPhone must have Expo Go logged in to the same Expo account as this Mac."

# Older checkouts may have a locally generated, untracked lockfile now
# tracked upstream. Preserve it outside the checkout before a fast-forward.
prepare_lockfile() {
  if git merge-base --is-ancestor HEAD origin/main &&
     git cat-file -e origin/main:package-lock.json 2>/dev/null &&
     ! git ls-files --error-unmatch package-lock.json >/dev/null 2>&1 &&
     [ -f package-lock.json ]; then
    local backup
    backup="$(mktemp -d "$HOME/.tradarr-lock-backup.XXXXXXXX")" || return 1
    mv package-lock.json "$backup/package-lock.json" || return 1
    echo "[auto-sync] Saved your old local lockfile at $backup/package-lock.json"
  fi
}

install_dependencies() {
  if git ls-files --error-unmatch package-lock.json >/dev/null 2>&1; then
    npm ci
  else
    npm install
  fi
}

if git fetch origin main >/dev/null 2>&1; then
  prepare_lockfile && git merge --ff-only origin/main || {
    echo "[auto-sync] Startup update blocked. Resolve the Git error above; no local changes were discarded."
    exit 1
  }
fi
install_dependencies || exit 1

METRO_PID=""
stop_metro() {
  local pid="$METRO_PID"
  [ -n "$pid" ] || return 0
  METRO_PID=""
  if kill -0 "$pid" 2>/dev/null; then
    kill -TERM "$pid" 2>/dev/null || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.3
    done
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
  fi
  wait "$pid" 2>/dev/null || true
}

start_metro() {
  local mode="--lan"
  [ "${TRADARR_EXPO_CONNECTION:-lan}" != "tunnel" ] || mode="--tunnel"
  if [ ! -f node_modules/expo/bin/cli ]; then
    echo "[auto-dev] Expo CLI is missing after dependency installation. Restart npm run dev:auto."
    return 1
  fi
  echo "[auto-dev] Starting a fresh Expo Go server ($mode)."
  # Supervise the actual CLI process rather than npx's wrapper. Its Metro workers
  # must stop before npm ci replaces their dependencies.
  node node_modules/expo/bin/cli start "$mode" --go --clear <&0 &
  METRO_PID=$!
}

trap stop_metro EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
start_metro || exit 1

LAST_BLOCKED=""
while true; do
  sleep "$SYNC_INTERVAL"
  if ! kill -0 "$METRO_PID" 2>/dev/null; then
    wait "$METRO_PID"
    CODE=$?
    METRO_PID=""
    exit "$CODE"
  fi

  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    echo "[auto-sync] Local tracked changes detected; skipping pull to avoid overwriting them."
    continue
  fi

  git fetch origin main >/dev/null 2>&1 || continue
  LOCAL="$(git rev-parse HEAD)"
  REMOTE="$(git rev-parse origin/main)"
  [ "$LOCAL" != "$REMOTE" ] || continue

  if ! git merge-base --is-ancestor "$LOCAL" "$REMOTE"; then
    if [ "$LAST_BLOCKED" != "$REMOTE" ]; then
      echo "[auto-sync] Main cannot fast-forward this checkout. No local changes were discarded."
      LAST_BLOCKED="$REMOTE"
    fi
    continue
  fi

  REINSTALL=0
  RESTART=0
  if ! git diff --quiet "$LOCAL" "$REMOTE" -- package.json package-lock.json .npmrc; then
    REINSTALL=1
    RESTART=1
  elif ! git diff --quiet "$LOCAL" "$REMOTE" -- metro.config.js metro.config.cjs babel.config.js babel.config.cjs app.json app.config.js app.config.ts; then
    RESTART=1
  fi
  if [ "$RESTART" -eq 1 ]; then
    echo "[auto-sync] Expo configuration or dependencies changed. Stopping Metro before updating."
    stop_metro
  fi
  if OUTPUT="$(prepare_lockfile && git merge --ff-only "$REMOTE" 2>&1)"; then
    LAST_BLOCKED=""
    printf '%s\n' "$OUTPUT"
    if [ "$REINSTALL" -eq 1 ] && ! install_dependencies; then
      echo "[auto-sync] Dependency installation failed. Expo is stopped to avoid using a partial install."
      exit 1
    fi
    if [ "$RESTART" -eq 1 ]; then
      start_metro || exit 1
      echo "[auto-sync] Updated. Reopen the app in Expo Go if it does not reconnect."
    else
      echo "[auto-sync] Updated. Expo Go should Fast Refresh automatically."
    fi
  else
    if [ "$LAST_BLOCKED" != "$REMOTE" ]; then
      printf '%s\n' "$OUTPUT"
      echo "[auto-sync] Update blocked. Keeping local files intact; will retry."
      LAST_BLOCKED="$REMOTE"
    fi
    if [ "$RESTART" -eq 1 ]; then
      start_metro || exit 1
    fi
  fi
done
