import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface BrowserFixture {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  branchId: string | null;
  announcementTitle: string;
}

const fixture = JSON.parse(
  readFileSync(resolve(process.cwd(), 'test-results/browser-e2e-session.json'), 'utf8'),
) as BrowserFixture;

test('announcement created in the browser persists through Express and is readable from PostgreSQL', async ({ page, baseURL }) => {
  test.setTimeout(45_000);
  const authorization = `Bearer ${fixture.accessToken}`;

  await page.addInitScript((tokens) => {
    localStorage.setItem('access_token', tokens.accessToken);
    localStorage.setItem('refresh_token', tokens.refreshToken);
    localStorage.setItem('token_expires_at', String(tokens.expiresAt));
    if (tokens.branchId) localStorage.setItem('hrm_selected_branch_id', tokens.branchId);
  }, fixture);

  const supabaseDatabaseRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/supabase\./i.test(url.hostname) && /\/(rest\/v1|rpc)\//i.test(url.pathname)) {
      supabaseDatabaseRequests.push(request.url());
    }
  });

  await page.goto('/announcements');
  await page.getByRole('button', { name: 'Post Announcement' }).click();
  await page.getByPlaceholder(/Mandatory System Maintenance/i).fill(fixture.announcementTitle);
  await page.getByPlaceholder(/Type your company announcement/i).fill('Created by the database-backed browser E2E test.');
  await page.getByRole('button', { name: 'Broadcast Notice' }).click();
  await expect(page.getByText('New company announcement published successfully.')).toBeVisible();

  const listUrl = new URL('/api/v1/announcements', baseURL);
  if (fixture.branchId) listUrl.searchParams.set('branchId', fixture.branchId);
  const persistedResponse = await page.request.get(listUrl.toString(), {
    headers: { Authorization: authorization },
  });
  expect(persistedResponse.ok()).toBeTruthy();
  const responseBody = await persistedResponse.json() as { data?: Array<{ id: string; title: string }> };
  const persisted = responseBody.data?.find((item) => item.title === fixture.announcementTitle);
  expect(persisted, 'the newly created announcement should be returned by a fresh API read from PostgreSQL').toBeTruthy();

  await page.reload();
  await expect(page.getByRole('button', { name: fixture.announcementTitle, exact: true })).toBeVisible();

  const deletion = await page.request.delete(new URL(`/api/v1/announcements/${persisted!.id}`, baseURL).toString(), {
    headers: { Authorization: authorization },
  });
  expect(deletion.ok()).toBeTruthy();
  expect(supabaseDatabaseRequests).toEqual([]);
});
