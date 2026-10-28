#!/usr/bin/env bash
set -euo pipefail
: "${TRIVY_IMAGE:?Set a pinned Trivy image}"
: "${RUNNER_TEMP:?}"
name=${1:?Pass web, api, or redis}
case "$name" in web|api|redis|db|auth|rest|realtime|storage|imgproxy|functions|gateway) ;; *) exit 2 ;; esac
REPORT_DIR=${REPORT_DIR:-reports}
RELEASE_DIR=${RELEASE_DIR:-release}
release_path=$(cd "$RELEASE_DIR" && pwd)
mkdir -p "$REPORT_DIR" "$RUNNER_TEMP/hrmsystem-trivy-cache"
RAW_DIR=$(mktemp -d "$RUNNER_TEMP/hrmsystem-trivy.XXXXXX")
trap 'rm -rf -- "$RAW_DIR"' EXIT

status=0
printf 'Scanning %s image with Trivy.\n' "$name"
docker run --rm --user "$(id -u):$(id -g)" --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --volume "$release_path:/release:ro" --volume "$RAW_DIR:/reports" \
  --volume "$RUNNER_TEMP/hrmsystem-trivy-cache:/cache" \
  --env TRIVY_CACHE_DIR=/cache "$TRIVY_IMAGE" image \
  --input "/release/$name.tar.gz" --scanners vuln,secret --severity HIGH,CRITICAL \
  --exit-code 1 --timeout 10m --no-progress --format json --output /reports/trivy.json || status=$?

if [[ -s "$RAW_DIR/trivy.json" ]]; then
  python3 scripts/ci/sanitize-scan-report.py trivy "$RAW_DIR/trivy.json" "$REPORT_DIR/trivy-$name.json"
else
  echo "Trivy did not produce a report for $name." >&2
  exit 1
fi
if (( status != 0 )); then
  echo "Trivy blocked $name or encountered a scan error; review $REPORT_DIR/trivy-$name.json." >&2
fi
exit "$status"
