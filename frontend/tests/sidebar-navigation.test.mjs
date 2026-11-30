import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/components/layout/sidebar/navigation.ts', import.meta.url), 'utf8');
const footerSource = await readFile(new URL('../src/components/layout/sidebar/SidebarFooter.tsx', import.meta.url), 'utf8');
const topBarSource = await readFile(new URL('../src/components/layout/TopBar.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { isNavRouteActive } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const route = (pathname, search = '') => ({ pathname, search });

test('module links remain selected on detail pages and personal tabs', () => {
  assert.equal(isNavRouteActive('/employees', route('/employees/employee-1')), true);
  assert.equal(isNavRouteActive('/settings', route('/settings/preferences')), true);
  assert.equal(isNavRouteActive('/self-service', route('/self-service', '?tab=payslips')), true);
  assert.equal(isNavRouteActive('/leave', route('/leave-calendar')), false);
});

test('submenu tabs match query values regardless of order and extra filters', () => {
  assert.equal(isNavRouteActive('/attendance?tab=shifts', route('/attendance', '?branch=one&tab=shifts'), true), true);
  assert.equal(isNavRouteActive('/attendance?tab=shifts', route('/attendance', '?tab=working-hours'), true), false);
  assert.equal(isNavRouteActive('/attendance?tab=shifts', route('/attendance'), true), false);
});

test('the default submenu stays selected with filters but yields to an explicit tab', () => {
  assert.equal(isNavRouteActive('/attendance', route('/attendance', '?branch=one'), true), true);
  assert.equal(isNavRouteActive('/attendance', route('/attendance', '?tab=shifts'), true), false);
});

test('legacy outside-work links stay active on their create and request flows', () => {
  for (const pathname of ['/working-outside/create', '/working-outside/request']) {
    assert.equal(isNavRouteActive('/missions?tab=working-outside', route(pathname), true), true);
  }
  assert.equal(isNavRouteActive('/missions?tab=working-outside', route('/missions', '?tab=other'), true), false);
});

test('notifications remain in the top bar and are not duplicated in the sidebar', () => {
  assert.doesNotMatch(footerSource, /to=["']\/notifications["']/);
  assert.match(topBarSource, /<NotificationDropdown/);
  assert.match(topBarSource, /unreadCount=\{unreadCount\}/);
});

test('asset sidebar selects Register Asset for default links, old inventory links, and settings', () => {
  const register = '/assets?tab=assets&action=register';
  for (const search of ['', '?tab=assets', '?tab=categories', '?tab=settings', '?tab=assets&action=register']) {
    assert.equal(isNavRouteActive(register, route('/assets', search), true), true);
  }
  assert.equal(isNavRouteActive(register, route('/assets', '?view=approvals'), true), false);
  assert.equal(isNavRouteActive('/assets?tab=requests', route('/assets', '?view=approvals'), true), true);
});

test('asset action links highlight the individual workflow', () => {
  const assigning = route('/assets', '?action=assign&tab=assignments');
  assert.equal(isNavRouteActive('/assets?tab=assignments&action=assign', assigning, true), true);
  assert.equal(isNavRouteActive('/assets?tab=assignments&action=return', assigning, true), false);
  assert.equal(isNavRouteActive('/assets?tab=assignments', assigning, true), false);
});

test('settings opened from the asset register keeps the register selected', () => {
  const settings = route('/assets', '?tab=settings&from=register');
  assert.equal(isNavRouteActive('/assets?tab=assets&action=register', settings, true), true);
  assert.equal(isNavRouteActive('/assets?tab=assets', settings, true), false);
});

test('purchase and repair shortcuts highlight only their own sidebar link', () => {
  for (const action of ['purchase', 'repair']) {
    const request = route('/assets', `?tab=assets&action=${action}`);
    assert.equal(isNavRouteActive(`/assets?tab=assets&action=${action}`, request, true), true);
    assert.equal(isNavRouteActive('/assets?tab=assets&action=register', request, true), false);
  }
});
