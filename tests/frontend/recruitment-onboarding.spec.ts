import { expect, test } from '@playwright/test';

const candidateId = '4ca0d9ae-80e5-4ddb-9c10-eaee1c07c80';
const branch = { id: 'branch-e2e', name: 'E2E Branch', status: 'active', location: null };

test('recruitment, onboarding, checklist and offboarding routes load for a super admin', async ({ page }) => {
  const browserErrors: string[] = [];
  const approvalWrites: unknown[] = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-access-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', 'branch-e2e');
  });

  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith('/auth/me')) data = { id: 'user-e2e', email: 'admin@hrmops.com', role: 'Super Admin' };
    else if (pathname.endsWith('/employees/me')) data = {
      id: 'employee-e2e', email: 'admin@hrmops.com', first_name: 'E2E', last_name: 'Admin',
      status: 'active', branch_id: branch.id, branches: branch,
    };
    else if (pathname.endsWith('/reference/branches')) data = [branch];
    else if (pathname === `/api/v1/recruitment/candidates/${candidateId}`) data = {
      id: candidateId, full_name: 'E2E Candidate', email: 'candidate@example.test', phone: '0000000000',
      source: 'E2E', stage: 'candidate_approval', rating: null, notes: '', applied_at: '2026-01-01T00:00:00.000Z',
      resume_url: null, resume_name: null, job_posting_id: null,
    };
    else if (pathname.endsWith('/recruitment/jobs')) data = [];
    else if (pathname.endsWith('/recruitment/candidates')) data = [];
    else if (pathname.endsWith('/recruitment/hire-data')) data = { interviews: [], branches: [branch], hiringRequests: [], employees: [], roleAssignments: [] };
    else if (pathname === `/api/v1/recruitment/candidates/${candidateId}/approval` && route.request().method() === 'GET') data = null;
    else if (pathname === `/api/v1/recruitment/candidates/${candidateId}/approval` && route.request().method() === 'PUT') {
      data = route.request().postDataJSON();
      approvalWrites.push(data);
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await page.route('**/*.supabase.co/**', (route) => route.abort());

  const routes = [
    { path: '/hire', heading: 'Recruitment & Hiring' },
    { path: `/hire/candidates/${candidateId}`, heading: 'E2E Candidate' },
    { path: '/onboarding', heading: 'Employee Onboarding' },
    { path: '/onboarding-checklist', heading: 'New Hire Action Checklist' },
    { path: '/offboard', heading: 'Offboarding & Exit Operations' },
    { path: '/exit', heading: 'Exits' },
    { path: '/exit/settings', heading: 'Exit Setting' },
  ];

  for (const { path, heading } of routes) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: new RegExp(heading, 'i') }).first(), path).toBeVisible({ timeout: 15_000 });
    if (path === '/onboarding') {
      await page.getByRole('button', { name: 'Start Onboarding' }).first().click();
      await expect(page.getByRole('heading', { name: 'Start New Hire Onboarding' })).toBeVisible();
    }
    if (path === '/onboarding-checklist') {
      await expect(page.getByRole('button', { name: 'Add Custom Task' })).toBeDisabled();
    }
    if (path === '/offboard') {
      await page.getByRole('button', { name: 'Start Offboarding' }).first().click();
      await expect(page.getByRole('heading', { name: 'Initiate Employee Offboarding' })).toBeVisible();
    }
  }
  await page.goto(`/hire/candidates/${candidateId}?openApproval=true`);
  await page.getByRole('heading', { name: 'Candidate Approval Form (CAF)' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Fast-Sign All (Admin)' }).click();
  await expect.poll(() => approvalWrites.length).toBeGreaterThan(0);
  expect(browserErrors).toEqual([]);
});

test('employee without recruitment permissions is denied direct access to Hire', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-employee-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', 'branch-e2e');
  });

  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith('/auth/me')) data = { id: 'user-employee-e2e', email: 'employee@example.test', role: 'Employee' };
    else if (pathname.endsWith('/employees/me')) data = {
      id: 'employee-e2e', email: 'employee@example.test', first_name: 'E2E', last_name: 'Employee',
      status: 'active', branch_id: branch.id, branches: branch,
    };
    else if (pathname.endsWith('/reference/my-role')) data = {
      app_roles: { id: 'role-employee', name: 'Employee', category: 'employee', is_admin: false, allowed_modules: [] },
    };
    else if (pathname.endsWith('/reference/branches')) data = [branch];

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await page.route('**/*.supabase.co/**', (route) => route.abort());

  await page.goto('/hire');
  await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible({ timeout: 15_000 });
});
