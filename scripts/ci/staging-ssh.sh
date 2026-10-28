#!/usr/bin/env bash
# Source from runner jobs; never echo connection credentials.
staging_ssh_init() {
  : "${STAGING_SVR_IP:?Set STAGING_SVR_IP in repository Actions settings}"
  : "${STAGING_SVR_USER:?Set STAGING_SVR_USER in repository Actions settings}"
  : "${STAGING_SSHKEY:?Set the STAGING_SSHKEY Actions secret}"
  : "${RUNNER_TEMP:?}"
  [[ "$STAGING_SVR_IP" =~ ^[a-zA-Z0-9._:-]+$ ]] || return 2
  [[ "$STAGING_SVR_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]] || return 2
  umask 077
  SSH_DIR=$(mktemp -d "$RUNNER_TEMP/hrmsystem-staging.XXXXXX")
  if [[ "$STAGING_SSHKEY" == *"PRIVATE KEY"* ]]; then
    printf '%s\n' "$STAGING_SSHKEY" > "$SSH_DIR/deploy_key"
  else
    printf '%s' "$STAGING_SSHKEY" | base64 --decode > "$SSH_DIR/deploy_key"
  fi
  ssh-keygen -y -P '' -f "$SSH_DIR/deploy_key" > /dev/null
  if [[ -n "${STAGING_SSH_KNOWN_HOSTS:-}" ]]; then
    printf '%s\n' "$STAGING_SSH_KNOWN_HOSTS" > "$SSH_DIR/known_hosts"
  else
    ssh-keyscan -T 10 -H "$STAGING_SVR_IP" > "$SSH_DIR/known_hosts"
  fi
  SSH_OPTIONS=(-i "$SSH_DIR/deploy_key" -o BatchMode=yes -o IdentitiesOnly=yes
    -o ConnectTimeout=15 -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$SSH_DIR/known_hosts")
}
staging_ssh_cleanup() {
  [[ -z "${SSH_DIR:-}" ]] || rm -rf -- "$SSH_DIR"
}
staging_ssh() {
  ssh "${SSH_OPTIONS[@]}" "$STAGING_SVR_USER@$STAGING_SVR_IP" "$@"
}
