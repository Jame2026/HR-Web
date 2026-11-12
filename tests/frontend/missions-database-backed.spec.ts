import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';

interface Fixture {
  employeeId: string; employeeName: string; prefix: string; branchId: string;
  accessToken: string; refreshToken: string; expiresAt: number;
}
async function authenticate(page: Page, request: APIRequestContext) {
  const fixture = JSON.parse(readFileSync('test-results/mission-browser-fixture.json', 'utf8')) as Fixture;
  const headers = { Authorization: `Bearer ${fixture.accessToken}` };
  const budget = await request.get('/api/v1/auth/me', { headers });
  if (budget.status() === 429 || Number(budget.headers()['ratelimit-remaining'] ?? 120) < 100) {
    console.log('Waiting for the existing API rate-limit window before browser verification');
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  } else expect(budget.ok()).toBe(true);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((data) => {
    if (!localStorage.getItem('access_token')) {
      localStorage.setItem('access_token', data.accessToken);
      localStorage.setItem('refresh_token', data.refreshToken);
      localStorage.setItem('token_expires_at', String(data.expiresAt));
    }
    localStorage.setItem('hrm_selected_branch_id', data.branchId);
  }, fixture);
  // Suppress delivery only. All mission/storage requests use the real backend.
  await page.route(/\/api\/v1\/notifications(?:[/?]|$)/, (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }),
  }));
  return { fixture, errors, headers };
}

test('mission browser submission, comments, export, void and delete persist through the real backend', async ({ page, request }, testInfo) => {
  test.setTimeout(150_000);
  const { fixture, errors, headers } = await authenticate(page, request);
  const title = `${fixture.prefix} ${testInfo.project.name}`;
  const detail = `Verification detail ${testInfo.project.name} ${fixture.employeeId}`;

  await page.goto('/missions/create');
  await expect(page.getByRole('heading', { name: 'Create Mission', exact: true })).toBeVisible({ timeout: 30_000 });
  const employeeField = page.locator('label').filter({ hasText: 'Employee Name' }).locator('..');
  await employeeField.locator('div.cursor-pointer').first().click();
  await page.getByPlaceholder('Search employee by name, code or department...').fill(fixture.employeeName);
  await page.getByText(fixture.employeeName, { exact: true }).last().click();
  await page.getByPlaceholder('Mission Subject').fill(title);
  await page.getByPlaceholder('Detail', { exact: true }).fill(detail);
  const createdResponse = page.waitForResponse((response) => response.url().endsWith('/api/v1/missions/scheduled-task') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Submit Mission', exact: true }).click();
  const created = await createdResponse;
  expect(created.ok(), await created.text()).toBe(true);
  const id = (await created.json()).data[0].id;
  await expect(page).toHaveURL(/\/missions$/);
  const getMission = async () => {
    const response = await request.get(`/api/v1/missions/${id}`, { headers });
    expect(response.ok()).toBe(true);
    return (await response.json()).data;
  };
  expect(await getMission()).toMatchObject({ id, title, assigned_to: fixture.employeeId });
  await page.goto(`/missions/view/${id}`);
  await expect(page.getByRole('heading', { name: 'View Mission Detail' })).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  const comment = `Browser verification comment ${testInfo.project.name}`;
  await page.locator('form').filter({ has: page.getByRole('button', { name: 'Comments', exact: true }) }).locator('input').fill(comment);
  await page.getByRole('button', { name: 'Comments', exact: true }).click();
  await expect.poll(async () => (await getMission()).comments.some((item: { content: string }) => item.content === comment)).toBe(true);
  await page.reload();
  await expect(page.getByText(comment, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Back$/ }).click();
  await page.getByPlaceholder('Search...', { exact: true }).fill(title);
  const row = page.getByRole('row').filter({ hasText: detail });
  await expect(row).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('mission-list.png'), fullPage: true });
  const download = page.waitForEvent('download');
  await page.getByTitle('Export to Excel', { exact: true }).click();
  const exported = await download;
  expect(exported.suggestedFilename()).toMatch(/\.csv$/);
  expect(readFileSync((await exported.path())!, 'utf8')).toContain(detail);
  await row.getByRole('button', { name: 'Actions' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /Void this mission$/ }).click();
  await expect.poll(async () => (await getMission()).status).toBe('cancelled');
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Actions' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /Delete this mission$/ }).click();
  await expect.poll(async () => (await request.get(`/api/v1/missions/${id}`, { headers })).status()).toBe(404);
  expect(errors).toEqual([]);
});

test('mission attachment upload survives reload and can be downloaded and removed', async ({ page, request }, testInfo) => {
  test.setTimeout(150_000);
  const { fixture, errors, headers } = await authenticate(page, request);
  const created = await request.post('/api/v1/missions', { headers, data: {
    assigned_to: fixture.employeeId, title: `${fixture.prefix} attachment ${testInfo.project.name}`, status: 'todo',
  } });
  expect(created.ok()).toBe(true);
  const id = (await created.json()).data.id;
  const uploadKeys: string[] = [];
  page.on('response', (response) => {
    if (response.url().endsWith('/api/v1/storage/upload-url') && response.ok()) {
      const key = response.request().postDataJSON()?.key;
      if (typeof key === 'string' && key.includes('/missions/attachments/') && key.endsWith('_mission-verification.pdf')) uploadKeys.push(key);
    }
  });
  let failed = false;
  try {
    await page.goto(`/missions/view/${id}`);
    await expect(page.getByRole('heading', { name: 'View Mission Detail' })).toBeVisible({ timeout: 15_000 });
    const uploadResponse = page.waitForResponse((response) => response.url().endsWith('/api/v1/storage/upload-url'));
    await page.locator('input[type="file"]').setInputFiles({
      name: 'mission-verification.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nMission verification\n%%EOF'),
    });
    const signing = await uploadResponse;
    test.skip(signing.status() === 501, 'Object storage is not configured; actual upload remains unverified');
    expect(signing.ok(), `Upload signing status ${signing.status()}`).toBe(true);
    const getMission = async () => (await (await request.get(`/api/v1/missions/${id}`, { headers })).json()).data;
    await expect.poll(async () => (await getMission()).attachment_url, { timeout: 30_000 }).toMatch(/^https?:\/\//);
    await page.reload();
    const attachment = page.getByRole('link', { name: 'mission-verification.pdf', exact: true });
    await expect(attachment).toBeVisible();
    for (const control of [page.getByRole('link', { name: 'Download', exact: true }), page.getByTitle('Remove attachment', { exact: true })]) {
      const bounds = await control.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
    await page.screenshot({ path: testInfo.outputPath('mission-attachment.png'), fullPage: true });
    const fileRead = await request.get((await attachment.getAttribute('href'))!);
    expect(fileRead.ok()).toBe(true);
    expect((await fileRead.body()).toString()).toContain('Mission verification');
    await page.getByTitle('Remove attachment', { exact: true }).click();
    await expect.poll(async () => (await getMission()).attachment_url).toBeFalsy();
    expect(errors).toEqual([]);
  } catch (error) { failed = true; throw error; }
  finally {
    for (const key of uploadKeys) {
      const cleanup = await request.post('/api/v1/storage/delete', { headers, data: { key } });
      if (!cleanup.ok()) {
        testInfo.annotations.push({ type: 'cleanup', description: `Temporary storage cleanup returned ${cleanup.status()}` });
        if (!failed) expect(cleanup.ok(), 'temporary attachment cleanup').toBe(true);
      }
    }
  }
});
