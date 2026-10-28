#!/usr/bin/env bash
# Run on the Linux runner host over SSH, outside an active Actions job.
set -euo pipefail
runner_service=''
restart_runner=false
while [[ $# -gt 0 ]]; do
  case "$1" in
    --service) runner_service=${2:?Pass the runner systemd service}; shift 2 ;;
    --restart) restart_runner=true; shift ;;
    *) echo 'Usage: sudo bash deploy/setup-runner-docker.sh [--service actions.runner.NAME.service] [--restart]' >&2; exit 2 ;;
  esac
done
[[ $(id -u) == 0 ]] || { echo 'Run this host setup script with sudo, outside the workflow.' >&2; exit 1; }
if [[ -z "$runner_service" ]]; then
  mapfile -t services < <(systemctl list-unit-files 'actions.runner.*.service' --no-legend --no-pager |
    awk '$1 ~ /^actions\.runner\..*\.service$/ {print $1}')
  if [[ ${#services[@]} -ne 1 ]]; then
    echo 'Select the staging runner explicitly with --service; matching units:' >&2
    printf '%s\n' "${services[@]}" >&2
    exit 1
  fi
  runner_service=${services[0]}
fi
[[ "$runner_service" =~ ^actions\.runner\.[a-zA-Z0-9_.@:-]+\.service$ ]] || exit 2
runner_user=$(systemctl show --property=User --value "$runner_service")
[[ -n "$runner_user" && "$runner_user" != root ]] || {
  echo 'The service has no non-root User. Check its configuration before changing Docker permissions.' >&2
  exit 1
}
id "$runner_user" > /dev/null
socket=${DOCKER_SOCKET:-/var/run/docker.sock}
[[ -S "$socket" ]] || { echo "Docker socket is missing: $socket. Start Docker first." >&2; exit 1; }
group_entry=$(getent group docker) || {
  echo 'Docker group is missing. Complete the Docker Engine installation first.' >&2
  exit 1
}
docker_gid=$(printf '%s\n' "$group_entry" | cut -d: -f3)
[[ $(stat -c '%g' "$socket") == "$docker_gid" ]] || {
  echo 'The socket group differs from the Docker group. Check the daemon socket configuration or container-runner group mapping.' >&2
  exit 1
}
usermod --append --groups docker "$runner_user"
# A fresh process loads the new supplementary groups; the running runner does not.
runuser -u "$runner_user" -- timeout 15s docker info --format '{{.ServerVersion}}' > /dev/null
printf 'Docker access verified for runner account: %s\n' "$runner_user"
if [[ "$restart_runner" == true ]]; then
  systemctl restart "$runner_service"
  systemctl is-active --quiet "$runner_service"
  printf 'Runner restarted: %s. Re-run the failed workflow.\n' "$runner_service"
else
  printf 'Restart outside Actions to activate group membership: sudo systemctl restart %s\n' "$runner_service"
fi
