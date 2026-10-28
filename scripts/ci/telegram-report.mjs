import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const stages = [
  ['lint_test', 'Tests and lint'], ['code_audit', 'Code audit'],
  ['build', 'Build'], ['trivy', 'Trivy scan'], ['deploy', 'Staging deployment'],
];
const clean = (value) => String(value || 'unknown').replace(/[\r\n\x00-\x1f\x7f]/g, ' ').slice(0, 500);
class SafeReportError extends Error {}

export function createReport(env) {
  const results = JSON.parse(env.PIPELINE_RESULTS || '{}');
  const advisoryAudit = env.PIPELINE_AUDIT_ADVISORY === 'true';
  const statuses = stages.map(([id, label]) => [id, label, results[id]?.result || 'skipped']);
  const blocking = statuses.filter(([id]) => id !== 'code_audit' || !advisoryAudit);
  const auditStatus = statuses.find(([id]) => id === 'code_audit')[2];
  const overall = blocking.every(([, , status]) => status === 'success')
    ? advisoryAudit && auditStatus !== 'success' ? 'SUCCESS WITH AUDIT WARNING' : 'SUCCESS'
    : blocking.some(([, , status]) => status === 'cancelled') ? 'CANCELLED' : 'FAILED';
  const runUrl = `${env.GITHUB_SERVER_URL || 'https://github.com'}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
  return {
    overall,
    text: [
      'HRMS staging pipeline report', `Result: ${overall}`,
      `Repository: ${clean(env.GITHUB_REPOSITORY)}`, `Branch: ${clean(env.GITHUB_REF_NAME)}`,
      `Commit: ${clean(env.GITHUB_SHA)}`, `Actor: ${clean(env.GITHUB_ACTOR)}`,
      `Run: ${clean(env.GITHUB_RUN_ID)} (attempt ${clean(env.GITHUB_RUN_ATTEMPT)})`,
      `URL: ${clean(runUrl)}`, `Generated: ${new Date().toISOString()}`, '',
      ...statuses.map(([id, label, status]) =>
        `${label}: ${clean(status)}${id === 'code_audit' && advisoryAudit ? ' (advisory)' : ''}`), '',
      'Deployment requires tests, build, Trivy, and health checks to pass.',
      'Trivy blocks HIGH/CRITICAL vulnerabilities and secret findings in web, API, and Redis images.',
      'Sanitized scanner reports are retained on the self-hosted runner for 7 days.',
      'Full job logs are available in the GitHub Actions run.',
      'This report excludes credentials, source excerpts, and raw scanner matches.', '',
    ].join('\n'),
  };
}

export async function sendReport(env, text, fetchImpl = fetch) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    throw new SafeReportError('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID Actions secret.');
  }
  const form = new FormData();
  form.set('chat_id', env.TELEGRAM_CHAT_ID);
  form.set('caption', text.split('\n').slice(0, 2).join('\n').slice(0, 1024));
  form.set('document', new Blob([text], { type: 'text/plain;charset=utf-8' }), 'staging-pipeline-report.txt');
  let response;
  try {
    response = await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendDocument`, {
      method: 'POST', body: form, signal: AbortSignal.timeout(30000),
    });
  } catch {
    // Fetch errors can include the token-bearing URL; never print the cause.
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
    throw new SafeReportError(`Telegram rejected the document (HTTP ${status}). Check bot token, chat ID, and bot group permissions.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const path = process.env.REPORT_PATH || '/reports/staging-pipeline-report.txt';
    if (process.argv.includes('--send-only')) {
      await sendReport(process.env, await readFile(path, 'utf8'));
      console.info('Telegram text report delivered.');
    } else {
      await writeFile(path, createReport(process.env).text, { mode: 0o600 });
      console.info('Pipeline text report generated.');
    }
  } catch (error) {
    console.error(error instanceof SafeReportError ? error.message : 'Pipeline report file could not be read or written.');
    process.exitCode = 1;
  }
}
