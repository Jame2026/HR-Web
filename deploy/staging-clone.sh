#!/usr/bin/env bash
# Receive an exact Git commit over SSH and keep a source checkout for staging.
set -euo pipefail
umask 077
APP_DIR=${APP_DIR:-/opt/hrmsystem/staging}
mkdir -p "$APP_DIR/source"
exec 9>"$APP_DIR/deploy.lock"
flock --wait 120 9
incoming=$(mktemp -d "$APP_DIR/source/incoming.XXXXXX")
trap 'rm -rf -- "$incoming"' EXIT
tar --extract --file - --directory "$incoming" --no-same-owner --no-same-permissions \
  source.bundle commit.txt
for name in source.bundle commit.txt; do
  [[ -f "$incoming/$name" && ! -L "$incoming/$name" ]] || exit 1
done
commit=$(cat "$incoming/commit.txt")
[[ "$commit" =~ ^[0-9a-f]{40}$ ]] || exit 2
source_dir="$APP_DIR/source/repo"
[[ ! -L "$source_dir" ]] || exit 2
if [[ -e "$source_dir" ]]; then
  [[ -d "$source_dir/.git" ]] || {
    echo 'Staging source directory is not a Git checkout.' >&2
    exit 1
  }
  [[ -z $(git -C "$source_dir" status --porcelain) ]] || {
    echo 'Staging source checkout has local changes; refusing to overwrite them.' >&2
    exit 1
  }
  git -C "$source_dir" fetch --quiet "$incoming/source.bundle" HEAD
else
  git clone --quiet --no-checkout "$incoming/source.bundle" "$source_dir"
fi
git -C "$source_dir" cat-file -e "$commit^{commit}" || {
  echo 'Received Git bundle does not match the workflow commit.' >&2
  exit 1
}
git -C "$source_dir" checkout --quiet --detach "$commit"
printf '{"event":"staging_source_cloned","commit":"%s"}\n' "$commit"
