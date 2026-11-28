import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/features/auth/hooks/usePermissions.ts', import.meta.url), 'utf8');
const role = { id: 7, name: 'Admin', category: 'admin', allowed_modules: ['employees'] };

function mountPermissions(roleResponses) {
  const states = [];
  const effects = [];
  let intervalCallback;
  let cursor = 0;
  const user = { id: 'user-1', email: 'user@example.com' };
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
    },
    useEffect(fn) { effects.push(fn); },
    useCallback(fn) { return fn; },
    useMemo(fn) { return fn(); },
  };
  const exports = {};
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  const originalConsoleError = console.error;
  globalThis.setInterval = fn => { intervalCallback = fn; return 1; };
  globalThis.clearInterval = () => {};
  console.error = () => {};
  try {
    new Function('require', 'exports', 'module', code)(specifier => {
      if (specifier === 'react') return react;
      if (specifier === '../context/AuthContext') return { useAuth: () => ({ user, loading: false }) };
      if (specifier === './permissions/bootstrapUtils') return { isBootstrapAdminEmail: () => false, bootstrapAdminRole: () => role };
      if (specifier === './permissions/roleUtils') return { toUserRole: data => data?.app_roles || null };
      if (specifier === '@/services/currentUserEmployee') {
        return { getCurrentUserEmployee: async () => ({ status: 'active' }), invalidateCurrentUserEmployeeCache: () => {} };
      }
      if (specifier === '@/shared/lib/apiClient') {
        return { api: { get: async () => {
          const response = roleResponses.shift();
          if (response instanceof Error) throw response;
          return response;
        } } };
      }
      return {};
    }, exports, { exports });
    cursor = 0;
    exports.usePermissions();
    effects.forEach(fn => fn());
    return {
      states,
      refresh: async () => { await intervalCallback(); },
      cleanup() {
        globalThis.setInterval = originalSetInterval;
        globalThis.clearInterval = originalClearInterval;
        console.error = originalConsoleError;
      },
    };
  } catch (error) {
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
    console.error = originalConsoleError;
    throw error;
  }
}

async function flush() {
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
}

test('a failed background role refresh keeps the last confirmed role', async () => {
  const h = mountPermissions([{ app_roles: role }, new Error('temporary network failure')]);
  try {
    await flush();
    assert.equal(h.states[0]?.id, role.id);
    await h.refresh();
    assert.equal(h.states[0]?.id, role.id);
    assert.equal(h.states[1], false);
  } finally {
    h.cleanup();
  }
});

test('role category resolution classifies Supervisors and Heads of Department/Division as line_manager', async () => {
  const cases = [
    { name: 'Head of Department', category: 'admin', expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'Head of Division', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'IT Supervisor', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'HOD', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'IT Manager', category: 'admin', expected: { category: 'admin', isLineManager: false, isAdmin: true, isChairperson: false } },
    { name: 'Chairperson', category: null, expected: { category: 'chairperson', isLineManager: false, isAdmin: false, isChairperson: true } },
    { name: 'Super Admin', category: 'super_admin', expected: { category: 'super_admin', isLineManager: false, isAdmin: true, isChairperson: false } },
    { name: 'Staff', category: 'employee', expected: { category: 'employee', isLineManager: false, isAdmin: false, isChairperson: false } },
  ];
  for (const item of cases) {
    const h = mountPermissions([{ app_roles: { id: 99, name: item.name, category: item.category, allowed_modules: ['it-management'] } }]);
    try {
      await flush();
      assert.equal(h.states[0]?.name, item.name);
      // getRoleCategory exported helper matches classification rules
      const exported = {};
      const transpiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ModuleKind.ES2022, esModuleInterop: true },
      }).outputText;
      new Function('require', 'exports', 'module', transpiled)(specifier => {
        if (specifier === 'react') return { useState: i => [i, () => {}], useEffect() {}, useCallback: f => f, useMemo: f => f() };
        if (specifier === '../context/AuthContext') return { useAuth: () => ({ user: null, loading: false }) };
        if (specifier === './permissions/bootstrapUtils') return { isBootstrapAdminEmail: () => false, bootstrapAdminRole: () => role };
        if (specifier === './permissions/roleUtils') return { toUserRole: data => data?.app_roles || null };
        if (specifier === '@/services/currentUserEmployee') return { getCurrentUserEmployee: async () => null, invalidateCurrentUserEmployeeCache: () => {} };
        if (specifier === '@/shared/lib/apiClient') return { api: { get: async () => null } };
        return {};
      }, exported, { exports: exported });
      const resolved = exported.getRoleCategory({ id: 99, name: item.name, category: item.category, allowed_modules: ['it-management'] });
      assert.equal(resolved, item.expected.category, item.name);
    } finally {
      h.cleanup();
    }
  }
});

test('a successful background refresh still revokes a removed role', async () => {
  const h = mountPermissions([{ app_roles: role }, null]);
  try {
    await flush();
    assert.equal(h.states[0]?.id, role.id);
    await h.refresh();
    assert.equal(h.states[0], null);
    assert.equal(h.states[1], false);
  } finally {
    h.cleanup();
  }
});

test('role category resolution classifies Supervisors and Heads of Department/Division as line_manager', async () => {
  const cases = [
    { name: 'Head of Department', category: 'admin', expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'Head of Division', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'IT Supervisor', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'HOD', category: null, expected: { category: 'line_manager', isLineManager: true, isAdmin: false, isChairperson: false } },
    { name: 'IT Manager', category: 'admin', expected: { category: 'admin', isLineManager: false, isAdmin: true, isChairperson: false } },
    { name: 'Chairperson', category: null, expected: { category: 'chairperson', isLineManager: false, isAdmin: false, isChairperson: true } },
    { name: 'Super Admin', category: 'super_admin', expected: { category: 'super_admin', isLineManager: false, isAdmin: true, isChairperson: false } },
    { name: 'Staff', category: 'employee', expected: { category: 'employee', isLineManager: false, isAdmin: false, isChairperson: false } },
  ];
  for (const item of cases) {
    const h = mountPermissions([{ app_roles: { id: 99, name: item.name, category: item.category, allowed_modules: ['it-management'] } }]);
    try {
      await flush();
      assert.equal(h.states[0]?.name, item.name);
      // getRoleCategory exported helper matches classification rules
      const exported = {};
      const transpiled = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ModuleKind.ES2022, esModuleInterop: true },
      }).outputText;
      new Function('require', 'exports', 'module', transpiled)(specifier => {
        if (specifier === 'react') return { useState: i => [i, () => {}], useEffect() {}, useCallback: f => f, useMemo: f => f() };
        if (specifier === '../context/AuthContext') return { useAuth: () => ({ user: null, loading: false }) };
        if (specifier === './permissions/bootstrapUtils') return { isBootstrapAdminEmail: () => false, bootstrapAdminRole: () => role };
        if (specifier === './permissions/roleUtils') return { toUserRole: data => data?.app_roles || null };
        if (specifier === '@/services/currentUserEmployee') return { getCurrentUserEmployee: async () => null, invalidateCurrentUserEmployeeCache: () => {} };
        if (specifier === '@/shared/lib/apiClient') return { api: { get: async () => null } };
        return {};
      }, exported, { exports: exported });
      const resolved = exported.getRoleCategory({ id: 99, name: item.name, category: item.category, allowed_modules: ['it-management'] });
      assert.equal(resolved, item.expected.category, item.name);
    } finally {
      h.cleanup();
    }
  }
});
