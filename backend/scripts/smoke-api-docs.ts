/** Exercises the complete app import and Swagger routes without starting workers or querying the DB. */
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { openApiDocument } from '../docs/openapi.js';
import { createApp } from '../app.js';

const app = createApp();
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve, reject) => {
  server.once('listening', resolve);
  server.once('error', reject);
});
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
try {
  const documentResponse = await fetch(`${base}/api-docs.json`);
  assert.equal(documentResponse.status, 200);
  const document = await documentResponse.json() as typeof openApiDocument;
  assert.equal(document.openapi, '3.0.3');
  assert.ok(document.paths['/employees/directory']?.get);
  assert.ok(document.paths['/auth/login']?.post);
  assert.equal(document.components.securitySchemes.bearerAuth.scheme, 'bearer');

  const uiResponse = await fetch(`${base}/api-docs`);
  assert.equal(uiResponse.status, 200);
  assert.ok(uiResponse.url.endsWith('/api-docs/'));
  assert.match(await uiResponse.text(), /swagger-ui/);

  for (const [asset, contentType] of [
    ['swagger-ui.css', /text\/css/],
    ['swagger-ui-bundle.js', /javascript/],
    ['swagger-ui-init.js', /javascript/],
  ] as const) {
    const response = await fetch(`${base}/api-docs/${asset}`);
    assert.equal(response.status, 200, asset);
    assert.match(response.headers.get('content-type') || '', contentType, asset);
    await response.arrayBuffer();
  }
  process.stdout.write('Swagger app startup, redirect, document and assets passed\n');
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
// Imported services keep maintenance timers alive; the smoke process has finished its checks.
process.exit(0);
