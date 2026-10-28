import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCiMessage, createDeploymentMessage, createReport, getFailedStep, sendReport,
} from './telegram-report.mjs';

const env = {
  GITHUB_REPOSITORY: 'example/hrmsystem',
  GITHUB_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '123', GITHUB_RUN_NUMBER: '42',
  GITHUB_RUN_ATTEMPT: '2', GITHUB_REF_NAME: 'docker-compose',
  GITHUB_EVENT_NAME: 'push', GITHUB_ACTOR: 'octocat',
  GITHUB_SERVER_URL: 'https://github.com',
  COMMIT_MESSAGE: 'Fix authentication token expiration',
  TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_CHAT_ID: '-123',
};
const results = {
  clone: { result: 'success' }, test: { result: 'success' },
  build: { result: 'success' }, scan: { result: 'success' },
  deploy: { result: 'success' },
};

test('CI passed message has the requested fields and useful links', () => {
  const message = createCiMessage(env, 'success').text;
  assert.match(message, /🟢 CI Pipeline — Passed/);
  assert.match(message, /Repo: <code>example\/hrmsystem<\/code>/);
  assert.match(message, /Ref: <code>docker-compose \(aaaaaaa\)<\/code>/);
  assert.match(message, /Trigger: push by @octocat/);
  assert.match(message, /💬 Fix authentication token expiration/);
  assert.match(message, /Run #42/);
  assert.match(message, /Commit Diff/);
  assert.ok(!message.includes(env.TELEGRAM_BOT_TOKEN));
});

test('CI failure reports the exact failed step when GitHub supplies it', () => {
  const failed = { ...results, build: { result: 'failure' },
    scan: { result: 'skipped' }, deploy: { result: 'skipped' } };
  const message = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(failed) }, {
    failedStep: 'Package staging data services for first-time setup',
    logsUrl: 'https://github.com/example/hrmsystem/actions/runs/123/job/456',
  });
  assert.equal(message.overall, 'FAILED');
  assert.match(message.text, /🔴 CI Pipeline — Failed/);
  assert.match(message.text, /Failed Step: Package staging data services for first-time setup/);
  assert.match(message.text, /View Failure Logs/);
  assert.doesNotMatch(message.text, /Deployment Complete/);
  const fallback = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(failed) });
  assert.match(fallback.text, /Failed Step: Build/);
});

test('deployment completion includes real duration and readiness link', () => {
  const message = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(results),
    DEPLOY_DURATION_SECONDS: '134', RELEASE_VERSION: 'v1.1.1',
    PUBLIC_FRONTEND_URL: 'https://staging.example.test/' });
  assert.equal(message.overall, 'SUCCESS');
  assert.match(message.text, /🚀 Deployment Complete/);
  assert.match(message.text, /Service: HRM System/);
  assert.match(message.text, /Environment: staging/);
  assert.match(message.text, /Version: <code>v1\.1\.1<\/code>/);
  assert.match(message.text, /Operator: @octocat/);
  assert.match(message.text, /Duration: 2m 14s/);
  assert.match(message.text, /https:\/\/staging\.example\.test\/api\/v1\/health\/ready/);
  assert.match(message.text, /Commit Diff/);
});

test('deployment failures do not claim the release is healthy', () => {
  const failed = { ...results, deploy: { result: 'failure' } };
  const message = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(failed),
    PUBLIC_FRONTEND_URL: 'https://staging.example.test' });
  assert.equal(message.overall, 'FAILED');
  assert.match(message.text, /🔴 Deployment Failed/);
  assert.doesNotMatch(message.text, /Health Check/);
});

test('HTML is escaped and unverified health URLs are not linked', () => {
  const message = createCiMessage({ ...env, COMMIT_MESSAGE: '<b>break & build</b>',
    GITHUB_ACTOR: 'a<b' }, 'success').text;
  assert.match(message, /&lt;b&gt;break &amp; build&lt;\/b&gt;/);
  assert.match(message, /@a&lt;b/);
  const deployment = createDeploymentMessage({ ...env,
    PUBLIC_FRONTEND_URL: 'javascript:alert(1)' }, 'success').text;
  assert.doesNotMatch(deployment, /Health Check/);
});

test('failed step lookup uses read-only GitHub job data and fails safely', async () => {
  const withToken = { ...env, GITHUB_TOKEN: 'github-test-token' };
  const details = await getFailedStep(withToken, async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/example/hrmsystem/actions/runs/123/attempts/2/jobs?per_page=100');
    assert.equal(options.headers.Authorization, 'Bearer github-test-token');
    return { ok: true, json: async () => ({ jobs: [{ conclusion: 'failure',
      html_url: 'https://github.com/example/hrmsystem/actions/runs/123/job/456',
      steps: [{ name: 'Run integration tests', conclusion: 'failure' }] }] }) };
  });
  assert.equal(details.failedStep, 'Run integration tests');
  assert.match(details.logsUrl, /job\/456/);
  assert.deepEqual(await getFailedStep(withToken, async () => { throw new Error('token leaked'); }), {});
  assert.deepEqual(await getFailedStep(env), {});
});

test('sends formatted text through Telegram sendMessage', async () => {
  await sendReport(env, '<b>CI passed</b>', async (url, options) => {
    assert.equal(url, 'https://api.telegram.org/bottest-token/sendMessage');
    assert.equal(options.method, 'POST');
    const payload = JSON.parse(options.body);
    assert.equal(payload.chat_id, '-123');
    assert.equal(payload.text, '<b>CI passed</b>');
    assert.equal(payload.parse_mode, 'HTML');
    assert.deepEqual(payload.link_preview_options, { is_disabled: true });
    assert.ok(options.signal instanceof AbortSignal);
    return { ok: true, json: async () => ({ ok: true }) };
  });
});

test('rejects missing credentials, API errors, and transport errors', async () => {
  await assert.rejects(sendReport({}, 'report', () => assert.fail('must not contact Telegram')),
    /Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID/);
  await assert.rejects(sendReport(env, 'report', async () => ({ ok: false, status: 403, json: async () => ({ ok: false }) })),
    /HTTP 403/);
  await assert.rejects(sendReport(env, 'report', async () => ({ ok: true, json: async () => ({ ok: false }) })));
  await assert.rejects(sendReport(env, 'report', async () => { throw new Error(`request to ${env.TELEGRAM_BOT_TOKEN} failed`); }),
    (error) => error.message.includes('connection failed') && !error.message.includes(env.TELEGRAM_BOT_TOKEN));
});
