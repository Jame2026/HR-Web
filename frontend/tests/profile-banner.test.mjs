import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/features/self-service/components/ProfileBanner.tsx', import.meta.url), 'utf8');
const employeeGridSource = readFileSync(new URL('../src/features/employees-hr/employees/components/EmployeesGridView.tsx', import.meta.url), 'utf8');
const profileCss = readFileSync(new URL('../src/styles/self-service-profile.css', import.meta.url), 'utf8');
const buttons = [];
const exports = {};
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
new Function('require', 'exports', code)(specifier => {
  if (specifier === '@/hooks/useUiText') return { useUiText: () => text => text };
  if (specifier === '@/i18n/locale') return { getUiLocale: () => 'en-US' };
  if (specifier === '@/shared/components/ui/button') return { Button: ({ variant, ...props }) => { buttons.push(props); return React.createElement('button', props); } };
  return require(specifier);
}, exports);
const employee = { first_name: 'Example', last_name: 'Employee', role: 'Developer', department: 'Technology', email: 'employee@example.test', phone: '012345678', branches: { name: 'Example Company' }, work_locations: { name: 'Office' }, join_date: '2026-08-01', status: 'active' };
function render(props = {}) {
  buttons.length = 0;
  return renderToStaticMarkup(React.createElement(exports.ProfileBanner, { employee, managerName: 'Line Supervisor', onClockIn() {}, onClockOut() {}, ...props }));
}

test('the compact summary keeps the supervisor beneath position and the idle action works', () => {
  let calls = 0;
  const html = render({ onClockIn() { calls++; } });
  assert.ok(html.indexOf('Developer') < html.indexOf('Line Supervisor'));
  assert.ok(html.indexOf('Line Supervisor') < html.indexOf('Technology'));
  assert.doesNotMatch(html, />Active</);
  assert.equal((html.match(/—/g) || []).length, 2);
  assert.match(html, /Check In Now/);
  buttons[0].onClick();
  assert.equal(calls, 1);
});

test('working and completed states show real punch times and the correct action', () => {
  let calls = 0;
  const working = render({ todayAttendance: { clock_in: '10:19:00' }, onClockOut() { calls++; } });
  assert.match(working, /10:19/);
  assert.match(working, /Check Out Now/);
  buttons[0].onClick();
  assert.equal(calls, 1);
  const complete = render({ todayAttendance: { clock_in: '10:19:00', clock_out: '11:22:00' } });
  assert.match(complete, /11:22/);
  assert.match(complete, /role="status"[^>]*bg-emerald-50/);
  assert.match(complete, /Shift Completed/);
  assert.equal(buttons.length, 0, 'completed shifts are a status, not an enabled attendance action');
});

test('loading and processing disable actions while inline reason content stays beneath the button', () => {
  for (const state of [{ loading: true }, { processing: true }]) {
    render(state);
    assert.equal(buttons[0].disabled, true);
    assert.equal(buttons[0]['aria-busy'], true);
  }
  const html = render({ reasonForm: React.createElement('form', null, 'Late check-in reason') });
  const titleIdx = html.indexOf("Today&#x27;s Attendance") !== -1 ? html.indexOf("Today&#x27;s Attendance") : html.indexOf("Today's Attendance");
  const buttonIdx = html.indexOf('Check In Now');
  const reasonIdx = html.indexOf('Late check-in reason');
  const punchGridIdx = html.indexOf('Check In</dt>');

  assert.ok(titleIdx !== -1 && titleIdx < buttonIdx, 'Button must be beneath Today attendance header');
  assert.ok(buttonIdx < reasonIdx, 'Reason form must be beneath check-in button');
  assert.ok(reasonIdx < punchGridIdx, 'Punch times must be beneath reason form');
  assert.doesNotMatch(html, /<hr/i, 'No <hr> should be rendered in profile banner');
  assert.equal(buttons[0]['aria-expanded'], true);
});

test('the profile layout fills its current container and responds to container width', () => {
  assert.match(profileCss, /\.self-service-profile\s*\{[^}]*container-type:\s*inline-size;[^}]*inline-size:\s*100%;/s);
  assert.match(profileCss, /@container\s*\(min-width:\s*30rem\)/);
  assert.match(profileCss, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*minmax\(0,\s*1\.6fr\);/);
  assert.doesNotMatch(profileCss, /inline-size:\s*fit-content/);
  assert.doesNotMatch(profileCss, /self-service-profile-attendance::before/);
  assert.doesNotMatch(source, /<hr/);
  assert.doesNotMatch(source, /rounded-\[12px\]/);
});

test('the self-service summary shares employee-card text roles', () => {
  for (const role of ['ui-text-title', 'ui-text-secondary', 'ui-text-body', 'ui-text-emphasis', 'ui-text-caption', 'ui-text-badge']) {
    assert.match(source, new RegExp(`className="[^"]*${role}`));
    assert.match(employeeGridSource, new RegExp(`className="[^"]*${role}`));
  }
  assert.match(source, /className="ui-text-emphasis[^\n]*"[^>]*>\s*<i[^>]*ri-building-2-line/s);
  assert.doesNotMatch(source, /ui-text-emphasis[^\n]*border-t/);
});
