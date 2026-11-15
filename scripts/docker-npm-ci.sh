#!/bin/sh
set -eu

# A response body can be interrupted after npm's request retries have finished.
# Retry the complete install, preserving downloaded packages in the build cache.
attempt=1
while [ "$attempt" -le 3 ]; do
    status=0
    npm ci "$@" || status=$?
    if [ "$status" -eq 0 ]; then
        exit 0
    fi
    if [ "$attempt" -eq 3 ]; then
        echo "npm ci failed after $attempt attempts (exit $status)." >&2
        exit "$status"
    fi
    delay=$((attempt * 5))
    echo "npm ci failed (exit $status); retrying in ${delay}s ($attempt/3)." >&2
    sleep "$delay"
    attempt=$((attempt + 1))
done
