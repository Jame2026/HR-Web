#!/usr/bin/env bash
set -euo pipefail
: "${SEMGREP_IMAGE:?Set a pinned Semgrep image}"
: "${RUNNER_TEMP:?}"
REPORT_DIR=${REPORT_DIR:-reports}
mkdir -p "$REPORT_DIR"
RAW_DIR=$(mktemp -d "$RUNNER_TEMP/hrmsystem-audit.XXXXXX")
trap 'rm -rf -- "$RAW_DIR"' EXIT

status=0
docker run --rm --user "$(id -u):$(id -g)" --cap-drop ALL \
  --security-opt no-new-privileges:true --env HOME=/tmp \
  --volume "$PWD:/src:ro" --volume "$RAW_DIR:/reports" --workdir /src \
  "$SEMGREP_IMAGE" semgrep scan --config p/security-audit --config p/secrets \
  --metrics off --disable-version-check --error --strict --severity ERROR \
  --json --output /reports/semgrep.json client/src server scripts supabase/functions || status=$?

if [[ -s "$RAW_DIR/semgrep.json" ]]; then
  python3 scripts/ci/sanitize-scan-report.py semgrep "$RAW_DIR/semgrep.json" "$REPORT_DIR/code-audit.json"
else
  echo 'Semgrep did not produce a report.' >&2
  exit 1
fi
exit "$status"
