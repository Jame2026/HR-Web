#!/usr/bin/env bash
# Source from runner jobs; never echo connection credentials.
staging_ssh_init() {
  : "${STAGING_DEPLOY_HOST:?Set the STAGING_DEPLOY_HOST Actions secret}"
  : "${STAGING_DEPLOY_USER:?Set the STAGING_DEPLOY_USER Actions secret}"
  : "${STAGING_DEPLOY_SSH_KEY:?Set the STAGING_DEPLOY_SSH_KEY Actions secret}"
  : "${STAGING_DEPLOY_HOST_KEY:?Set STAGING_DEPLOY_HOST_KEY as a repository Actions secret or variable with the verified staging server public host key}"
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
  # The staging server is separate from this runner. Its host public key must
  # be verified on the server console before it is saved in repository settings.
  local key_type key_data comment
  [[ "$STAGING_DEPLOY_HOST_KEY" != *$'\n'* && "$STAGING_DEPLOY_HOST_KEY" != *$'\r'* ]] || return 2
  read -r key_type key_data comment <<< "$STAGING_DEPLOY_HOST_KEY"
  [[ "$key_type" == ssh-ed25519 && "$key_data" =~ ^[A-Za-z0-9+/=]+$ ]] || return 2
  printf '%s %s %s\n' "$STAGING_DEPLOY_HOST" "$key_type" "$key_data" > "$SSH_DIR/known_hosts"
  ssh-keygen -l -f "$SSH_DIR/known_hosts" > /dev/null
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
