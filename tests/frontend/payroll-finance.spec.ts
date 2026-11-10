import { expect, test, type Page } from '@playwright/test';

const branch = { id: 'branch-finance-e2e', name: 'Finance E2E Branch', status: 'active' };
const employee = {
  id: 'employee-finance-e2e', first_name: 'Finance', last_name: 'Tester', email: 'admin@hrmops.com',
  status: 'active', branch_id: branch.id, branches: branch, department: 'Operations', role: 'Staff',
};
const month = new Date().toISOString().slice(0, 7);
const payroll = {
  id: 'payroll-e2e', employee_id: employee.id, branch_id: branch.id, month,
  base_salary: 1000, bonus: 100, deductions: 50, net_pay: 1050, status: 'paid', employees: employee,
};
const plan = {
  id: 'plan-finance-e2e', name: 'Architecture Health Plan', type: 'health', provider: 'E2E Insurance',
  status: 'active', description: 'Migration fixture', coverage_amount: 5000, employee_contribution: 25,
};

async function mockSession(page: Page, restricted = false) {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript((branchId) => {
    localStorage.setItem('access_token', 'playwright-finance-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', branchId);
  }, branch.id);
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.pathname + url.search);
    const email = restricted ? 'employee@example.test' : employee.email;
    let data: unknown = [];
    if (url.pathname.endsWith('/auth/me')) data = { id: 'user-finance-e2e', email, role: restricted ? 'Employee' : 'Super Admin' };
    else if (url.pathname.endsWith('/employees/me')) data = { ...employee, email };
    else if (url.pathname.endsWith('/reference/my-role')) data = {
      app_roles: { id: 'role-finance-e2e', name: 'Employee', category: 'employee', is_admin: false, allowed_modules: ['self-service'] },
    };
    else if (url.pathname.endsWith('/reference/my-role-branch')) data = branch;
    else if (url.pathname.endsWith('/reference/branches')) data = [branch];
    else if (url.pathname.endsWith('/employees/directory')) data = [employee];
    else if (url.pathname.endsWith('/payroll/records')) data = [payroll];
    else if (url.pathname.endsWith('/finance/expenses')) data = [{
      id: 'expense-e2e', branch_id: branch.id, category: 'Software', amount: 125,
      date: `${month}-01`, status: 'pending', description: 'Architecture expense', submitted_by: 'E2E Admin',
    }];
    else if (url.pathname.endsWith('/benefits/plans')) data = [plan];
    else if (url.pathname.endsWith('/benefits/enrollments')) data = [{
      id: 'enrollment-e2e', employee_id: employee.id, plan_id: plan.id, status: 'enrolled',
      created_at: `${month}-01T00:00:00.000Z`, employees: employee, benefit_plans: plan,
    }];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await page.route('**/*.supabase.co/**', (route) => route.abort());
  return { requests, errors };
}

for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('financial destinations retain their routes and load without JavaScript errors', async ({ page }) => {
      test.setTimeout(60_000);
      const { requests, errors } = await mockSession(page);
      for (const [path, heading] of [
        ['/payroll-module', 'Payroll Management'], ['/payroll-approval', 'Payroll Approval Queue'],
        ['/finance', 'Finance & Expense Management'], ['/benefits', 'Employee Benefits Hub'],
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: new RegExp(heading, 'i') })).toBeVisible();
        if (path === '/payroll-module') {
          const name = page.locator('main').getByText('Tester Finance', { exact: true }).first();
          await expect(name).toBeVisible();
          const search = page.getByPlaceholder('Search employee, role, or month...');
          await search.fill('does-not-match');
          await expect(name).toHaveCount(0);
          await search.fill('');
          await expect(name).toBeVisible();
        }
        if (path === '/finance') {
          const description = page.getByText('Architecture expense', { exact: true }).first();
          await expect(description).toBeVisible();
          await page.getByPlaceholder('Search category, desc, user...').fill('does-not-match');
          await expect(description).toHaveCount(0);
        }
      }
      await expect(page.getByText(plan.name).first()).toBeVisible();
      await page.getByRole('button', { name: /Employee Enrollment Roster/ }).click();
      await expect(page.getByRole('link', { name: 'Tester Finance', exact: true })).toBeVisible();
      expect(requests.some((url) => url.startsWith('/api/v1/payroll/runs'))).toBe(true);
      expect(requests.some((url) => url.startsWith('/api/v1/payroll/approvals'))).toBe(true);
      expect(errors).toEqual([]);
    });

    test('Self-Service public widgets retain own-employee API filters and financial values', async ({ page }) => {
      const { requests, errors } = await mockSession(page, true);
      await page.goto('/self-service?tab=payslips');
      await expect(page.getByRole('heading', { name: new RegExp(`Payslip.*${month}`) })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Net Pay', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('$1,050', { exact: true }).first()).toBeVisible();
      expect(requests.some((url) => url.startsWith('/api/v1/payroll/records?') && url.includes(`employee_id=${employee.id}`))).toBe(true);
      await page.goto('/self-service?tab=benefits');
      await expect(page.getByText(plan.name).first()).toBeVisible();
      await expect(page.getByText('$25/mo', { exact: true }).first()).toBeVisible();
      expect(requests.some((url) => url.startsWith('/api/v1/benefits/enrollments?') && url.includes(`employee_id=${employee.id}`))).toBe(true);
      expect(errors).toEqual([]);
    });

    test('employee without financial module access is denied all four direct routes', async ({ page }) => {
      const { requests } = await mockSession(page, true);
      for (const path of ['/payroll-module', '/payroll-approval', '/finance', '/benefits']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible();
      }
      expect(requests.some((url) => /\/api\/v1\/(payroll|finance|benefits)\//.test(url))).toBe(false);
    });
  });
}
