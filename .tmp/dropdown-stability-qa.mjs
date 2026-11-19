import { chromium, expect as baseExpect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const expect = baseExpect.configure({ timeout: 15000 });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const today = new Date().toLocaleDateString('en-CA');
const employee = { id: '00000000-0000-4000-8000-000000000002', first_name: 'Alex', last_name: 'Example', employee_code: 'QA002', biometric_user_id: '2', status: 'active', employment_status: 'active', role: 'Staff', department: 'QA', branch_id: 'qa-branch', branches: { id: 'qa-branch', name: 'QA Office' } };
const me = { ...employee, id: '00000000-0000-4000-8000-000000000001', user_id: 'qa-user', email: 'qa@example.test' };
const movement = { id: 'qa-movement', employee_id: employee.id, movement_type: 'promote', title: 'QA Promotion', effective_date: today, previous_values: {}, new_values: {}, employees: employee };
const exit = { id: 'qa-exit', employee_id: employee.id, exit_type: 'resignation', last_working_day: today, status: 'active', created_at: `${today}T09:00:00Z`, employees: employee };
const leave = { id: 'qa-leave', employee_id: employee.id, leave_type: 'annual', start_date: today, end_date: today, days: 1, status: 'pending', reason: 'Fictional QA leave', created_at: `${today}T09:00:00Z` };
const complaint = { id: 'qa-complaint', employee_id: employee.id, entry_date: today, subject: 'QA suggestion', target_to: 'HR', details: 'Fictional feedback', status: 'pending', show_identity: true, employees: employee, branches: employee.branches };
const record = { id: '10000000-0000-4000-8000-000000000002', employee_id: employee.id, employees: employee, date: today, clock_in: '08:00', clock_out: '17:00', status: 'ontime', hours_worked: 8 };
const results = [];
const modes = process.env.QA_MODE ? [process.env.QA_MODE] : ['desktop', 'desktop-dark', 'mobile', 'mobile-dark-reduced'];
const routes = ['/employees', '/change-statuses', '/exit', '/leave', '/attendance', '/complaints'];
try {
  for (const mode of modes) {
    const mobile = mode.includes('mobile');
    const dark = mode.includes('dark');
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: mode.includes('reduced') ? 'reduce' : 'no-preference' });
    const calls = [];
    await context.addInitScript(({ dark }) => {
      localStorage.setItem('access_token', 'qa-fixture');
      localStorage.setItem('refresh_token', 'qa-fixture');
      localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
      localStorage.setItem('i18nextLng', 'en');
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    }, { dark });
    await context.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
      calls.push(path);
      let data = [];
      if (path === '/auth/me') data = { id: 'qa-user', email: 'qa@example.test', role: 'Super Admin' };
      else if (path === '/reference/my-role') data = { app_roles: { id: 'qa-role', name: 'Super Admin', category: 'admin', is_admin: true, allowed_modules: ['employees', 'attendance', 'shifts', 'settings', 'leave', 'movements', 'exit', 'complaints', 'self-service'] } };
      else if (path === '/employees/me') data = me;
      else if (path === '/employees/directory' || path === '/employees/approval-options') data = [employee, me];
      else if (path === '/reference/my-role-branch') data = employee.branches;
      else if (path === '/reference/branches') data = [employee.branches];
      else if (path === '/employees/directory-metadata') data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
      else if (path === '/announcements/urgent') data = { announcements: [], acceptedIds: [] };
      else if (path === '/hr/movements') data = [movement];
      else if (path === '/hr/exits') data = [exit];
      else if (path === '/hr/complaints') data = [complaint];
      else if (path === '/leaves/team') data = { employees: [employee, me], manager: null };
      else if (path === '/leaves') data = [leave, { ...leave, id: 'qa-leave-unselected', reason: 'Unselected QA request' }];
      else if (path === '/reference/leave-hr-reviewers') data = null;
      else if (path === '/attendance/employees-with-records') data = { employees: [employee, me], recordEmployees: [employee], records: [record] };
      else if (path.startsWith('/attendance/settings/')) data = { value: null };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    const page = await context.newPage();
    const errors = [];
    const consoleErrors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    async function measure(trigger, kind, action, label) {
      await trigger.scrollIntoViewIfNeeded();
      await trigger.evaluate((b, kind) => {
        document.querySelectorAll('[data-qa-trigger]').forEach(e => e.removeAttribute('data-qa-trigger'));
        b.dataset.qaTrigger = kind;
      }, kind);
      await page.evaluate(({ kind }) => {
        const trigger = document.querySelector('[data-qa-trigger]');
        const rect = element => {
          if (!element || getComputedStyle(element).visibility === 'hidden' || element.getClientRects().length === 0) return null;
          const { x, y, width, height } = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return { x, y, width, height, opacity: style.opacity, transform: style.transform, animation: style.animationName, border: style.borderWidth };
        };
        const panel = () => kind === 'radix' ? document.querySelector('[role="menu"]') : kind === 'custom' ? trigger.parentElement.querySelector('div.absolute') : null;
        window.qaSamples = [];
        window.qaBefore = rect(trigger);
        window.qaDone = new Promise(resolve => {
          const start = performance.now();
          const sample = () => {
            window.qaSamples.push({ trigger: rect(trigger), panel: rect(panel()) });
            if (performance.now() - start < 420) requestAnimationFrame(sample); else resolve();
          };
          requestAnimationFrame(sample);
        });
      }, { kind });
      await action();
      const { before, samples } = await page.evaluate(async () => { await window.qaDone; return { before: window.qaBefore, samples: window.qaSamples }; });
      for (const sample of samples) {
        for (const key of ['x', 'y', 'width', 'height']) expect(Math.abs(sample.trigger[key] - before[key]), `${mode} ${label} trigger ${key}`).toBeLessThanOrEqual(0.5);
        if (sample.panel) {
          expect(sample.panel.opacity, `${label} opacity`).toBe('1');
          expect(sample.panel.transform, `${label} transform`).toBe('none');
          expect(sample.panel.animation, `${label} animation`).toBe('none');
        }
      }
      const panels = samples.map(s => s.panel).filter(Boolean);
      if (kind !== 'filter' && /(?:open|reopen)$/.test(label)) expect(panels.length, `${label} visible samples`).toBeGreaterThan(0);
      if (panels.length) for (const panel of panels) for (const key of ['width', 'height']) expect(Math.abs(panel[key] - panels[0][key]), `${label} panel ${key}`).toBeLessThanOrEqual(0.5);
      results.push({ mode, label, samples: samples.length, width: before.width, visiblePanelSamples: panels.length });
    }
    for (const route of routes) {
      await page.goto(`http://127.0.0.1:5180${route}`);
      await expect(page.locator('#main-content')).toBeVisible();
      if (route === '/leave') {
        const team = page.locator('main button').filter({ hasText: /^All Team Requests/ });
        await team.waitFor();
        await team.click();
      }
      const exportButton = page.locator('main button[aria-haspopup="menu"]').filter({ hasText: /^Export$/ }).first();
      await expect(exportButton).toBeEnabled({ timeout: 45000 });
      await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
      await measure(exportButton, 'custom', () => exportButton.click(), `${route} export open`);
      await expect(exportButton).toHaveAttribute('aria-expanded', 'true');
      await measure(exportButton, 'custom', () => exportButton.click(), `${route} export close`);
      await measure(exportButton, 'custom', () => exportButton.click(), `${route} export reopen`);
      await page.locator('main h1').first().click();
      await expect(exportButton).toHaveAttribute('aria-expanded', 'false');
      const headers = page.locator('main header button[aria-haspopup="menu"]');
      for (let i = 0; i < await headers.count(); i++) {
        const button = headers.nth(i);
        await measure(button, 'radix', () => button.click(), `${route} header ${i} open`);
        await expect(page.getByRole('menu')).toBeVisible();
        await measure(button, 'radix', () => page.keyboard.press('Escape'), `${route} header ${i} close`);
        await expect(button).toBeFocused();
        await button.press('ArrowDown');
        await expect(page.getByRole('menuitem').first()).toBeFocused();
        await page.keyboard.press('Escape');
      }
      const filters = page.locator('main button[aria-controls][aria-expanded]').filter({ hasText: /^Filters/ });
      if (await filters.count()) {
        const button = filters.first();
        await measure(button, 'filter', () => button.click(), `${route} filters open`);
        await measure(button, 'filter', () => button.click(), `${route} filters close`);
      }
      let row;
      if (route === '/employees') row = page.locator('main button[aria-label^="Actions for"]').first();
      if (route === '/change-statuses' || route === '/exit') row = page.locator('main tbody tr').filter({ hasText: 'Example' }).first().locator('td:last-child > button');
      if (route === '/leave') row = page.locator('main button[title="Actions"]').first();
      if (row && await row.count() && await row.isVisible()) {
        await measure(row, route === '/employees' ? 'radix' : 'custom', () => row.click(), `${route} row open`);
        await measure(row, route === '/employees' ? 'radix' : 'custom', () => route === '/employees' ? page.keyboard.press('Escape') : row.click(), `${route} row close`);
      }
      if (route === '/employees' || route === '/leave') {
        await exportButton.scrollIntoViewIfNeeded();
        await exportButton.click();
        await page.screenshot({ path: `.tmp/dropdown-${mode}-${route.slice(1)}.png`, animations: 'disabled', fullPage: true });
        await exportButton.click();
      }
      if (mode === 'desktop') {
        let selected;
        if (route === '/leave') {
          selected = page.locator('main tbody input[type="checkbox"]').first();
          await selected.check();
          await expect(page.locator('main button[title="Export 1 leave records"]')).toHaveText(/Export \(1\)/);
        }
        const activeExport = page.locator('main button[aria-haspopup="menu"]').filter({ hasText: /^Export(?: \(1\))?$/ }).first();
        await activeExport.click();
        const downloadPromise = page.waitForEvent('download');
        await page.locator('main button').filter({ hasText: /Excel/ }).last().click();
        const download = await downloadPromise;
        expect(await download.failure()).toBeNull();
        expect(download.suggestedFilename()).toMatch(/\.xlsx$/);
        if (selected) await selected.uncheck();
        await expect(exportButton).toBeVisible();
        if (route === '/employees' || route === '/leave') {
          const search = page.locator('main input[placeholder^="Search"]').first();
          await search.fill('NoMatchingFixtureXYZ');
          await expect(exportButton).toBeDisabled();
          await expect(exportButton).toHaveAttribute('aria-expanded', 'false');
          await search.fill('');
          await expect(exportButton).toBeEnabled();
        }
        console.log('PASS', route, 'Excel download and applicable selected/empty states');
      }
      if (route === '/attendance') {
        await page.goto('http://127.0.0.1:5180/attendance?view=time-requests');
        await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
        const timeFilters = page.locator('button[aria-controls="time-request-filters"]');
        await expect(timeFilters).toBeVisible();
        await measure(timeFilters, 'filter', () => timeFilters.click(), 'time requests filters open');
        await measure(timeFilters, 'filter', () => timeFilters.click(), 'time requests filters close');
      }
      if (route === '/employees') {
        const settings = page.locator('main header button[aria-haspopup="menu"]');
        await settings.click();
        const link = page.getByRole('menuitem').first();
        const destination = await link.getAttribute('href');
        expect(destination).toBeTruthy();
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${destination}$`));
        await expect(page.getByRole('menu')).toHaveCount(0);
      }
      console.log('PASS', mode, route);
    }
    expect(errors, `${mode} page errors`).toEqual([]);
    expect(consoleErrors, `${mode} console errors`).toEqual([]);
    console.log('PASS', mode, 'console clean', 'API calls', calls.length);
    await context.close();
  }
} finally {
  writeFileSync('.tmp/dropdown-stability-results.json', JSON.stringify(results, null, 2));
  await browser.close();
}
console.log('PASS total measured transitions:', results.length);
