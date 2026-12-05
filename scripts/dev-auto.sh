#!/usr/bin/env bash
set -u

cd "$(dirname "$0")/.."

echo "Tradarr auto-dev is starting..."
echo "Keep this Terminal window open while testing in Expo Go."
echo "Using Expo Go on the local Wi-Fi by default for a simple direct QR and fast refresh."
echo "Both Mac and iPhone must be on the same Wi-Fi for the default mode."
echo "If your network blocks LAN traffic, use npm run dev:auto:tunnel."
echo "GitHub main will be checked every 8 seconds."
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

(
  LAST_BLOCKED=""
  while true; do
    sleep 8

    if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
      echo "[auto-sync] Local tracked changes detected; skipping pull to avoid overwriting them."
      continue
    fi

    git fetch origin main >/dev/null 2>&1 || continue

    LOCAL="$(git rev-parse HEAD)"
    REMOTE="$(git rev-parse origin/main)"

    if [ "$LOCAL" != "$REMOTE" ]; then
      BEFORE_PKG="$(git rev-parse HEAD:package.json HEAD:package-lock.json 2>/dev/null || true)"

      if OUTPUT="$(prepare_lockfile && git merge --ff-only origin/main 2>&1)"; then
        LAST_BLOCKED=""
        printf '%s\n' "$OUTPUT"
        AFTER_PKG="$(git rev-parse HEAD:package.json HEAD:package-lock.json 2>/dev/null || true)"
        if [ "$BEFORE_PKG" != "$AFTER_PKG" ]; then
          echo "[auto-sync] Dependencies changed. Installing from the repository lockfile..."
          if ! install_dependencies; then
            echo "[auto-sync] Dependency installation failed. Stop this process and restart npm run dev:auto after resolving the error."
            break
          fi
          echo "[auto-sync] Dependencies updated; restart Expo if a dependency requires it."
        fi
        echo "[auto-sync] Updated. Expo Go should Fast Refresh automatically."
      elif [ "$LAST_BLOCKED" != "$REMOTE" ]; then
        printf '%s\n' "$OUTPUT"
        echo "[auto-sync] Update blocked. Keeping local files intact; retrying quietly until the conflict is resolved."
        LAST_BLOCKED="$REMOTE"
      fi
    fi
  done
) &

PULL_PID=$!
trap 'kill "$PULL_PID" 2>/dev/null || true' EXIT INT TERM

# A local exp:// address is usually more reliable for phone camera scans than
# the hosted /_expo/loading chooser page seen with SDK 58+ and tunnel.
# Keep a named tunnel fallback for guest Wi-Fi or restrictive routers.
if [ "${TRADARR_EXPO_CONNECTION:-lan}" = "tunnel" ]; then
  echo "[auto-dev] Starting fallback Expo Go tunnel."
  npx expo start --tunnel --go
else
  echo "[auto-dev] Starting direct Wi-Fi Expo Go."
  npx expo start --lan --go
fi
