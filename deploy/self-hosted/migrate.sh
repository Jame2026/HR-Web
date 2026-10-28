#!/usr/bin/env bash
# Apply reviewed historical SQL to this isolated staging database only.
set -euo pipefail
: "${ENV_FILE:?}"
: "${DATA_DIR:?}"
: "${MIGRATIONS_DIR:?}"
DATA_PROJECT=${DATA_PROJECT:-hrmsystem-staging-data}
pg() {
  docker compose --project-name "$DATA_PROJECT" --env-file "$ENV_FILE" \
    --file "$DATA_DIR/compose.yaml" exec -T db psql -U postgres -v ON_ERROR_STOP=1 -At "$@"
}
printf '%s\n' 'CREATE SCHEMA IF NOT EXISTS hrmsystem_deploy; CREATE TABLE IF NOT EXISTS hrmsystem_deploy.migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now());' | pg
for migration in "$MIGRATIONS_DIR"/*/migration.sql; do
  name=$(basename "$(dirname "$migration")")
  [[ "$name" =~ ^[0-9a-z_]+$ ]] || exit 2
  if [[ -f "$DATA_DIR/migration-overrides/$name.sql" ]]; then
    migration="$DATA_DIR/migration-overrides/$name.sql"
  fi
  checksum=$(sha256sum "$migration" | cut -d ' ' -f 1)
  applied=$(printf "SELECT checksum FROM hrmsystem_deploy.migrations WHERE name='%s';\n" "$name" | pg)
  if [[ -n "$applied" ]]; then
    [[ "$applied" == "$checksum" ]] || { echo "Changed migration rejected: $name" >&2; exit 1; }
    continue
  fi
  printf 'Applying staging migration: %s\n' "$name"
  {
    cat "$migration"
    printf "\nINSERT INTO hrmsystem_deploy.migrations(name, checksum) VALUES ('%s', '%s');\n" "$name" "$checksum"
  } | pg --single-transaction > /dev/null
done
printf '%s\n' "NOTIFY pgrst, 'reload schema';" | pg > /dev/null
