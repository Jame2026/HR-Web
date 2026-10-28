#!/usr/bin/env bash
# Update hrmsystem on the server: download the latest code, rebuild, restart.
#
#   /opt/hrmsystem/app/deploy/deploy.sh        (as root, on the server)
#
# Run manually after a change, or automatically by the GitHub Actions
# "Deploy to Production" workflow over SSH on every push to main.
set -euo pipefail

# git pull replaces THIS file while it runs. Bash reads a script as it goes, so a changed
# file would run garbled. Everything lives in main() so bash has read it all before starting.
main() {
APP_USER=hrmapp
APP_DIR=/opt/hrmsystem/app
ENV_FILE=/etc/hrmsystem.env
SERVICE=hrmsystem
PORT=3002
BRANCH=${BRANCH:-main}
KEY=/home/$APP_USER/.ssh/id_ed25519
SWAP_FILE=/swapfile
SWAP_MIB=${SWAP_MIB:-2048}

log()  { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() { printf '\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
as_app() { runuser -u "$APP_USER" -- "$@"; }
ensure_build_swap() {
  local required_kib available_kib current_swap_kib
  required_kib=$((SWAP_MIB * 1024))

  # A Vite build can briefly need considerably more memory than the running
  # service. Add persistent swap on small droplets so the kernel does not kill
  # the build with exit code 137.
  # Allow a 32 MiB margin for swap partition/file filesystem headers.
  current_swap_kib=$(free -k | awk '/^Swap:/ { print $2 }')
  if [ "${current_swap_kib:-0}" -ge "$((required_kib - 32768))" ]; then
    return
  fi

  if [ -e "$SWAP_FILE" ]; then
    # Try enabling existing swapfile if it was not already active
    swapon "$SWAP_FILE" 2>/dev/null || true
    current_swap_kib=$(free -k | awk '/^Swap:/ { print $2 }')
    if [ "${current_swap_kib:-0}" -ge "$((required_kib - 32768))" ]; then
      return
    fi
    # If total swap is still smaller than required, recreate it
    swapoff "$SWAP_FILE" 2>/dev/null || true
    rm -f "$SWAP_FILE"
  fi

  available_kib=$(df -Pk / | awk 'NR == 2 { print $4 }')
  if [ "$available_kib" -lt "$required_kib" ]; then
    fail "Need ${SWAP_MIB} MiB of free disk space to create build swap; only $((available_kib / 1024)) MiB is available."
  fi

  log "Creating ${SWAP_MIB} MiB swap for reliable builds"
  fallocate -l "${SWAP_MIB}M" "$SWAP_FILE" || dd if=/dev/zero of="$SWAP_FILE" bs=1M count="$SWAP_MIB" status=none
  chmod 600 "$SWAP_FILE"
  mkswap "$SWAP_FILE" >/dev/null
  swapon "$SWAP_FILE"
  grep -qF "$SWAP_FILE none swap sw 0 0" /etc/fstab || echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab
}

[ "$(id -u)" = 0 ] || fail "run as root"
[ -d "$APP_DIR/.git" ] || fail "$APP_DIR is not set up yet."
[ -r "$ENV_FILE" ] || fail "$ENV_FILE is missing."

cd "$APP_DIR"
BEFORE=$(as_app git rev-parse --short HEAD)

ensure_build_swap

log "Downloading the latest code"
# Edits made on the server (often as root) must never block a deploy: give the tree back to
# the app user, then hard-reset to the remote branch instead of pulling.
chown -R "$APP_USER:$APP_USER" "$APP_DIR"
as_app env GIT_SSH_COMMAND="ssh -i $KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" \
  git fetch origin "$BRANCH"
as_app git reset --hard "origin/$BRANCH"
echo "$BEFORE -> $(as_app git rev-parse --short HEAD)"

log "Installing libraries"
as_app env REDISMS_DISABLE_POSTINSTALL=1 npm ci --no-audit --no-fund

log "Refreshing settings and building the website"
install -o "$APP_USER" -g "$APP_USER" -m 600 "$ENV_FILE" "$APP_DIR/.env"
as_app env NODE_OPTIONS=--max-old-space-size=2048 npm run build

log "Restarting the app"
systemctl restart "$SERVICE"

CODE=000
for _ in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' -m 3 "http://127.0.0.1:$PORT/" || true)
  [ "$CODE" != 000 ] && break
  sleep 1
done

case "$CODE" in
  200) echo "The app is running." ;;
  *)   journalctl -u "$SERVICE" -n 30 --no-pager || true
       fail "the app did not start. The last log lines are above. Previous version was $BEFORE." ;;
esac
}

main "$@"
exit
