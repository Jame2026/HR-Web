# Staging pipeline

Staging uses local Docker-hosted data services. Complete the
[self-hosted data setup](SELF_HOSTED_STAGING.md) first. The application build
reads its public endpoint and anon key directly from staging through SSH.

`.github/workflows/deploy-staging.yml` runs this sequence on pushes to
`docker-compose`, `dev-staging`, and `staging`, or by manual dispatch:

1. **Tests and lint:** pipeline regression tests, API sanitizer HTTP test,
   route/module checks, zero-warning ESLint, and frontend TypeScript checking.
   The API is compiled as preparation for its regression test.
2. **Code audit:** Semgrep security-audit and secret rules still write a
   sanitized report. This stage is temporarily advisory for staging, so
   findings or scanner errors remain visible but do not skip build and deploy.
3. **Build:** produce web/API images and package the pinned Redis image.
   Tags contain the commit SHA, run ID, and run attempt. The release stays in
   the job workspace on the self-hosted runner through scanning and deployment.
4. **Trivy:** scan all three archives for HIGH/CRITICAL vulnerabilities and
   secrets, including vulnerabilities without available fixes. All three
   scans are attempted when checksum verification passed. Any finding or
   scanner failure blocks deployment.
5. **Deploy:** stream the scanned release over SSH, verify checksums and image
   IDs, load the images, and run Compose with `--no-build --pull never --wait`.
   Failed health checks trigger rollback to the previous successful release.
6. **Telegram:** run after successful, failed, or skipped preceding stages.
   Upload `staging-pipeline-report.txt` to the configured group using
   `sendDocument`. The file contains stage results and the Actions run link.
   A copy is retained on the runner. Notification failures remain visible
   in the job and do not undo a successful deployment.

Only one staging pipeline runs at a time. Its six stages run as steps in one
job on `[self-hosted, linux, staging-runner]`, so they share the exact release
files without consuming GitHub artifact storage. Sanitized Semgrep and Trivy
JSON plus the text report stay in
`~/hrmsystem-actions-reports/<run-id>-<attempt>/app/` on that runner for seven
days. Each new run removes older report directories. Image archives remain in
the job workspace until its next checkout; successful releases are retained
on the staging server. Runners must use the same CPU architecture as the
staging server. The existing production workflow is unchanged.

## Actions configuration

Add these **repository secrets** under GitHub Settings → Secrets and
variables → Actions:

| Secret | Value |
| --- | --- |
| `STAGING_SVR_IP` | Staging SSH hostname or IP |
| `STAGING_SVR_USER` | SSH account allowed to run the receiver and Docker |
| `STAGING_SSHKEY` | Unencrypted private key, multiline or base64 encoded |
| `TELEGRAM_BOT_TOKEN` | `BOTTOKEN` from the local `Telegram` reference file |
| `TELEGRAM_CHAT_ID` | `GROUPID` from that file, including its leading minus sign |

`STAGING_SSH_KNOWN_HOSTS` is an optional, recommended secret containing the
server's independently verified SSH host-key line. Otherwise the workflow
collects the host key with `ssh-keyscan` during deployment, as the old workflow
did. Raw scanner matches and temporary SSH keys are deleted after use.

Set the repository **variable** `STAGING_FRONTEND_URL` to the public staging
origin. Optional integrations use secrets `STAGING_VITE_GOOGLE_MAPS_API_KEY`
and `STAGING_VITE_FIREBASE_API_KEY`, and variables
`STAGING_VITE_FIREBASE_VAPID_KEY`, `STAGING_VITE_S3_PUBLIC_URL`, and
`STAGING_VITE_R2_PUBLIC_URL`.

The runner needs Bash, Python 3, Git, OpenSSH client tools, gzip, and Docker
Engine with Compose v2 and BuildKit. It needs access to Docker Hub, the Semgrep
rules registry, Trivy vulnerability databases, the
staging SSH server, and Telegram. No Semgrep subscription, Qodana token, or
container-registry push credential is required. The separate existing Qodana
workflow is not used as the staging audit gate.

The runner service account also needs Docker socket access. For permission
errors, run `sudo bash deploy/setup-runner-docker.sh --restart` over SSH on
the runner host, outside an Actions job, then re-run the workflow. See the
[runner permission setup](SELF_HOSTED_STAGING.md#runner-docker-socket-permission).

The bot must already be a member of the target group and have permission to
send documents. Keep the local `Telegram` file out of Git. If it was staged
before `.gitignore` was updated, unstage it before committing; ignore rules
do not untrack existing index entries. Rotate any token already published.

To import the values from that file without printing them or placing them in
command arguments, authenticate GitHub CLI with repository secret-management
permission, then run from the repository root:

```sh
gh auth login
python3 scripts/ci/configure-telegram-secrets.py
```

The helper passes values to `gh secret set` on standard input. Use
`--check-only` to validate the local file without uploading anything.

## One-time staging host setup

Install Docker Engine, Compose v2, Bash, GNU tar/coreutils, gzip, and `flock`.
The receiver account must own `/opt/hrmsystem/staging` and be able to invoke
Docker. Provision the host's `/opt/hrmsystem/staging/.env` from
`.env.docker.example` through your normal secret-management process, readable
only by that account. Match the Supabase project, browser public settings,
and `FRONTEND_URL` to the Actions build settings. Runtime database and service
role credentials stay on the staging host and are never image build inputs.

Install the reviewed receiver from this repository on the staging host:

```sh
install -m 0750 deploy/deploy-compose.sh /opt/hrmsystem/staging/deploy-compose.sh
```

Authorize the public half of `STAGING_SSHKEY` for `STAGING_SVR_USER`. Its forced
command must point to the new receiver:

```text
command="/opt/hrmsystem/staging/staging-ssh-dispatch.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ssh-ed25519 <public-key>
```

Install the dispatcher and data receiver described in the self-hosted guide.
Replace the old forced command pointing at `deploy/deploy.sh`; that script
pulls and rebuilds code and cannot deploy this scanned artifact format. The
receiver expects a streamed archive on standard input and cannot be invoked
by the old no-input deployment workflow. Updates to the receiver itself are
reviewed and installed separately on the host.

The Compose project name is `hrmsystem-staging`. `HTTP_PORT` in the host's
environment file must be free. For an initial migration from systemd/PM2,
bring Compose up on a spare port, verify it, and switch the reverse proxy
before retiring the old process. Subsequent updates recreate containers;
this is not a zero-downtime deployment mechanism.

## Verification and rollback

Run these offline checks locally; they mock Docker and Telegram, and make no
SSH connections to the real server:

```sh
node --test scripts/ci/telegram-report.test.mjs
python3 scripts/ci/test_pipeline.py
bash -n deploy/deploy-compose.sh
```

Run the real lint/type/test gate with Docker:

```sh
docker build --target checks --tag hrmsystem-checks:local .
```

Existing lint errors and type errors still block the pipeline. Trivy findings
also block deployment; Semgrep findings are advisory until the audit gate is
restored. Once runner, secrets,
and receiver are configured, manually dispatch **Staging CI/CD** and inspect
the job's six stages and the Telegram document. A local test is not evidence that a
live staging deployment or Telegram upload has occurred.

Successful releases remain under `/opt/hrmsystem/staging/releases/<tag>`;
`current` points to the last healthy release. Retain the prior images and
matching secret settings. For manual rollback on the staging host, replace
`<previous-tag>` with a retained release and run:

```sh
IMAGE_TAG=<previous-tag> REDIS_IMAGE=hrmsystem-redis:<previous-tag> docker compose --project-name hrmsystem-staging --env-file /opt/hrmsystem/staging/.env.docker --file /opt/hrmsystem/staging/releases/<previous-tag>/compose.yaml up --detach --no-build --pull never --wait
```

After a manual rollback, update `current` to that release before the next
deployment. Releases do not apply migrations or deploy Supabase Edge
Functions; keep database changes backward compatible with the prior release. Data-stack
setup applies historical SQL in its isolated database; app deployment does not
apply schema changes.
