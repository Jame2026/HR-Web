import { randomUUID } from 'node:crypto';

// Run inside the API container against its configured development object store.
if (process.env.SMOKE_ALLOW_OBJECT_WRITE !== '1' || !process.env.S3_ENDPOINT) {
  throw new Error('Set SMOKE_ALLOW_OBJECT_WRITE=1 and S3_ENDPOINT for a disposable development object store');
}
process.env.S3_PUBLIC_ENDPOINT = process.env.S3_ENDPOINT;
const { storageService } = await import('../shared/storage/storage.service.js');
const key = `smoke-conditional-upload/${randomUUID()}.txt`;
let failures = 0;
function check(label: string, passed: boolean) {
  if (passed) console.log(`ok - ${label}`);
  else { failures++; console.error(`FAIL - ${label}`); }
}
try {
  const { uploadUrl } = await storageService.createUploadUrl(key, 'text/plain');
  const signedHeaders = new URL(uploadUrl).searchParams.get('X-Amz-SignedHeaders')?.toLowerCase().split(';') || [];
  check('conditional header is signed', signedHeaders.includes('if-none-match'));
  const preflight = await fetch(uploadUrl, { method: 'OPTIONS', headers: {
    Origin: 'http://localhost:3002', 'Access-Control-Request-Method': 'PUT',
    'Access-Control-Request-Headers': 'content-type,if-none-match',
  } });
  const allowed = preflight.headers.get('access-control-allow-headers')?.toLowerCase() || '';
  const origin = preflight.headers.get('access-control-allow-origin');
  check('browser CORS permits conditional upload', preflight.ok && (allowed.includes('if-none-match') || allowed.includes('*')) && (origin === '*' || origin === 'http://localhost:3002'));
  const omitted = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: 'missing condition' });
  check('conditional header cannot be omitted', !omitted.ok);
  const first = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain', 'If-None-Match': '*' }, body: 'original' });
  check('new object uploads successfully', first.ok);
  const replay = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain', 'If-None-Match': '*' }, body: 'replacement' });
  check('replayed upload cannot overwrite object', !replay.ok);
  const { downloadUrl } = await storageService.createDownloadUrl(key);
  const downloaded = await fetch(downloadUrl);
  check('original content remains intact', downloaded.ok && await downloaded.text() === 'original');
} finally {
  await storageService.deleteObject(key);
}
if (failures) process.exitCode = 1;
