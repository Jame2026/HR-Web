import { expect, test } from '@playwright/test';

const branch = { id: 'branch-e2e', name: 'E2E Branch', status: 'active', location: null };
const employee = {
  id: 'employee-e2e', email: 'admin@hrmops.com', first_name: 'E2E', last_name: 'Admin',
  status: 'active', branch_id: branch.id, branches: branch, work_locations: null,
};
const candidateId = '4ca0d9ae-80e5-4ddb-9c10-eaee1c07c80';
const candidate = {
  id: candidateId, full_name: 'E2E Candidate', email: 'candidate@example.test', phone: '0000000000',
  source: 'E2E', stage: 'candidate_approval', rating: null, notes: '', applied_at: '2026-01-01T00:00:00.000Z',
  resume_url: null, resume_name: null, job_posting_id: null,
};

test('migrated frontend screens load data through the Express API', async ({ page }) => {
  test.setTimeout(60_000);
  const apiRequests: string[] = [];
  const supabaseDatabaseRequests: string[] = [];
  const writes: Array<{ method: string; path: string; body: unknown }> = [];

  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-access-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', 'branch-e2e');
  });

  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/supabase\./i.test(url.hostname) && /\/(rest\/v1|rpc)\//i.test(url.pathname)) {
      supabaseDatabaseRequests.push(request.url());
    }
  });

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = `${url.pathname}${url.search}`;
    apiRequests.push(path);

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(route.request().method())) {
      writes.push({
        method: route.request().method(),
        path: url.pathname,
        body: route.request().postDataJSON() ?? null,
      });
    }

    let data: unknown = [];
    if (url.pathname.endsWith('/auth/me')) data = { id: 'user-e2e', email: 'admin@hrmops.com', role: 'Super Admin' };
    else if (url.pathname.endsWith('/employees/me')) data = employee;
    else if (url.pathname.endsWith('/reference/branches')) data = [branch];
    else if (url.pathname.endsWith('/it/management-data')) data = { assets: [], tickets: [], employees: [], branches: [branch] };
    else if (url.pathname.endsWith('/documents')) data = { documents: [], folders: [] };
    else if (url.pathname.endsWith('/storage/upload-url')) data = { uploadUrl: 'https://upload.example.test/signed', publicUrl: 'https://cdn.example.test/e2e.pdf' };
    else if (url.pathname === `/api/v1/recruitment/candidates/${candidateId}`) data = candidate;
    else if (url.pathname === `/api/v1/recruitment/candidates/${candidateId}/approval` && route.request().method() === 'GET') data = null;
    else if (url.pathname === `/api/v1/recruitment/candidates/${candidateId}/approval` && route.request().method() === 'PUT') {
      data = route.request().postDataJSON();
    }
    else if (url.pathname.endsWith('/announcements') && route.request().method() === 'POST') {
      data = { id: 'announcement-e2e', title: 'E2E announcement', content: 'Submitted through the Express API.' };
    }

    if (url.pathname.endsWith('/document-folders') && route.request().method() === 'POST'
      && route.request().postDataJSON()?.name === 'Rejected Folder') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Folder service unavailable' }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data }),
    });
  });

  await page.route('**/*.supabase.co/**', (route) => route.abort());
  await page.route('https://upload.example.test/**', (route) => route.fulfill({ status: 200, body: '' }));

  await page.goto('/documents');
  await expect(page.getByRole('heading', { name: /Corporate Knowledge & Files/i })).toBeVisible();
  await expect.poll(() => apiRequests.some((path) => path.startsWith('/api/v1/documents?branchId=branch-e2e'))).toBe(true);
  await page.getByRole('button', { name: /New Folder/i }).click();
  await page.getByPlaceholder(/OPS solutions, Handbooks/i).fill('E2E Policies');
  await page.getByRole('button', { name: 'Create Folder' }).click();
  await expect.poll(() => writes.some((write) => write.method === 'POST' && write.path === '/api/v1/document-folders')).toBe(true);
  const createdFolder = writes.find((write) => write.path === '/api/v1/document-folders')?.body as { id: string };
  expect(createdFolder).toMatchObject({ name: 'E2E Policies', branch_id: branch.id });
  await page.getByRole('button', { name: /Upload Document$/ }).click();
  await page.getByPlaceholder(/Employee Code of Conduct/i).fill('E2E PDF');
  await page.locator('input[type="file"]').setInputFiles({ name: 'e2e.pdf', mimeType: 'application/pdf', buffer: Buffer.from('e2e pdf bytes') });
  await page.getByRole('button', { name: 'Publish Document' }).click();
  await expect.poll(() => writes.some((write) => write.method === 'POST' && write.path === '/api/v1/documents')).toBe(true);
  expect(writes.find((write) => write.path === '/api/v1/documents')?.body).toMatchObject({
    title: 'E2E PDF',
    category: createdFolder.id,
    file_type: 'pdf',
    file_size: 13,
  });
  await page.getByRole('button', { name: /New Folder/i }).click();
  await page.getByPlaceholder(/Standard Operating Procedures/i).fill('Rejected Folder');
  await page.getByRole('button', { name: 'Create Subfolder', exact: true }).click();
  await expect(page.getByText('Folder service unavailable')).toBeVisible();

  await page.goto('/it-management');
  await page.getByRole('button', { name: /^Asset (?!Category|Setting)/ }).click();
  await page.getByRole('button', { name: 'Asset Inventory' }).click();
  await expect(page.getByRole('heading', { name: 'Asset Inventory' })).toBeVisible();
  await expect.poll(() => apiRequests.some((path) => path.startsWith('/api/v1/it/management-data?branchId=branch-e2e'))).toBe(true);

  await page.goto('/announcements');
  await expect(page.getByText('No Announcements Found')).toBeVisible();
  await expect.poll(() => apiRequests.some((path) => path.startsWith('/api/v1/announcements?branchId=branch-e2e'))).toBe(true);
  await page.getByRole('button', { name: 'Create Announcement' }).click();
  await expect(page.getByRole('button', { name: 'Broadcast Notice' })).toBeDisabled();
  await page.getByPlaceholder(/Mandatory System Maintenance/i).fill('E2E announcement');
  await page.getByPlaceholder(/Type your company announcement/i).fill('Submitted through the Express API.');
  await page.getByRole('button', { name: 'Broadcast Notice' }).click();
  await expect.poll(() => writes.some((write) => write.method === 'POST' && write.path === '/api/v1/announcements')).toBe(true);
  expect(writes.find((write) => write.path === '/api/v1/announcements')?.body).toMatchObject({
    title: 'E2E announcement',
    content: 'Submitted through the Express API.',
  });

  const visitAndExpectApi = async (routePath: string, expectedPath: string) => {
    const requestStart = apiRequests.length;
    await page.goto(routePath);
    await expect.poll(() => apiRequests.slice(requestStart).some((path) => path.startsWith(expectedPath)), { timeout: 15_000 }).toBe(true);
  };

  await visitAndExpectApi('/profile', '/api/v1/employees/me/profile-data');
  await visitAndExpectApi('/self-service', '/api/v1/attendance/my-records');
  await visitAndExpectApi('/missions', '/api/v1/missions');
  await visitAndExpectApi('/leave', '/api/v1/leaves');
  await visitAndExpectApi('/reports', '/api/v1/analytics/report-filters');
  await visitAndExpectApi('/hire', '/api/v1/recruitment/');
  await visitAndExpectApi('/employees', '/api/v1/employees/directory');
  await visitAndExpectApi('/branches', '/api/v1/reference/branches');

  await page.goto(`/hire/candidates/${candidateId}?openApproval=true`);
  await expect(page.getByRole('heading', { name: 'Candidate Approval Form (CAF)' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Fast-Sign All (Admin)' }).click();
  await expect.poll(() => writes.some((write) => write.method === 'PUT' && write.path === `/api/v1/recruitment/candidates/${candidateId}/approval`
    && (write.body as { status?: string })?.status === 'approved')).toBe(true);
  const savedApproval = writes.find((write) => write.method === 'PUT' && write.path === `/api/v1/recruitment/candidates/${candidateId}/approval`
    && (write.body as { status?: string })?.status === 'approved')?.body as { signatories?: Record<string, { status: string }> };
  expect(Object.values(savedApproval.signatories ?? {}).every((signatory) => signatory.status === 'approved')).toBe(true);

  expect(supabaseDatabaseRequests).toEqual([]);
});

test('employee role cannot publish announcements', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'playwright-employee-token');
    localStorage.setItem('refresh_token', 'playwright-refresh-token');
    localStorage.setItem('token_expires_at', String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem('hrm_selected_branch_id', 'branch-e2e');
  });

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    let data: unknown = [];
    if (url.pathname.endsWith('/auth/me')) data = { id: 'user-employee-e2e', email: 'employee@example.test', role: 'Employee' };
    else if (url.pathname.endsWith('/reference/my-role')) {
      data = { app_roles: { id: 'role-employee', name: 'Employee', category: 'employee', is_admin: false, allowed_modules: ['announcements'] } };
    } else if (url.pathname.endsWith('/employees/me')) data = { ...employee, email: 'employee@example.test' };
    else if (url.pathname.endsWith('/reference/my-role-branch')) data = branch;
    else if (url.pathname.endsWith('/reference/branches')) data = [branch];
    else if (url.pathname.endsWith('/announcements')) data = [];

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await page.route('**/*.supabase.co/**', (route) => route.abort());

  await page.goto('/announcements');
  await expect(page.getByText('No Announcements Found')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Announcement' })).toHaveCount(0);
});
