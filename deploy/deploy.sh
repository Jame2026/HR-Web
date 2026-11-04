#!/usr/bin/env bash
# Update hrmsystem on the server: download the latest code, rebuild, restart.
#
#   deploy.sh        (as root or sudo, on the server)
#
# Supports systemd or PM2, standard /opt/hrmsystem/app (hrmapp user) and /var/www paths (ubuntu user).
set -euo pipefail

main() {
# 1. Auto-detect application directory
if [ -z "${APP_DIR:-}" ]; then
  if [ -d "/var/www/hrmsystem/.git" ]; then
    APP_DIR="/var/www/hrmsystem"
  elif [ -d "/var/www/ubuntu/.git" ]; then
    APP_DIR="/var/www/ubuntu"
  elif [ -d "/opt/hrmsystem/app/.git" ]; then
    APP_DIR="/opt/hrmsystem/app"
  else
    APP_DIR="/var/www/hrmsystem"
  fi
fi

# 2. Auto-detect application user
if [ -z "${APP_USER:-}" ]; then
  if id "hrmapp" >/dev/null 2>&1; then
    APP_USER="hrmapp"
  elif id "ubuntu" >/dev/null 2>&1; then
    APP_USER="ubuntu"
  else
    APP_USER="root"
  fi
fi

ENV_FILE=${ENV_FILE:-/etc/hrmsystem.env}
SERVICE=${SERVICE:-hrmsystem}
PORT=${PORT:-3002}
KEY=${KEY:-/home/$APP_USER/.ssh/id_ed25519}
SWAP_FILE=/swapfile
SWAP_MIB=${SWAP_MIB:-2048}

log()  { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() { printf '\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
as_app() { runuser -u "$APP_USER" -- "$@"; }

[ "$(id -u)" = 0 ] || fail "run as root (or use sudo)"
[ -d "$APP_DIR/.git" ] || fail "$APP_DIR is not set up yet (git repository missing)."
[ -r "$ENV_FILE" ] || fail "$ENV_FILE is missing."

# Auto-detect branch: if BRANCH is not set, use currently checked-out branch (e.g. dev-staging or main)
CURRENT_BRANCH=$(as_app git -C "$APP_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")
[ "$CURRENT_BRANCH" = "HEAD" ] && CURRENT_BRANCH="main"
BRANCH=${BRANCH:-$CURRENT_BRANCH}

ensure_build_swap() {
  local required_kib available_kib current_swap_kib
  required_kib=$((SWAP_MIB * 1024))

  current_swap_kib=$(free -k | awk '/^Swap:/ { print $2 }')
  if [ "${current_swap_kib:-0}" -ge "$((required_kib - 32768))" ]; then
    return
  fi

  if [ -e "$SWAP_FILE" ]; then
    swapon "$SWAP_FILE" 2>/dev/null || true
    current_swap_kib=$(free -k | awk '/^Swap:/ { print $2 }')
    if [ "${current_swap_kib:-0}" -ge "$((required_kib - 32768))" ]; then
      return
    fi
    swapoff "$SWAP_FILE" 2>/dev/null || true
    rm -f "$SWAP_FILE"
  fi

  available_kib=$(df -Pk / | awk 'NR == 2 { print $4 }')
  if [ "$available_kib" -lt "$required_kib" ]; then
    if [ "${current_swap_kib:-0}" -ge 524288 ]; then
      log "Notice: free disk space ($((available_kib / 1024)) MiB) is below ${SWAP_MIB} MiB, but existing swap ($((current_swap_kib / 1024)) MiB) is active. Continuing."
      return
    fi

    local safe_swap_mib=$(( (available_kib / 1024) - 512 ))
    if [ "$safe_swap_mib" -ge 256 ]; then
      log "Notice: adjusting build swap to ${safe_swap_mib} MiB to safely fit disk space."
      SWAP_MIB=$safe_swap_mib
    else
      log "Warning: low disk space ($((available_kib / 1024)) MiB free). Skipping swap allocation."
      return
    fi
  fi

  log "Creating ${SWAP_MIB} MiB swap for reliable builds"
  fallocate -l "${SWAP_MIB}M" "$SWAP_FILE" || dd if=/dev/zero of="$SWAP_FILE" bs=1M count="$SWAP_MIB" status=none
  chmod 600 "$SWAP_FILE"
  mkswap "$SWAP_FILE" >/dev/null
  swapon "$SWAP_FILE" 2>/dev/null || true
  grep -qF "$SWAP_FILE none swap sw 0 0" /etc/fstab || echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab
}

cd "$APP_DIR"
BEFORE=$(as_app git rev-parse --short HEAD)

log "Deploying to $APP_DIR as user $APP_USER (branch: $BRANCH)"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

if [ -f "$KEY" ]; then
  as_app env GIT_SSH_COMMAND="ssh -i $KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" \
    git fetch origin "$BRANCH"
else
  as_app git fetch origin "$BRANCH"
fi

as_app git reset --hard "origin/$BRANCH"
echo "$BEFORE -> $(as_app git rev-parse --short HEAD)"

ensure_build_swap

log "Installing libraries"
corepack enable
as_app env REDISMS_DISABLE_POSTINSTALL=1 pnpm install --frozen-lockfile

log "Refreshing settings and building the website"
install -o "$APP_USER" -g "$APP_USER" -m 600 "$ENV_FILE" "$APP_DIR/.env"
as_app env NODE_OPTIONS=--max-old-space-size=2048 pnpm run build

# Synchronize frontend build artifacts between out and client/dist for complete reliability
if [ -f "$APP_DIR/client/dist/index.html" ] && [ ! -f "$APP_DIR/out/index.html" ]; then
  log "Synchronizing client/dist build to out"
  mkdir -p "$APP_DIR/out"
  cp -a "$APP_DIR/client/dist/." "$APP_DIR/out/"
  chown -R "$APP_USER:$APP_USER" "$APP_DIR/out"
elif [ -f "$APP_DIR/out/index.html" ] && [ ! -f "$APP_DIR/client/dist/index.html" ]; then
  log "Synchronizing out build to client/dist"
  mkdir -p "$APP_DIR/client/dist"
  cp -a "$APP_DIR/out/." "$APP_DIR/client/dist/"
  chown -R "$APP_USER:$APP_USER" "$APP_DIR/client/dist"
fi

log "Restarting the app"
if command -v pm2 >/dev/null 2>&1 && as_app pm2 describe "$SERVICE" >/dev/null 2>&1; then
  log "Restarting via PM2"
  as_app pm2 reload "$SERVICE" || as_app pm2 restart "$SERVICE"
elif systemctl is-active --quiet "$SERVICE" 2>/dev/null || systemctl is-enabled --quiet "$SERVICE" 2>/dev/null; then
  log "Restarting via systemd"
  systemctl restart "$SERVICE"
elif command -v pm2 >/dev/null 2>&1; then
  log "Starting via PM2 with ecosystem config"
  (
    cd "$APP_DIR"
    if [ -f "ecosystem.config.cjs" ]; then
      as_app pm2 start ecosystem.config.cjs
    else
      as_app pm2 start server/dist/server.js --name "$SERVICE"
    fi
    as_app pm2 save || true
  )
else
  systemctl restart "$SERVICE"
fi

CODE=000
for _ in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' -m 3 "http://127.0.0.1:$PORT/" || true)
  [ "$CODE" = "200" ] && break
  sleep 1
done

case "$CODE" in
  200) echo "The app is running." ;;
  *)   if command -v pm2 >/dev/null 2>&1 && as_app pm2 describe "$SERVICE" >/dev/null 2>&1; then
         as_app pm2 logs "$SERVICE" --lines 30 --nostream || true
       else
         journalctl -u "$SERVICE" -n 30 --no-pager || true
       fi
       fail "the app did not start. HTTP status: $CODE. The last log lines are above. Previous version was $BEFORE." ;;
esac
}

main "$@"
exit
