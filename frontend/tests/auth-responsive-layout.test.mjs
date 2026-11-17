import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const layout = read('src/features/auth/components/AuthPageLayout.tsx');
const login = read('src/features/auth/pages/login.tsx');
const forgot = read('src/features/auth/pages/forgot-password.tsx');
const reset = read('src/features/auth/pages/reset-password.tsx');
const otp = read('src/features/auth/components/OtpVerificationForm.tsx');

test('all auth routes use the shared dynamic no-scroll viewport', () => {
  assert.match(layout, /h-dvh/);
  assert.match(layout, /overflow-hidden/);
  assert.doesNotMatch(layout, /min-h-screen/);
  for (const page of [login, forgot, reset]) assert.match(page, /<AuthPageLayout/);
  assert.doesNotMatch(login, /fitViewport/);
});

test('auth card dynamically refits content and mobile keyboard viewport changes', () => {
  assert.match(layout, /new ResizeObserver\(fitCard\)/);
  assert.match(layout, /availableHeight \/ cardHeight/);
  assert.match(layout, /Math.min\(1,/);
  assert.match(layout, /visualViewport\?\.addEventListener\("resize", fitCard\)/);
  assert.match(layout, /observer.observe\(card\)/);
  assert.match(layout, /transform: `scale\(\$\{scale\}\)`/);
});

test('OTP controls fit narrow screens as six equal columns', () => {
  assert.match(otp, /grid grid-cols-6/);
  assert.match(otp, /w-full min-w-0/);
  assert.doesNotMatch(otp, /w-9 rounded-md/);
});
