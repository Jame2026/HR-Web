#!/usr/bin/env bash
# Install beside the SSH dispatcher. CI supplies verified images and source assets.
set -euo pipefail
umask 077
APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
mkdir -p "$APP_DIR/data/releases"
exec 9>"$APP_DIR/deploy.lock"
flock --wait 120 9
incoming=$(mktemp -d "$APP_DIR/data/releases/incoming.XXXXXX")
trap 'rm -rf -- "$incoming"' EXIT
tar --extract --file - --directory "$incoming" --no-same-owner --no-same-permissions
[[ -f "$incoming/SHA256SUMS" && ! -L "$incoming/SHA256SUMS" ]]
[[ -z $(find "$incoming" -type l -print -quit) ]] || exit 2
(cd "$incoming" && sha256sum --check SHA256SUMS > /dev/null)
tag=$(cat "$incoming/image-tag.txt")
[[ "$tag" =~ ^v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$ ]] || exit 2
[[ ! -e "$APP_DIR/data/releases/$tag" && ! -L "$APP_DIR/data/releases/$tag" ]] || { echo "Data release $tag already exists; bump deploy/STAGING_VERSION before deploying again." >&2; exit 1; }
[[ $(wc -l < "$incoming/image-ids.txt") -eq 8 ]] || exit 2
declare -A seen=()
for name in db auth rest realtime storage imgproxy functions gateway; do
  docker image load --input "$incoming/$name.tar.gz"
done
while read -r expected ref; do
  [[ "$expected" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 2
  [[ "$ref" =~ ^hrmsystem-data-(db|auth|rest|realtime|storage|imgproxy|functions|gateway):$tag$ ]] || exit 2
  [[ -z "${seen[$ref]:-}" ]] || exit 2
  seen[$ref]=1
  [[ $(docker image inspect --format '{{.Id}}' "$ref") == "$expected" ]] || exit 1
done < "$incoming/image-ids.txt"
ENV_FILE="$APP_DIR/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  public_url=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["url"])' "$incoming/public-config.json")
  frontend_url=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["frontend_url"])' "$incoming/public-config.json")
  python3 "$incoming/data/configure.py" --env-file "$ENV_FILE" --public-url "$public_url" --frontend-url "$frontend_url"
fi
if [[ -e "$APP_DIR/data/current/compose.yaml" ]]; then
  bash "$APP_DIR/data/current/backup.sh"
fi
mv "$incoming/data" "$APP_DIR/data/releases/$tag"
DATA_DIR="$APP_DIR/data/releases/$tag"
# Source assets contain no credentials; non-root service users need to read them.
find "$DATA_DIR" -type d -exec chmod 0755 {} +
find "$DATA_DIR" -type f -exec chmod 0644 {} +
compose_data() {
  docker compose --project-name hrmsystem-staging-data --env-file "$ENV_FILE" \
    --file "$DATA_DIR/compose.yaml" --file "$DATA_DIR/images.yaml" "$@"
}
compose_data config --quiet
compose_data up --detach --no-build --pull never --wait --wait-timeout 300
ENV_FILE="$ENV_FILE" DATA_DIR="$DATA_DIR" MIGRATIONS_DIR="$DATA_DIR/migrations" bash "$DATA_DIR/migrate.sh"
install -m 0750 "$incoming/app-receiver.sh" "$APP_DIR/deploy-compose.sh"
install -m 0750 "$incoming/ssh-dispatch.sh" "$APP_DIR/staging-ssh-dispatch.sh"
ln -s "$DATA_DIR" "$APP_DIR/data/current.$tag"
mv -Tf "$APP_DIR/data/current.$tag" "$APP_DIR/data/current"
printf '{"event":"self_hosted_staging_ready","release":"%s"}\n' "$tag"
