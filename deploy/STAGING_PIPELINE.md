# Staging pipeline

Staging uses Docker-hosted data services on a server separate from the runner.
On a fresh server, Build initializes the data stack from pinned service
images before reading its public endpoint and anon key over SSH. See the
[self-hosted data setup](SELF_HOSTED_STAGING.md) for host requirements.

`.github/workflows/deploy-staging.yml` runs this job graph on pushes to
`docker-compose`, or by manual dispatch from that branch:

1. **Clone:** check out the workflow commit on the runner, then run `git clone
   --branch docker-compose` over SSH on the staging server into
   `/opt/hrmsystem/staging/source/repo`. Later runs fetch the branch. The job
   rejects a checkout that differs from the workflow commit. This source
   checkout is separate from the running release.
2. **Test:** run regression tests, zero-warning lint, and TypeScript checks.
3. **Build:** install the staging receivers. If the data stack is missing, package its eight service
   images and initialize the data services and
   private `.env`. Then read staging's public configuration, build the web/API
   images, and package the pinned Redis image. Later runs skip data setup.
   All images use the version in `deploy/STAGING_VERSION` (for example `v1`,
   `v1.1`, or `v1.1.1`). Record the release manifest digest as a job output.
4. **Scan:** verify the release manifest digest and every artifact checksum.
   This job no longer runs a vulnerability scanner. After verification,
   Telegram sends a short CI passed message with the run and commit links.
5. **Deploy:** wait for approval of the `staging` environment, verify the same
   release again, and stream it over SSH to the receiver. The receiver checks
   image IDs and runs Compose with `--no-build --pull never --wait`. Failed
   health checks trigger rollback to the previous successful release.
6. **Notify:** run after successful, failed, or skipped jobs. Send a CI failure
   message when an earlier gate failed, or a deployment result message after
   the review decision. Retain a copy on the runner and remove the temporary
   release handoff. Approval and rejection happen in GitHub Actions.

Only one staging pipeline runs at a time. All six jobs target the same
`[self-hosted, linux, staging-runner]` build host. Give that label to exactly
one runner: the release is passed between jobs through a private directory under
`~/hrmsystem-actions-handoff/<run-id>-<attempt>/`, without GitHub artifact
storage. Every downstream job checks the Build job's manifest digest and file
checksums. The directory is removed by the final job; stale directories from
cancelled runs are pruned after seven days. The final Telegram message stays in
`~/hrmsystem-actions-reports/<run-id>-<attempt>/app/` on that runner for seven
days. The separate data workflow keeps its scan reports in the sibling `data/`
directory. Each new run removes older report directories. Successful releases are
retained on the separate staging server. The runner and staging server must
use the same CPU architecture for the image archives. The existing production
workflow is unchanged.

## Staging image versions

Before each new staging application release, edit `deploy/STAGING_VERSION` to
an unused value such as `v1`, `v1.1`, or `v1.1.1`, commit it, and push the
`docker-compose` branch. The Test and Build jobs use that value for the images,
and the Notify job shows it in the deployment message. Both the application
and data receivers refuse to overwrite an existing release directory with the
same version. If a rerun reports that the version already exists, increment
`deploy/STAGING_VERSION` and start a new workflow run. Run IDs still identify
the temporary runner handoff, not the image version. The standalone data
workflow uses this same file, so increment it before manually deploying a new
data stack version too.

## Actions configuration

Add these **repository secrets** under GitHub Settings → Secrets and
variables → Actions:

| Secret | Value |
| --- | --- |
| `STAGING_DEPLOY_HOST` | Reachable SSH hostname or IP of the separate staging server |
| `STAGING_DEPLOY_USER` | Account authorized to run the staging receivers |
| `STAGING_DEPLOY_SSH_KEY` | Unencrypted private key for that account, raw or base64 encoded |
| `TELEGRAM_BOT_TOKEN` | `BOTTOKEN` from the local `Telegram` reference file |
| `TELEGRAM_CHAT_ID` | `GROUPID` from that file, including its leading minus sign |

Set the repository **secret** `STAGING_DEPLOY_HOST_KEY` to the ED25519
public host key line from the staging server's trusted console
(`cat /etc/ssh/ssh_host_ed25519_key.pub`), after verifying its fingerprint.
The key is public, but this workflow reads it from repository secrets along
with the three deployment credentials above.
Set `STAGING_SVR_IP` as a repository secret if the browser-facing
address differs from `STAGING_DEPLOY_HOST`. First-time setup uses it for data
URLs and otherwise uses the deploy host. Set `STAGING_SUPABASE_URL` and
`STAGING_FRONTEND_URL` as repository secrets when HTTPS or a different
public origin is required. The old SSH secrets are not used. Raw scanner
matches and temporary SSH keys are deleted after use.

Create a GitHub environment named `staging` under **Settings → Environments**
and configure **Required reviewers**. The `Deploy` job references
this environment and waits for its approval after Scan passes. Naming
the environment in YAML alone does not enable the approval rule. Restrict its
deployment branches to the branches this workflow should publish from.

If the frontend uses a public domain, set the repository secret
`STAGING_FRONTEND_URL` to that origin. Optional integrations use secrets `STAGING_VITE_GOOGLE_MAPS_API_KEY`
and `STAGING_VITE_FIREBASE_API_KEY`, and variables
`STAGING_VITE_FIREBASE_VAPID_KEY`, `STAGING_VITE_S3_PUBLIC_URL`, and
`STAGING_VITE_R2_PUBLIC_URL`.

The runner needs Bash, Python 3, Git, OpenSSH client tools, gzip, and Docker
Engine with Compose v2 and BuildKit. It needs access to Docker Hub, the
staging server's SSH port, and Telegram. No Semgrep subscription, Qodana token, or
container-registry push credential is required. The separate existing Qodana
workflow is not used as the staging audit gate.

The SSH receiver account on the staging server needs ownership of `/opt/hrmsystem/staging`, read
access to its private `.env` file, and Docker socket access. The runner
account also needs Docker socket access for builds and scans. For permission
errors, run `sudo bash deploy/setup-runner-docker.sh --restart` over SSH on
the runner host, outside an Actions job, then re-run the workflow. See the
[runner permission setup](SELF_HOSTED_STAGING.md#runner-docker-socket-permission).

The bot must already be a member of the target group and have permission to
send messages. Keep the local `Telegram` file out of Git. If it was staged
before `.gitignore` was updated, unstage it before committing; ignore rules
do not untrack existing index entries. Rotate any token already published.

The Notify job uses GitHub's automatic token with read-only Actions access to
name the failed step when GitHub exposes it. If that lookup is unavailable,
the Telegram message links to the workflow run and names the failed job stage.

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

Install Docker Engine, Compose v2, Bash, Git, GNU tar/coreutils, gzip, and `flock`.
The SSH receiver account on the staging server must own `/opt/hrmsystem/staging` and be able to invoke
Docker. The first application Build or manual data workflow run creates
`/opt/hrmsystem/staging/.env` with mode 0600. Match the browser public settings
and `FRONTEND_URL` to the Actions build settings. Runtime database and service
role credentials stay on the
staging host and are never image build inputs. See the
[first-deployment instructions](SELF_HOSTED_STAGING.md#first-deployment).

The Clone job runs a fixed remote shell command and does not need a receiver
script on the staging server. It requires the staging SSH account to execute
commands and to have read access to this GitHub repository through its own
read-only GitHub deploy key. Pin GitHub's SSH host key in that account's
`known_hosts` file. A forced-command-only SSH key cannot run this Clone job.
The application workflow installs current receivers on every Build run; the
standalone data workflow remains available for manual data updates. Data setup
runs in Build before the application Deploy approval.
The application workflow sends the checksum-verified application release to the
deployment receiver. Receiver updates are reviewed in the repository.

The Compose project name is `hrmsystem-staging`. `HTTP_PORT` in the host's
environment file must be free. For an initial migration from systemd/PM2,
bring Compose up on a spare port, verify it, and switch the reverse proxy
before retiring the old process. Subsequent updates recreate containers;
this is not a zero-downtime deployment mechanism.

## Verification and rollback

Run these offline checks locally; they mock Docker and Telegram, and make no
connections to the real server:

```sh
node --test scripts/ci/telegram-report.test.mjs
python3 scripts/ci/test_pipeline.py
bash -n deploy/deploy-compose.sh
```

Run the real lint/type/test gate with Docker:

```sh
docker build --target checks --tag hrmsystem-checks:local .
```

Existing lint errors and type errors still block the pipeline. The application
pipeline does not run a vulnerability scanner; the separate data workflow still
uses Trivy. Once runner, secrets, environment reviewers, and receiver are
configured, manually dispatch **Staging CI/CD** and inspect the six jobs
and the Telegram message. A local test is not evidence that a
live staging deployment or Telegram delivery has occurred.

Successful releases remain under `/opt/hrmsystem/staging/releases/<tag>`;
`current` points to the last healthy release. Retain the prior images and
matching secret settings. For manual rollback on the staging host, replace
`<previous-tag>` with a retained release and run:

```sh
IMAGE_TAG=<previous-tag> REDIS_IMAGE=hrmsystem-redis:<previous-tag> docker compose --project-name hrmsystem-staging --env-file /opt/hrmsystem/staging/.env --file /opt/hrmsystem/staging/releases/<previous-tag>/compose.yaml --file /opt/hrmsystem/staging/releases/<previous-tag>/compose.staging.yaml up --detach --no-build --pull never --wait
```

After a manual rollback, update `current` to that release before the next
deployment. Releases do not apply migrations or deploy Supabase Edge
Functions; keep database changes backward compatible with the prior release. Data-stack
setup applies historical SQL in its isolated database; app deployment does not
apply schema changes.
