# Deploying hrmsystem

## Staging GitHub Actions

The staging pipeline clones the exact commit under `/opt` on the staging
server, then runs tests/lint, builds images, verifies release checksums, deploys with
Compose, and sends Telegram CI and deployment status messages. Every job uses the
Linux self-hosted `staging-runner` label.

See [staging pipeline setup and rollback](STAGING_PIPELINE.md) for the required
Actions secrets and the one-time server-side deployment receiver setup.

Staging data services run in Docker on a separate staging host. Start with
[self-hosted staging setup](SELF_HOSTED_STAGING.md); the runner connects to
that host with `STAGING_DEPLOY_HOST`, `STAGING_DEPLOY_USER`, and
`STAGING_DEPLOY_SSH_KEY`. `STAGING_SVR_IP` remains the public URL address.

## Production server

hrmsystem runs on the `104.248.154.28` droplet (`hrsystem.opssolution.tech`),
alongside the stockmanagement and surveyapp/idiapp services, following the
same pattern: a dedicated system user, a systemd service, and an nginx vhost
with a Let's Encrypt certificate.

- App user: `hrmapp` (no login shell)
- App dir: `/opt/hrmsystem/app`
- Settings: `/etc/hrmsystem.env` (root:hrmapp, 0640 — not in git)
- Service: `hrmsystem.service`, listening on port 3002
- nginx site: `/etc/nginx/sites-available/hrmsystem`

## Redeploying after a change

Push to `main` — GitHub Actions ("Deploy to Production") SSHes into the
droplet with a key that is restricted (via a forced command in
`/root/.ssh/authorized_keys`) to running only this script:

```
/opt/hrmsystem/app/deploy/deploy.sh
```

It pulls the latest code, reinstalls dependencies, rebuilds, refreshes
`/opt/hrmsystem/app/.env` from `/etc/hrmsystem.env`, and restarts the
service.

To run it by hand instead:

```
ssh root@104.248.154.28 /opt/hrmsystem/app/deploy/deploy.sh
```

## Changing a secret setting

Edit `/etc/hrmsystem.env` on the server (root only), then:

```
systemctl restart hrmsystem
```

## First-time setup on a new server

1. Create the `hrmapp` system user and `/opt/hrmsystem` directory.
2. Generate an ed25519 key for `hrmapp`, add its `.pub` as a **read-only**
   GitHub deploy key on this repo, then `git clone` into `/opt/hrmsystem/app`.
3. Write `/etc/hrmsystem.env` with the Supabase, Google Maps, R2/S3 and
   Firebase settings the app needs (see `import.meta.env.VITE_*` and
   `process.env.*` usages in `client/src/` and `server/`).
4. Install `deploy/hrmsystem.service` to `/etc/systemd/system/`, then
   `systemctl daemon-reload && systemctl enable --now hrmsystem`.
5. Install Caddy, copy `deploy/Caddyfile` to `/etc/caddy/Caddyfile`, set `DOMAIN`
   in the Caddy service environment, then `caddy validate` and reload. Caddy gets
   certificates itself and needs ports 80 and 443, so it cannot run beside nginx.
   On a shared server, move the other sites to Caddy first.
6. Run `docker compose --env-file /etc/hrmsystem.env up --detach` for PostgreSQL,
   MinIO and Redis. Install Node 24 and run `corepack enable`.
7. Generate a separate ed25519 keypair for CI, restrict it in
   `/root/.ssh/authorized_keys` with
   `command="/opt/hrmsystem/app/deploy/deploy.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty`,
   and set the repo's `DEPLOY_HOST`, `DEPLOY_USER=root` and `DEPLOY_SSH_KEY`
   (base64 of the private key) secrets.
