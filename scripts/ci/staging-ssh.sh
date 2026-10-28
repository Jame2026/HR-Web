#!/usr/bin/env bash
# Source from runner jobs; never echo connection credentials.
staging_ssh_init() {
  : "${STAGING_DEPLOY_HOST:?Set the STAGING_DEPLOY_HOST Actions secret}"
  : "${STAGING_DEPLOY_USER:?Set the STAGING_DEPLOY_USER Actions secret}"
  : "${STAGING_DEPLOY_SSH_KEY:?Set the STAGING_DEPLOY_SSH_KEY Actions secret}"
  : "${RUNNER_TEMP:?}"
  [[ "$STAGING_DEPLOY_HOST" =~ ^[a-zA-Z0-9._:-]+$ ]] || return 2
  [[ "$STAGING_DEPLOY_USER" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]] || return 2
  umask 077
  SSH_DIR=$(mktemp -d "$RUNNER_TEMP/hrmsystem-staging.XXXXXX")
  if [[ "$STAGING_DEPLOY_SSH_KEY" == *"PRIVATE KEY"* ]]; then
    printf '%s\n' "$STAGING_DEPLOY_SSH_KEY" > "$SSH_DIR/deploy_key"
  else
    printf '%s' "$STAGING_DEPLOY_SSH_KEY" | base64 --decode > "$SSH_DIR/deploy_key"
  fi
  ssh-keygen -y -P '' -f "$SSH_DIR/deploy_key" > /dev/null
  # The staging runner and sshd share a host. Pin the local server key, not a
  # key obtained over the network, so rotation cannot silently trust a new host.
  local key_type key_data host_key_file
  host_key_file=${STAGING_HOST_PUBLIC_KEY_FILE:-/etc/ssh/ssh_host_ed25519_key.pub}
  [[ -r "$host_key_file" ]] || {
    echo 'Local staging SSH host public key is missing or unreadable.' >&2
    return 1
  }
  read -r key_type key_data _ < "$host_key_file"
  [[ "$key_type" == ssh-ed25519 && -n "$key_data" ]] || return 2
  printf '%s %s %s\n' "$STAGING_DEPLOY_HOST" "$key_type" "$key_data" > "$SSH_DIR/known_hosts"
  SSH_OPTIONS=(-i "$SSH_DIR/deploy_key" -o BatchMode=yes -o IdentitiesOnly=yes
    -o ConnectTimeout=15 -o StrictHostKeyChecking=yes -o HostKeyAlgorithms=ssh-ed25519
    -o GlobalKnownHostsFile=/dev/null -o "UserKnownHostsFile=$SSH_DIR/known_hosts")
}
staging_ssh_cleanup() {
  [[ -z "${SSH_DIR:-}" ]] || rm -rf -- "$SSH_DIR"
}
staging_ssh() {
  ssh "${SSH_OPTIONS[@]}" "$STAGING_DEPLOY_USER@$STAGING_DEPLOY_HOST" "$@"
}
