import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const baseURL = 'http://127.0.0.1:4334';
const employee = {
  id: 'leave-form-qa-employee',
  employee_code: 'QA001',
  email: 'admin@hrmops.com',
  first_name: 'QA',
  last_name: 'Admin',
  display_name: 'QA Admin',
  status: 'active',
  branch_id: 'leave-form-qa-branch',
  department: 'Human Resources',
  position: 'HR Administrator',
  role: 'HR Administrator',
  employment_type: 'Full Time',
};
let browser;
try {
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'leave-form-qa-token');
    localStorage.setItem('refresh_token', 'leave-form-qa-refresh');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', 'leave-form-qa-branch');
  });
  await page.route('**/api/**', async route => {
    const { pathname } = new URL(route.request().url());
    let data = [];
    if (pathname.endsWith('/auth/me')) data = { id: 'leave-form-qa-user', email: 'admin@hrmops.com', role: 'Super Admin' };
    else if (pathname.endsWith('/employees/me')) data = employee;
    else if (pathname.endsWith('/reference/branches')) data = [{ id: 'leave-form-qa-branch', name: 'QA Branch', status: 'active' }];
    else if (pathname.endsWith('/reference/my-role-branch')) data = { id: 'leave-form-qa-branch', name: 'QA Branch', status: 'active' };
    else if (pathname.endsWith('/reference/my-role')) data = { app_roles: { id: 'leave-form-qa-role', name: 'Super Admin', category: 'admin', is_admin: true, allowed_modules: ['leave', 'leave-calendar'] } };
    else if (pathname.endsWith('/leaves/team')) data = { employees: [employee], manager: null };
    else if (pathname.endsWith('/reference/leave-types/settings')) data = [{ id: 'annual', code: 'annual', name: 'Annual Leave', default_days: 18, is_active: true, is_unpaid: false }];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });

  await page.goto(`${baseURL}/leave`, { waitUntil: 'networkidle' });
  const leavesTrigger = page.getByRole('button', { name: 'Leaves', exact: true });
  await leavesTrigger.waitFor();

  async function openForm(action, title) {
    await leavesTrigger.click();
    const menu = page.getByRole('menu');
    await menu.waitFor();
    await menu.getByText(action, { exact: true }).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    await dialog.waitFor();
    return dialog;
  }

  async function selectEmployee(dialog) {
    const input = dialog.getByPlaceholder('Search...', { exact: true });
    await input.fill('QA');
    assert.equal(await input.evaluate(element => element === document.activeElement), true);
    await dialog.getByText('QA Admin', { exact: true }).last().click();
    console.log('EMPLOYEE_DEBUG', await input.evaluate(element => ({ value: element.value, focused: element === document.activeElement })), (await dialog.innerText()).slice(0, 1000));
    await input.evaluate(element => element.blur());
    await page.waitForFunction(() => document.querySelector('input[placeholder="Search..."]')?.value === 'QA Admin', undefined, { timeout: 2000 });
    assert.equal(await input.inputValue(), 'QA Admin');
  }

  const selfDialog = await openForm('Submit Leave Request', 'Submit Leave Request');
  const selfBounds = await selfDialog.boundingBox();
  assert.ok(selfBounds);
  assert.equal(Math.round(selfBounds.x), 72);
  assert.equal(Math.round(selfBounds.y), 80);
  assert.equal(Math.round(selfBounds.width), 1368);
  assert.equal(Math.round(selfBounds.height), 820);
  assert.equal(await selfDialog.locator('form').evaluate(element => getComputedStyle(element).overflowY), 'auto');
  assert.equal(await selfDialog.getByRole('heading', { name: 'EMPLOYEE INFO', exact: true }).count(), 1);
  assert.equal(await selfDialog.getByRole('heading', { name: 'LEAVE TYPE INFO', exact: true }).count(), 1);
  await page.screenshot({ path: '.tmp/leave-full-page-forms-desktop.png', fullPage: true });
  await page.keyboard.press('Escape');
  await selfDialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');

  const memberDialog = await openForm('Submit Leave Request for Member', 'Submit Leave Request for Member');
  await selectEmployee(memberDialog);
  await page.keyboard.press('Escape');
  await memberDialog.waitFor({ state: 'hidden' });

  const directDialog = await openForm('Create New Leave', 'Create Leave');
  await selectEmployee(directDialog);
  assert.equal(await directDialog.getByRole('button', { name: 'Save Leave', exact: true }).count(), 1);
  await page.keyboard.press('Escape');
  await directDialog.waitFor({ state: 'hidden' });

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileDialog = await openForm('Submit Leave Request for Member', 'Submit Leave Request for Member');
  const mobileBounds = await mobileDialog.boundingBox();
  assert.ok(mobileBounds);
  assert.equal(Math.round(mobileBounds.x), 0);
  assert.equal(Math.round(mobileBounds.y), 80);
  assert.equal(Math.round(mobileBounds.width), 390);
  assert.equal(Math.round(mobileBounds.height), 764);
  await selectEmployee(mobileDialog);
  await mobileDialog.getByRole('button', { name: 'Next', exact: true }).click();
  await mobileDialog.getByRole('heading', { name: 'LEAVE TYPE INFO', exact: true }).waitFor();
  const leaveType = mobileDialog.locator('select').first();
  await leaveType.selectOption('annual');
  assert.equal(await leaveType.inputValue(), 'annual');
  await mobileDialog.getByRole('button', { name: 'Back', exact: true }).click();
  await mobileDialog.getByRole('heading', { name: 'EMPLOYEE INFO', exact: true }).waitFor();
  assert.equal(await mobileDialog.getByPlaceholder('Search...', { exact: true }).inputValue(), 'QA Admin');
  await mobileDialog.getByRole('button', { name: 'Next', exact: true }).click();
  assert.equal(await leaveType.inputValue(), 'annual');
  await page.screenshot({ path: '.tmp/leave-full-page-forms-mobile.png', fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.keyboard.press('Escape');
  await mobileDialog.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log('PASS: All three Leave forms use the full-page Change Status shell; desktop/mobile geometry, employee selection, mobile step data retention, Escape cleanup, and overflow checks pass.');
} finally {
  await browser?.close();
}
