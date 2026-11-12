import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const express = require('express');
const records = new WeakMap<object, any[]>();
const originalRouter = express.Router;
const methods = ['use', 'all', 'get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
function instrument(target: any) {
  const entries: any[] = [];
  records.set(target, entries);
  for (const method of methods) {
    const original = target[method];
    target[method] = function (...args: any[]) {
      // app.get(name) reads configuration, not a route.
      if (method !== 'get' || args.length > 1) entries.push({ method, args });
      return original.apply(this, args);
    };
  }
  return target;
}
express.Router = new Proxy(originalRouter, { apply(target, receiver, args) { return instrument(Reflect.apply(target, receiver, args)); } });
const originalUse = express.application.use;
express.application.use = function (...args: any[]) {
  if (!records.has(this)) records.set(this, []);
  records.get(this)!.push({ method: 'use', args });
  return originalUse.apply(this, args);
};
const { createApp } = await import('../app.js');
const { openApiDocument } = await import('../docs/openapi.js');
const app = createApp();
function describe(target: object): any[] {
  return (records.get(target) || []).map(({ method, args }) => ({ method, args: args.flat(Infinity).map((arg: any) => {
    if (typeof arg === 'string') return { path: arg };
    if (arg instanceof RegExp) return { pattern: String(arg) };
    if (records.has(arg)) return { router: describe(arg) };
    return { middleware: arg?.name || '<anonymous>' };
  }) }));
}
const output = process.argv[2];
if (!output) throw Error('Provide output filename');
writeFileSync(output, JSON.stringify({ registrations: describe(app), openapi: openApiDocument }, null, 2));
console.log(`Captured ordered application/router registrations and OpenAPI contracts in ${output}`);
// Imported cache infrastructure owns a maintenance interval; this read-only CLI is finished.
process.exit(0);
