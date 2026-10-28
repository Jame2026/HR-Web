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

The existing settings are used by the Linux `staging-runner`:

- `STAGING_SVR_IP`: repository variable or secret.
- `STAGING_SVR_USER`: repository variable or secret.
- `STAGING_SSHKEY`: repository secret, raw private key or base64 encoded.

Optional repository variables are `STAGING_SUPABASE_URL` (your server's public
gateway URL, not a `supabase.co` URL) and `STAGING_FRONTEND_URL`. Their initial
defaults are `http://<STAGING_SVR_IP>:8000` and `http://<STAGING_SVR_IP>:3002`.
`STAGING_SSH_KNOWN_HOSTS` optionally pins the server's independently verified
SSH host key. The SSH account needs Docker access and ownership of
`/opt/hrmsystem/staging`.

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
The application pipeline reads only the public URL and anon key over SSH.
Existing private configuration is preserved when running setup again.

## First deployment

1. Push the reviewed changes to GitHub.
2. Run **Staging self-hosted data services** manually. For an SSH key allowed
   to execute remote shell commands, enable **bootstrap_receivers** once to
   install the deployment receivers automatically after the image scan gate.
3. The runner packages the eight service images, scans every archive using
   Trivy, transfers the passing artifacts, initializes the private settings,
   starts the containers, and applies the staging SQL migrations.
4. Run **Staging CI/CD** to build and deploy the application against those
   local services. No hosted Supabase build secrets are needed.

The data workflow keeps sanitized Trivy reports under
`~/hrmsystem-actions-reports/<run-id>-<attempt>/data/` on the self-hosted
runner for seven days. It does not upload GitHub artifacts.

If the SSH key already has a forced command, install these three reviewed
files on the staging host instead of enabling the unrestricted-key bootstrap:

```sh
install -m 0750 deploy/deploy-compose.sh /opt/hrmsystem/staging/deploy-compose.sh
install -m 0750 deploy/deploy-self-hosted.sh /opt/hrmsystem/staging/deploy-self-hosted.sh
install -m 0750 deploy/staging-ssh-dispatch.sh /opt/hrmsystem/staging/staging-ssh-dispatch.sh
```

Use this forced command for that key in `authorized_keys`:

```text
command="/opt/hrmsystem/staging/staging-ssh-dispatch.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ssh-ed25519 <public-key>
```

The dispatcher permits only data-stack setup, app deployment, and public
configuration retrieval. The previous app-only forced command cannot run the
data setup operation. A missing receiver or incorrect SSH restriction fails
the workflow; private configuration is never returned as a fallback.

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
docker compose --project-name hrmsystem-staging-data --env-file /opt/hrmsystem/staging/.env.docker --file /opt/hrmsystem/staging/data/current/compose.yaml --file /opt/hrmsystem/staging/data/current/images.yaml ps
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
