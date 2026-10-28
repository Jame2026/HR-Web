#!/usr/bin/env bash
# Keep sanitized reports on the self-hosted runner without GitHub artifact storage.
set -euo pipefail
kind=${1:?Pass app or data}
case "$kind" in app|data) ;; *) exit 2 ;; esac
: "${GITHUB_RUN_ID:?}"
: "${GITHUB_RUN_ATTEMPT:?}"
: "${GITHUB_ENV:?}"
[[ "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]] || exit 2

base="$HOME/hrmsystem-actions-reports"
report_dir="$base/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT/$kind"
mkdir -p "$report_dir"
chmod 0700 "$base" "$base/$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" "$report_dir"
printf 'REPORT_DIR=%s\n' "$report_dir" >> "$GITHUB_ENV"

# Only this dedicated directory contains these short-lived sanitized reports.
find "$base" -mindepth 1 -maxdepth 1 -type d -mmin +10080 -exec rm -rf -- {} +
printf 'Sanitized reports will be retained on this runner: %s\n' "$report_dir"
