import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));

// Render the real presentation components with a controlled permission context.
// No API requests, stored credentials, or real attendance writes are involved.
function presentation(file, allowedModules = []) {
  const cache = new Map();
  const overrides = {
    '@/hooks/useUiText': { useUiText: () => (text) => text },
    '@/features/auth': { usePermissions: () => ({ can: (module) => allowedModules.includes(module) }) },
    '@/i18n/locale': { getUiLocale: () => 'en-US' },
  };
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename);
    const exports = {};
    cache.set(filename, exports);
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const resolve = (specifier) => {
      if (overrides[specifier]) return overrides[specifier];
      if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return require(specifier);
      const base = specifier.startsWith('@/') ? path.join(sourceRoot, specifier.slice(2)) : path.resolve(path.dirname(filename), specifier);
      const dependency = ['.tsx', '.ts', '/index.tsx', '/index.ts'].map((suffix) => base + suffix).find(existsSync);
      if (!dependency) throw new Error(`Cannot resolve ${specifier}`);
      return load(dependency);
    };
    new Function('require', 'exports', code)(resolve, exports);
    return exports;
  }
  return load(path.join(sourceRoot, file));
}

const { MobileAttendanceHeader } = presentation('features/self-service/components/MobileAttendanceHeader.tsx');
const header = (props) => renderToStaticMarkup(React.createElement(MobileAttendanceHeader, {
  isCheckedIn: false, isCheckedOut: false, onClockIn() {}, onClockOut() {}, ...props,
}));

test('attendance shows missing times honestly and the correct action for each shift state', () => {
  const idle = header({});
  assert.match(idle, /Not checked in/);
  assert.equal((idle.match(/—/g) || []).length, 2);
  assert.doesNotMatch(idle, /08:18|disabled=""/);
  const checkedIn = header({ isCheckedIn: true, clockInTime: '08:05:00' });
  assert.match(checkedIn, /08:05/);
  assert.match(checkedIn, />Check Out<\/button>/);
  assert.doesNotMatch(checkedIn, /disabled=""/);
  const complete = header({ isCheckedIn: true, isCheckedOut: true, clockInTime: '08:05:00', clockOutTime: '17:10:00' });
  assert.match(complete, /17:10/);
  assert.match(complete, /disabled=""/);
  assert.match(complete, /Shift Completed/);
});

test('loading and location verification disable attendance actions', () => {
  for (const state of [{ loading: true }, { processing: true }, { checkInStep: 'locating' }]) {
    const markup = header(state);
    assert.match(markup, /disabled=""/);
    assert.match(markup, /aria-busy="true"/);
  }
  assert.match(header({ loading: true }), /Loading\.\.\./);
});

test('shortcuts expose personal tabs and only permitted module destinations', () => {
  const renderShortcuts = (permissions) => {
    const { MobileQuickShortcutsCard } = presentation('features/self-service/components/MobileQuickShortcutsCard.tsx', permissions);
    return renderToStaticMarkup(React.createElement(MobileQuickShortcutsCard, { onNavigateTab() {}, onNavigatePath() {} }));
  };
  const personal = renderShortcuts([]);
  for (const label of ['My Attendance', 'My Payslips', 'Daily Report']) assert.ok(personal.includes(label));
  for (const label of ['Ask Leave', 'Announcement', 'Booking Room', 'Training']) assert.ok(!personal.includes(label));
  const leaveOnly = renderShortcuts(['leave']);
  assert.ok(leaveOnly.includes('Ask Leave'));
  assert.ok(!leaveOnly.includes('Booking Room'));
  const all = renderShortcuts(['leave', 'announcements', 'meeting-rooms', 'training']);
  for (const label of ['Ask Leave', 'Announcement', 'Booking Room', 'Training']) assert.ok(all.includes(label));
});

test('weekly attendance never invents present days when records are missing', () => {
  const { MobileWeeklyStatusCard } = presentation('features/self-service/components/MobileWeeklyStatusCard.tsx');
  const renderWeek = (isCheckedIn) => renderToStaticMarkup(React.createElement(MobileWeeklyStatusCard, { records: [], isCheckedIn, onViewCalendar() {} }));
  assert.doesNotMatch(renderWeek(false), /: Present/);
  assert.equal((renderWeek(false).match(/<li /g) || []).length, 7);
  assert.equal((renderWeek(true).match(/: Present/g) || []).length, 1);
  assert.match(renderWeek(false), /aria-current="date"/);
});
