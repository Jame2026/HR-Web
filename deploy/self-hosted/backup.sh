#!/usr/bin/env bash
set -euo pipefail
APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
ENV_FILE=${ENV_FILE:-$APP_DIR/.env}
DATA_DIR=${DATA_DIR:-$APP_DIR/data/current}
umask 077
mkdir -p "$APP_DIR/backups"
backup="$APP_DIR/backups/postgres-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose --project-name hrmsystem-staging-data --env-file "$ENV_FILE" \
  --file "$DATA_DIR/compose.yaml" --file "$DATA_DIR/images.yaml" \
  exec -T db pg_dump -U postgres --format=custom > "$backup.partial"
[[ -s "$backup.partial" ]]
mv "$backup.partial" "$backup"
printf '{"event":"staging_database_backup_complete"}\n'
