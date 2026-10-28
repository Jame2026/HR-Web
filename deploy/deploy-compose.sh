#!/usr/bin/env bash
# Install on the staging host; accepts only release files streamed over SSH.
set -euo pipefail
umask 077
APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
ENV_FILE=${ENV_FILE:-$APP_DIR/.env}
[[ -r "$ENV_FILE" ]] || { echo 'Staging environment file is missing.' >&2; exit 1; }
mkdir -p "$APP_DIR/releases"
exec 9>"$APP_DIR/deploy.lock"
flock --wait 120 9
INCOMING=$(mktemp -d "$APP_DIR/releases/incoming.XXXXXX")
trap 'rm -rf -- "$INCOMING"' EXIT
tar --extract --file - --directory "$INCOMING" --no-same-owner --no-same-permissions \
  compose.yaml compose.staging.yaml image-tag.txt image-ids.txt SHA256SUMS web.tar.gz api.tar.gz redis.tar.gz
for file in compose.yaml compose.staging.yaml image-tag.txt image-ids.txt SHA256SUMS web.tar.gz api.tar.gz redis.tar.gz; do
  [[ -f "$INCOMING/$file" && ! -L "$INCOMING/$file" ]] || exit 1
done
(cd "$INCOMING" && sha256sum --check SHA256SUMS)
tag=$(cat "$INCOMING/image-tag.txt")
[[ "$tag" =~ ^v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$ ]] || exit 2
[[ ! -e "$APP_DIR/releases/$tag" && ! -L "$APP_DIR/releases/$tag" ]] || { echo "Release $tag already exists; bump deploy/STAGING_VERSION before deploying again." >&2; exit 1; }
[[ $(wc -l < "$INCOMING/image-ids.txt") -eq 3 ]] || exit 2
for name in web api redis; do
  docker image load --input "$INCOMING/$name.tar.gz"
done
declare -A seen=()
while read -r expected ref; do
  [[ "$expected" =~ ^sha256:[0-9a-f]{64}$ ]] || exit 2
  case "$ref" in
    "hrmsystem-web:$tag"|"hrmsystem-api:$tag"|"hrmsystem-redis:$tag") ;;
    *) exit 2 ;;
  esac
  [[ -z "${seen[$ref]:-}" ]] || exit 2
  seen[$ref]=1
  [[ $(docker image inspect --format '{{.Id}}' "$ref") == "$expected" ]] || exit 1
done < "$INCOMING/image-ids.txt"
previous=$(readlink -f "$APP_DIR/current" || true)
mv "$INCOMING" "$APP_DIR/releases/$tag"
release="$APP_DIR/releases/$tag"

compose_release() {
  local directory=$1
  shift
  local release_tag
  release_tag=$(cat "$directory/image-tag.txt")
  IMAGE_TAG="$release_tag" REDIS_IMAGE="hrmsystem-redis:$release_tag" \
    docker compose --project-name hrmsystem-staging --env-file "$ENV_FILE" \
    --file "$directory/compose.yaml" --file "$directory/compose.staging.yaml" "$@"
}
compose_release "$release" config --quiet
if ! compose_release "$release" up --detach --no-build --pull never --wait --wait-timeout 180; then
  printf '{"event":"staging_deploy_failed","release":"%s"}\n' "$tag" >&2
  if [[ -n "$previous" && -f "$previous/image-tag.txt" ]]; then
    compose_release "$previous" up --detach --no-build --pull never --wait --wait-timeout 180
    printf '{"event":"staging_rollback_complete"}\n'
  fi
  exit 1
fi
ln -s "$release" "$APP_DIR/current.$tag"
mv -Tf "$APP_DIR/current.$tag" "$APP_DIR/current"
printf '{"event":"staging_deploy_complete","release":"%s"}\n' "$tag"
