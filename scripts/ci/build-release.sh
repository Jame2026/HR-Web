#!/usr/bin/env bash
set -euo pipefail
: "${IMAGE_TAG:?}"
: "${STAGING_SUPABASE_URL:?Set the STAGING_SUPABASE_URL Actions secret}"
: "${STAGING_SUPABASE_ANON_KEY:?Set the STAGING_SUPABASE_ANON_KEY Actions secret}"
[[ "$IMAGE_TAG" =~ ^v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){0,2}$ ]] || exit 2
RELEASE_DIR=${RELEASE_DIR:-release}
mkdir -p "$RELEASE_DIR"

docker build --target api --tag "hrmsystem-api:$IMAGE_TAG" .
docker build --target web --tag "hrmsystem-web:$IMAGE_TAG" \
  --build-arg "VITE_PUBLIC_SUPABASE_URL=$STAGING_SUPABASE_URL" \
  --build-arg "VITE_PUBLIC_SUPABASE_ANON_KEY=$STAGING_SUPABASE_ANON_KEY" \
  --build-arg "VITE_APP_URL=${STAGING_FRONTEND_URL:-http://localhost:3002}" \
  --build-arg "VITE_GOOGLE_MAPS_API_KEY=${VITE_GOOGLE_MAPS_API_KEY:-}" \
  --build-arg "VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY:-}" \
  --build-arg "VITE_FIREBASE_VAPID_KEY=${VITE_FIREBASE_VAPID_KEY:-}" \
  --build-arg "VITE_S3_PUBLIC_URL=${VITE_S3_PUBLIC_URL:-}" \
  --build-arg "VITE_R2_PUBLIC_URL=${VITE_R2_PUBLIC_URL:-}" .

# Resolve the exact deployed Redis image without loading any runtime secrets.
redis_image=$(REDIS_IMAGE= SUPABASE_URL="$STAGING_SUPABASE_URL" \
  SUPABASE_ANON_KEY="$STAGING_SUPABASE_ANON_KEY" \
  SUPABASE_SERVICE_ROLE_KEY=build-placeholder DATABASE_URL=build-placeholder \
  docker compose --env-file /dev/null config --images | awk '/^redis:.*@sha256:/ {print}')
[[ "$redis_image" =~ ^redis:[a-zA-Z0-9._-]+@sha256:[0-9a-f]{64}$ ]] || exit 2
docker pull "$redis_image"
docker image tag "$redis_image" "hrmsystem-redis:$IMAGE_TAG"

cp compose.yaml "$RELEASE_DIR/compose.yaml"
cp compose.staging.yaml "$RELEASE_DIR/compose.staging.yaml"
printf '%s\n' "$IMAGE_TAG" > "$RELEASE_DIR/image-tag.txt"
: > "$RELEASE_DIR/image-ids.txt"
for name in web api redis; do
  ref="hrmsystem-$name:$IMAGE_TAG"
  printf '%s %s\n' "$(docker image inspect --format '{{.Id}}' "$ref")" "$ref" >> "$RELEASE_DIR/image-ids.txt"
  docker image save "$ref" | gzip -1 > "$RELEASE_DIR/$name.tar.gz"
done
(
  cd "$RELEASE_DIR"
  sha256sum compose.yaml compose.staging.yaml image-tag.txt image-ids.txt web.tar.gz api.tar.gz redis.tar.gz > SHA256SUMS
)
