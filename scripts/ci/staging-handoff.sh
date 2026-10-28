#!/usr/bin/env bash
# Keep a release between jobs on the one staging runner without uploading image archives.
set -euo pipefail
action=${1:?Pass create, path, check, or cleanup}
: "${GITHUB_RUN_ID:?}"
: "${GITHUB_RUN_ATTEMPT:?}"
[[ "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]] || exit 2
base=${STAGING_HANDOFF_ROOT:-$HOME/hrmsystem-actions-handoff}
[[ "$base" == /* && "$base" != / && ! -L "$base" ]] || exit 2
release_dir="$base/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
case "$action" in
  create)
    umask 077
    mkdir -p "$base"
    chmod 0700 "$base"
    [[ ! -e "$release_dir" && ! -L "$release_dir" ]] || {
      echo 'Release handoff already exists for this run attempt.' >&2
      exit 1
    }
    mkdir -m 0700 "$release_dir"
    # A cancelled job can leave a handoff behind; remove only old run directories.
    find "$base" -mindepth 1 -maxdepth 1 -type d -mtime +7 -exec rm -rf -- {} +
    printf '%s\n' "$release_dir"
    ;;
  path)
    printf '%s\n' "$release_dir"
    ;;
  check)
    [[ -d "$release_dir" && ! -L "$release_dir" && -f "$release_dir/SHA256SUMS" ]] || {
      echo 'Release handoff is missing on this runner.' >&2
      exit 1
    }
    ;;
  cleanup)
    if [[ -d "$release_dir" && ! -L "$release_dir" ]]; then
      rm -rf -- "$release_dir"
    fi
    ;;
  *) echo 'Pass create, path, check, or cleanup.' >&2; exit 2 ;;
esac
