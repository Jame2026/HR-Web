import assert from 'node:assert/strict';
import test from 'node:test';
import { routeParam } from '../../utils/route-param.js';
import { ValidationError } from '../../utils/http-error.js';

test('path parameters preserve valid IDs and tokens exactly', () => {
  for (const value of ['123', 'employee-id', 'opaque.token-value', ' padded ']) {
    assert.equal(routeParam(value), value);
  }
});

test('missing, empty, and repeated path parameters fail with a validation error', () => {
  for (const value of [undefined, null, '', '  ', [], ['id'], ['a', 'b'], 123, {}]) {
    assert.throws(() => routeParam(value), (error: unknown) =>
      error instanceof ValidationError && error.statusCode === 400);
  }
});
