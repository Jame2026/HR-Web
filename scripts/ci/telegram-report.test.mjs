import assert from 'node:assert/strict';
import test from 'node:test';
import { createReport, sendReport } from './telegram-report.mjs';

const ids = ['lint_test', 'code_audit', 'build', 'trivy', 'deploy'];
const env = {
  GITHUB_REPOSITORY: 'example/hrmsystem', GITHUB_SHA: 'abc123',
  GITHUB_RUN_ID: '123', GITHUB_REF_NAME: 'staging', GITHUB_RUN_ATTEMPT: '1',
  TELEGRAM_BOT_TOKEN: 'test-token', TELEGRAM_CHAT_ID: '-123',
};
const results = Object.fromEntries(ids.map((id) => [id, { result: 'success' }]));

test('reports all stages and excludes credentials', () => {
  const report = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(results) });
  assert.equal(report.overall, 'SUCCESS');
  assert.match(report.text, /Staging deployment: success/);
  assert.match(report.text, /example\/hrmsystem\/actions\/runs\/123/);
  assert.ok(!report.text.includes(env.TELEGRAM_BOT_TOKEN));
});

test('failed gates and skipped deployment never produce a success report', () => {
  const failed = { ...results, trivy: { result: 'failure' }, deploy: { result: 'skipped' } };
  const report = createReport({ ...env, PIPELINE_RESULTS: JSON.stringify(failed) });
  assert.equal(report.overall, 'FAILED');
  assert.match(report.text, /Trivy scan: failure/);
  assert.match(report.text, /Staging deployment: skipped/);
  assert.equal(createReport(env).overall, 'FAILED');
  assert.equal(createReport({ ...env, PIPELINE_RESULTS: '{"deploy":{"result":"cancelled"}}' }).overall, 'CANCELLED');
});

test('an advisory audit warning is visible without reporting a successful deployment as failed', () => {
  const findings = { ...results, code_audit: { result: 'failure' } };
  const report = createReport({ ...env, PIPELINE_AUDIT_ADVISORY: 'true', PIPELINE_RESULTS: JSON.stringify(findings) });
  assert.equal(report.overall, 'SUCCESS WITH AUDIT WARNING');
  assert.match(report.text, /Code audit: failure \(advisory\)/);
});

test('sends a text document using multipart form data', async () => {
  let called = false;
  await sendReport(env, 'pipeline result', async (url, options) => {
    called = true;
    assert.equal(url, 'https://api.telegram.org/bottest-token/sendDocument');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.get('chat_id'), '-123');
    const document = options.body.get('document');
    assert.equal(document.name, 'staging-pipeline-report.txt');
    assert.equal(await document.text(), 'pipeline result');
    assert.ok(options.signal instanceof AbortSignal);
    return { ok: true, json: async () => ({ ok: true }) };
  });
  assert.equal(called, true);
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
