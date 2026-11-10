import { expect, test, type Page } from '@playwright/test';

const branch = { id: 'branch-mission-e2e', name: 'Mission E2E', status: 'active' };
const employee = {
  id: 'employee-mission-e2e', first_name: 'Mission', last_name: 'Tester', email: 'admin@hrmops.com',
  branch_id: branch.id, branches: branch, status: 'active', department: 'Operations', role: 'Staff',
};
const today = new Date().toISOString().slice(0, 10);
const mission = {
  id: 'e53f4f8b-a4b7-4f4c-8ca5-c236094dd99e', title: 'Architecture mission',
  description: 'Type: Official Mission (DAILY)\n\nMigration verification',
  assigned_to: employee.id, assigned_by: employee.id, status: 'todo', priority: 'medium',
  due_date: today, created_at: `${today}T00:00:00.000Z`, is_outside_work: false, employees: employee,
};
const checkedInOutsideWork = {
  ...mission,
  id: 'outside-work-e2e',
  title: 'Checked-in outside work',
  description: 'Location denial verification',
  is_outside_work: true,
  work_status: 'checked_in',
  work_checked_in_at: `${today}T08:00:00.000Z`,
  work_lat: 11.55,
  work_lng: 104.92,
};

async function session(page: Page, restricted = false) {
  const errors: string[] = [];
  const writes: Array<{ path: string; body: any }> = [];
  const requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript((branchId) => {
    localStorage.setItem('access_token', 'playwright-mission-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', branchId);
  }, branch.id);
  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    requests.push(pathname);
    if (route.request().method() === 'POST') writes.push({ path: pathname, body: route.request().postDataJSON() });
    let data: unknown = [];
    const email = restricted ? 'employee@example.test' : employee.email;
    if (pathname.endsWith('/auth/me')) data = { id: 'user-mission-e2e', email, role: restricted ? 'Employee' : 'Super Admin' };
    else if (pathname.endsWith('/employees/me')) data = { ...employee, email };
    else if (pathname.endsWith('/reference/branches')) data = [branch];
    else if (pathname.endsWith('/reference/my-role-branch')) data = branch;
    else if (pathname.endsWith('/reference/my-role')) data = {
      app_roles: { id: 'role-mission-e2e', name: 'Employee', category: 'employee', is_admin: false, allowed_modules: ['self-service'] },
    };
    else if (pathname.endsWith('/employees/directory') || pathname.endsWith('/missions/creation-context')) data = [employee];
    else if (pathname.endsWith('/missions/types')) data = [{ id: 'type-e2e', code: 'OFF', name: 'Official Mission', status: 'Active' }];
    else if (pathname === '/api/v1/missions') data = [mission];
    else if (pathname === `/api/v1/missions/${mission.id}`) data = mission;
    else if (pathname === '/api/v1/working-outside') data = [checkedInOutsideWork];
    else if (pathname.endsWith('/recruitment/hire-data')) data = { employees: [], roleAssignments: [], branches: [branch] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await page.route('**/*.supabase.co/**', (route) => route.abort());
  return { errors, writes, requests };
}

for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });
    test.setTimeout(60_000);

    test('mission list, filters, detail aliases and settings retain their routes', async ({ page }) => {
      const { errors } = await session(page);
      await page.goto('/missions');
      await expect(page.getByRole('heading', { name: 'Missions', exact: true })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(mission.description, { exact: true })).toBeVisible();
      await page.getByPlaceholder('Search...', { exact: true }).fill('no-match');
      await expect(page.getByText('No records found')).toBeVisible();
      await page.getByPlaceholder('Search...', { exact: true }).fill('');
      await expect(page.getByText(mission.description, { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: /^Tasks$/ })).toHaveCount(0);
      for (const path of [`/missions/view/${mission.id}`, `/missions/${mission.id}`]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: 'View Mission Detail' })).toBeVisible();
        await expect(page.getByText(mission.title, { exact: true })).toBeVisible();
      }
      await page.goto('/missions/settings');
      await expect(page.getByRole('button', { name: /Add More Mission Type/ })).toBeVisible();
      await page.goto('/missions?modal=self');
      await expect(page.getByRole('heading', { name: 'Mission Request', exact: true })).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('mission request submission keeps its scheduled-task payload and outside routes stay available', async ({ page }) => {
      const { errors, writes } = await session(page);
      await page.goto('/missions/create?mode=self');
      await expect(page.getByRole('heading', { name: 'Mission Request', exact: true })).toBeVisible({ timeout: 15_000 });
      await page.getByPlaceholder('Mission Subject').fill('Migration request');
      await page.getByPlaceholder('Detail', { exact: true }).fill('Existing mission submission contract');
      await page.getByRole('button', { name: 'Submit Request', exact: true }).click();
      await expect.poll(() => writes.some((write) => write.path === '/api/v1/missions/scheduled-task')).toBe(true);
      expect(writes.find((write) => write.path === '/api/v1/missions/scheduled-task')?.body).toMatchObject({
        employeeIds: [employee.id], title: 'Migration request', outsideWork: false, missionFor: 'daily',
      });
      await expect(page).toHaveURL(/\/missions$/);
      for (const [path, heading] of [
        ['/working-outside', 'Working Outside'], ['/working-outside/create', 'Create Working Outside'],
        ['/working-outside/request', 'Working Outside Request'],
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      }
      expect(errors).toEqual([]);
    });

    test('outside-work check-out stays blocked when browser location permission is denied', async ({ page }) => {
      const { errors, writes } = await session(page);
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'geolocation', {
          configurable: true,
          value: {
            getCurrentPosition(_success: unknown, failure: (error: { code: number }) => void) {
              failure({ code: 1 });
            },
          },
        });
      });
      await page.goto('/working-outside');
      await expect(page.getByText(employee.first_name + ' ' + employee.last_name, { exact: true })).toBeVisible({ timeout: 15_000 });
      await page.locator('tbody tr').first().click();
      await page.getByRole('button', { name: /Check Out$/ }).click();
      await page.getByRole('button', { name: 'Get GPS' }).click();
      await expect(page.getByText('Location access denied', { exact: false })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Confirm Check Out' })).toBeDisabled();
      expect(writes.some((write) => write.path === '/api/v1/working-outside/check-out')).toBe(false);
      expect(errors).toEqual([]);
    });

    test('employee without mission permission cannot enter list, forms, details or settings', async ({ page }) => {
      const { requests } = await session(page, true);
      for (const path of ['/missions', '/missions/create', `/missions/view/${mission.id}`, '/missions/settings']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible();
      }
      expect(requests.some((path) => path.startsWith('/api/v1/missions'))).toBe(false);
    });
  });
}
