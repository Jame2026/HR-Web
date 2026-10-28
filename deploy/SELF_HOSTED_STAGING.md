# Self-hosted staging data services

Staging uses a PostgreSQL database and Supabase-compatible Auth, REST, Storage,
Realtime, and Edge Functions running in Docker on your staging server. It does
not connect to a hosted Supabase project. Application containers and the data
stack have separate Compose projects and share an isolated Docker network.

Database files, uploaded files, encryption configuration, and function caches
use named volumes. Application image updates never delete these volumes.
PostgreSQL has no published host port. Only the API gateway is exposed on
port 8000; configure an HTTPS reverse proxy for browser authentication,
WebAuthn, and geolocation on a public staging domain.

## Repository settings

The Linux `staging-runner` builds and scans releases on one machine, then
connects to the separate staging server over SSH. Set these repository Actions
secrets:

- `STAGING_DEPLOY_HOST`: the staging server's reachable SSH hostname or IP.
- `STAGING_DEPLOY_USER`: the SSH account allowed to run the staging receivers.
- `STAGING_DEPLOY_SSH_KEY`: the matching unencrypted private key, raw or base64 encoded.

Set the repository **secret** `STAGING_DEPLOY_HOST_KEY` to the staging
server's verified ED25519 public host key line, for example the output of
`cat /etc/ssh/ssh_host_ed25519_key.pub` on that server's trusted console.
Verify its SHA256 fingerprint there before saving the value. The public key
is not a credential. The workflow reads it from repository secrets and pins it
for strict SSH host verification;
it does not trust a key collected with `ssh-keyscan` during deployment.

Set `STAGING_SVR_IP` as a repository secret if the public staging
address differs from `STAGING_DEPLOY_HOST`. It is used to construct
browser-facing URLs during first-time data setup; do not set it to `127.0.0.1`.

Optional repository secrets are `STAGING_SUPABASE_URL` (your server's public
gateway URL, not a `supabase.co` URL) and `STAGING_FRONTEND_URL`. Their initial
defaults are `http://<public-address>:8000` and `http://<public-address>:3002`.
The old `STAGING_SVR_USER`, `STAGING_SSHKEY`, and `STAGING_SSH_KNOWN_HOSTS`
settings are not used. The runner account needs Docker access for builds and
scans. The SSH receiver account on the staging server needs Docker access and ownership of
`/opt/hrmsystem/staging`, including access to its private `.env` file.

### Runner Docker socket permission

If Actions reports `permission denied` for `/var/run/docker.sock`, SSH into
the **runner host** and run this from the checked-out repository after the
failed job has ended:

```sh
sudo bash deploy/setup-runner-docker.sh --restart
```

The script reads the actual runner account from its systemd service, verifies
the socket's Docker group, grants that account group membership, verifies
access in a fresh process, and restarts the runner. If several runners are
installed, add `--service actions.runner.YOUR_RUNNER.service` to select the
staging runner. Re-run the failed workflow afterward. Adding only your SSH
account to the group does not fix a runner using another account, and a
running runner must restart to acquire new groups. Do not run this setup from
an active job, because restarting the runner interrupts that job.

For a runner itself hosted in a container, configure its supplementary group
to match the mounted Docker socket's host group ID and recreate the runner
container. The systemd setup script applies to a host-installed runner.

You do not need to enter database passwords, signing keys, an anon key, or a
service-role key into repository settings. Initialization generates them once
on staging and stores them in `/opt/hrmsystem/staging/.env` with mode 0600.
The application pipeline reads only the public URL and anon key through the
restricted SSH dispatcher and exports them to later build steps.
Existing private configuration is preserved when running setup again.

Before the first application or data workflow run, create
`/opt/hrmsystem/staging` for the SSH receiver account. Substitute the actual
account and its primary
group; check existing ownership before changing an already provisioned host:

```sh
sudo install -d -m 0700 -o <deploy-user> -g <deploy-group> /opt/hrmsystem/staging
```

## First deployment

1. Push the reviewed changes to GitHub and run **Staging CI/CD** from the
   `docker-compose` branch. Clone checks out the source on the staging server.
2. If `data/current` is missing, Build packages the eight data service images,
   scans them with Trivy, installs the receivers, generates the private `.env`,
   starts the containers, and applies the staging SQL migrations. It then reads
   the public configuration and builds the application images. No hosted
   Supabase build secrets are needed.
3. After the application scan passes, approve the `staging` environment to
   deploy the application. Initial data setup has already happened during
   Build; the approval applies to the application release.

The separate **Staging self-hosted data services** workflow remains available
for manual data updates. Its `bootstrap_receivers` option installs receivers
after image scanning when setting up a new host outside the application
workflow. Clone and automatic first-time setup require the SSH account to run
remote commands; a forced-command-only key cannot perform those steps.

The data workflow and the application's first-time data setup keep sanitized
Trivy reports under
`~/hrmsystem-actions-reports/<run-id>-<attempt>/data/` on the self-hosted
runner for seven days. It does not upload GitHub artifacts.

To install receivers manually when using a forced-command key, run on the
staging host from a trusted checkout:

```sh
install -m 0750 deploy/deploy-compose.sh /opt/hrmsystem/staging/deploy-compose.sh
install -m 0750 deploy/deploy-self-hosted.sh /opt/hrmsystem/staging/deploy-self-hosted.sh
install -m 0750 deploy/staging-ssh-dispatch.sh /opt/hrmsystem/staging/staging-ssh-dispatch.sh
```

Use this forced command for the deployment key in `authorized_keys`:

```text
command="/opt/hrmsystem/staging/staging-ssh-dispatch.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ssh-ed25519 <public-key>
```

A missing receiver or unreadable private configuration fails the workflow;
private configuration is never returned as a fallback.
The data and application deployment jobs request fixed receiver commands.
The direct Clone job uses a remote shell command and cannot use the
forced-command entry shown above.
The later application workflow uses a direct remote `git clone` command to put
its source into
`/opt/hrmsystem/staging/source/repo`. This checkout is separate from
`/opt/hrmsystem/staging/data/current`, which the data workflow creates only
after service startup and migrations succeed.
That direct Clone command requires an unrestricted SSH account; a key limited
to the dispatcher above cannot run it. Use a dedicated deployment account
where possible and give it a separate read-only GitHub deploy key for cloning.

This creates a separate staging database from the repository's historical
migrations, including their demo data. It does not copy hosted production
records, login accounts, or storage files. A compatibility override skips
assigning demo roles to Auth users that do not exist on a fresh instance.
Historical Prisma migration files are unchanged. Fresh Auth users must be
created through the local Auth admin API and assigned appropriate app roles.
Public signup is disabled by default. Configure SMTP in the private host
environment and application settings before testing invitation/reset emails.

## Operations

The server should have at least 4 GB RAM; 8 GB is recommended for this stack
plus the HR application. Docker images and their init configuration are pinned
to Supabase `self-hosted/v0.8.3`; source attribution and Apache license are in
`deploy/self-hosted/`. Storage and Edge Runtime have non-root wrapper images;
the database runs as its PostgreSQL operating-system user.

On the staging server:

```sh
docker compose --project-name hrmsystem-staging-data --env-file /opt/hrmsystem/staging/.env --file /opt/hrmsystem/staging/data/current/compose.yaml --file /opt/hrmsystem/staging/data/current/images.yaml ps
bash /opt/hrmsystem/staging/data/current/backup.sh
```

The backup script writes a private PostgreSQL custom-format dump under
`/opt/hrmsystem/staging/backups`. Copy backups off the server through your
backup system. The `hrmsystem-staging-storage-data` volume and the private
environment file require their own protected backups as well. Never remove
volumes when stopping this stack.

Existing database deployments are backed up before a data-stack update.
Application rollback continues to use retained application images and does
not reset PostgreSQL. Data-stack image updates and schema changes require
review; restoring a dump must be tested against a separate database first.

## Local checks

```sh
python3 deploy/self-hosted/test_configure.py
python3 scripts/ci/test_pipeline.py
bash -n deploy/deploy-self-hosted.sh
bash -n deploy/self-hosted/migrate.sh
```

The staging Semgrep step currently reports findings without blocking later
stages. Trivy still blocks HIGH/CRITICAL image vulnerabilities and secrets.
Review Semgrep findings before restoring it as a required gate.
