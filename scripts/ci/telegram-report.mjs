import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const ciStages = [['clone', 'Clone'], ['test', 'Test'], ['build', 'Build'], ['scan', 'Scan']];
const clean = (value, limit = 160) => String(value ?? '').replace(/[\r\n\x00-\x1f\x7f]+/g, ' ').trim().slice(0, limit);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const field = (value, limit) => escapeHtml(clean(value, limit));
class SafeReportError extends Error {}

function httpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function urls(env) {
  const server = httpUrl(env.GITHUB_SERVER_URL || 'https://github.com');
  const repository = clean(env.GITHUB_REPOSITORY, 200);
  const runId = clean(env.GITHUB_RUN_ID, 30);
  const sha = clean(env.GITHUB_SHA, 64);
  if (!server || !/^[\w.-]+\/[\w.-]+$/.test(repository)) return {};
  const root = `${server.replace(/\/$/, '')}/${repository}`;
  return {
    run: /^\d+$/.test(runId) ? `${root}/actions/runs/${runId}` : null,
    commit: /^[0-9a-f]{7,40}$/i.test(sha) ? `${root}/commit/${sha}` : null,
  };
}

function link(url, label) {
  const safe = httpUrl(url);
  return safe ? `<a href="${escapeHtml(safe)}">${escapeHtml(label)}</a>` : escapeHtml(label);
}

function contextLines(env) {
  const shortSha = clean(env.GITHUB_SHA, 40).slice(0, 7) || 'unknown';
  const commit = clean(env.COMMIT_MESSAGE, 180);
  return [
    `Repo: <code>${field(env.GITHUB_REPOSITORY || 'unknown', 200)}</code>`,
    `Ref: <code>${field(env.GITHUB_REF_NAME || 'unknown', 100)} (${field(shortSha)})</code>`,
    `Trigger: ${field(env.GITHUB_EVENT_NAME || 'unknown', 50)} by @${field(env.GITHUB_ACTOR || 'unknown', 100)}`,
    ...(commit ? ['', `💬 ${escapeHtml(commit)}`] : []),
  ];
}

function runLinks(env, logsUrl) {
  const target = urls(env);
  const runNumber = clean(env.GITHUB_RUN_NUMBER || env.GITHUB_RUN_ID, 30) || '?';
  return [link(logsUrl || target.run, logsUrl ? 'View Failure Logs' : `Run #${runNumber}`),
    link(target.commit, 'Commit Diff')].join(' • ');
}

function results(env) {
  try {
    const parsed = JSON.parse(env.PIPELINE_RESULTS || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function createCiMessage(env, status, details = {}) {
  const passed = status === 'success';
  const cancelled = status === 'cancelled';
  const title = passed ? '🟢 CI Pipeline — Passed'
    : cancelled ? '⚪ CI Pipeline — Cancelled' : '🔴 CI Pipeline — Failed';
  const failedStage = ciStages.find(([id]) => results(env)[id]?.result !== 'success')?.[1];
  const failedStep = clean(details.failedStep || failedStage || 'See workflow logs', 160);
  return { text: [
    `<b>${title}</b>`, '', ...contextLines(env), '',
    ...(!passed ? [`⚠️ Failed Step: ${escapeHtml(failedStep)}`, ''] : []),
    `🔗 ${runLinks(env, passed ? null : details.logsUrl)}`,
    ...(passed ? ['Deployment review is next in GitHub Actions.'] : []),
  ].join('\n') };
}

function duration(seconds) {
  if (!/^\d+$/.test(String(seconds || ''))) return null;
  const value = Number(seconds);
  if (!Number.isSafeInteger(value)) return null;
  return `${Math.floor(value / 60)}m ${String(value % 60).padStart(2, '0')}s`;
}

function healthUrl(value) {
  const base = httpUrl(value);
  return base ? new URL('/api/v1/health/ready', base).href : null;
}

export function createDeploymentMessage(env, status, details = {}) {
  const success = status === 'success';
  const title = success ? '🚀 Deployment Complete'
    : status === 'cancelled' ? '⚪ Deployment Cancelled'
      : status === 'skipped' ? '⚪ Deployment Not Started' : '🔴 Deployment Failed';
  const target = urls(env);
  const health = success ? healthUrl(env.PUBLIC_FRONTEND_URL) : null;
  const elapsed = duration(env.DEPLOY_DURATION_SECONDS);
  const shortSha = clean(env.GITHUB_SHA, 40).slice(0, 7) || 'unknown';
  const version = clean(env.RELEASE_VERSION, 60) || shortSha;
  const links = [
    ...(health ? [link(health, 'Health Check')] : []),
    link(target.commit, 'Commit Diff'),
    link(success ? target.run : (details.logsUrl || target.run), success ? 'Run Details' : 'View Failure Logs'),
  ];
  return { text: [
    `<b>${title}</b>`, '', 'Service: HRM System', 'Environment: staging',
    `Version: <code>${field(version)}</code>`,
    `Operator: @${field(env.GITHUB_ACTOR || 'unknown', 100)}`,
    ...(elapsed ? [`⏱ Duration: ${elapsed}`] : []),
    ...(!success && details.failedStep ? [`⚠️ Failed Step: ${field(details.failedStep, 160)}`] : []),
    '', `🌐 ${links.join(' • ')}`,
  ].join('\n') };
}

export function createReport(env, details = {}) {
  const pipeline = results(env);
  if (pipeline.scan?.result !== 'success') {
    const failed = ciStages.some(([id]) => ['failure', 'timed_out'].includes(pipeline[id]?.result));
    const cancelled = !failed && ciStages.some(([id]) => pipeline[id]?.result === 'cancelled');
    return { overall: cancelled ? 'CANCELLED' : 'FAILED',
      text: createCiMessage(env, cancelled ? 'cancelled' : 'failure', details).text };
  }
  const deploy = pipeline.deploy?.result || 'skipped';
  return { overall: deploy === 'success' ? 'SUCCESS' : deploy === 'cancelled' ? 'CANCELLED' : 'FAILED',
    text: createDeploymentMessage(env, deploy, details).text };
}

export async function getFailedStep(env, fetchImpl = fetch) {
  const repository = clean(env.GITHUB_REPOSITORY, 200);
  const runId = clean(env.GITHUB_RUN_ID, 30);
  const attempt = clean(env.GITHUB_RUN_ATTEMPT, 10);
  if (!env.GITHUB_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(repository)
    || !/^\d+$/.test(runId) || !/^\d+$/.test(attempt)) return {};
  const api = httpUrl(env.GITHUB_API_URL || 'https://api.github.com');
  if (!api) return {};
  const endpoint = `${api.replace(/\/$/, '')}/repos/${repository}/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`;
  try {
    const response = await fetchImpl(endpoint, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GITHUB_TOKEN}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return {};
    const data = await response.json();
    if (!Array.isArray(data.jobs)) return {};
    const job = data.jobs.find((item) => item.conclusion === 'failure' && Array.isArray(item.steps));
    if (!job) return {};
    const step = job.steps.find((item) => item.conclusion === 'failure');
    return { failedStep: step?.name || job.name, logsUrl: httpUrl(job.html_url) };
  } catch {
    // Send a run link if GitHub's API is unavailable.
    return {};
  }
}

export async function sendReport(env, text, fetchImpl = fetch) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    throw new SafeReportError('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID Actions secret.');
  }
  if (!text || text.length > 4096) throw new SafeReportError('Telegram message is empty or too long.');
  let response;
  try {
    response = await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML',
        link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    // Fetch errors can contain the token-bearing URL; never print the cause.
    throw new SafeReportError('Telegram API connection failed or timed out.');
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new SafeReportError('Telegram API returned an invalid response.');
  }
  if (!response.ok || result.ok !== true) {
    const status = Number.isInteger(response.status) ? response.status : 'unknown';
    throw new SafeReportError(`Telegram rejected the message (HTTP ${status}). Check bot token, chat ID, and bot group permissions.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const path = process.env.REPORT_PATH || '/reports/staging-pipeline-message.html';
    if (process.argv.includes('--ci-success')) {
      await sendReport(process.env, createCiMessage(process.env, 'success').text);
      console.info('Telegram CI status delivered.');
    } else if (process.argv.includes('--send-only')) {
      await sendReport(process.env, await readFile(path, 'utf8'));
      console.info('Telegram status delivered.');
    } else {
      const pipeline = results(process.env);
      const failed = pipeline.scan?.result !== 'success' || pipeline.deploy?.result !== 'success';
      const details = failed ? await getFailedStep(process.env) : {};
      await writeFile(path, createReport(process.env, details).text, { mode: 0o600 });
      console.info('Pipeline status message generated.');
    }
  } catch (error) {
    console.error(error instanceof SafeReportError ? error.message : 'Pipeline status message could not be prepared.');
    process.exitCode = 1;
  }
}
