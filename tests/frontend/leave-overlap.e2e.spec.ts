import { test, expect, request, type APIRequestContext } from '@playwright/test';

/**
 * Live end-to-end coverage for the leave module. Unlike dropdown-stability,
 * nothing here is mocked: these run against the real API and database.
 *
 * API_BASE is the backend directly (vite proxies /api to it).
 */
const API_BASE = process.env.HRM_E2E_API_BASE || 'http://127.0.0.1:4000/api/v1';
const IDENTIFIER = process.env.HRM_E2E_USER;
const PASSWORD = process.env.HRM_E2E_PASS;

test.skip(!IDENTIFIER || !PASSWORD, 'Set HRM_E2E_USER and HRM_E2E_PASS to run the live leave e2e');

/** Far-future window so the fixture cannot collide with real data. */
const day = (offset: number) => {
  const d = new Date(Date.UTC(2027, 4, 3 + offset));
  return d.toISOString().slice(0, 10);
};
const START = day(0);
const END = day(1);

async function signIn(api: APIRequestContext): Promise<string> {
  const response = await api.post(`${API_BASE}/auth/login`, {
    data: { email: IDENTIFIER, password: PASSWORD },
  });
  expect(response.ok(), `login failed: ${response.status()} ${await response.text()}`).toBeTruthy();
  const body = await response.json();
  expect(body?.data?.accessToken).toBeTruthy();
  return body.data.accessToken as string;
}

test.describe('leave creation overlap guard (live API)', () => {
  let token = '';
  let createdId: string | null = null;

  test.beforeAll(async () => {
    const ctx = await request.newContext();
    token = await signIn(ctx);
    await ctx.dispose();
  });

  test.afterAll(async ({ playwright }) => {
    if (!createdId) return;
    // Soft delete: the row stays recoverable through the recycle bin.
    const ctx = await playwright.request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
    await ctx.delete(`${API_BASE}/leaves/${createdId}`);
    await ctx.dispose();
  });

  test('rejects a duplicate pending request for the same employee and range', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ extraHTTPHeaders: { Authorization: `Bearer ${token}` } });

    const team = await ctx.get(`${API_BASE}/leaves/team`);
    expect(team.ok()).toBeTruthy();
    const { employees } = (await team.json()).data as { employees: Array<{ id: string }> };
    expect(employees.length, 'need at least one employee to target').toBeGreaterThan(0);
    const employeeId = employees[0].id;

    const payload = {
      employee_id: employeeId,
      leave_type: 'sick',
      start_date: START,
      end_date: END,
      days: 2,
      reason: 'E2E overlap guard check',
      status: 'pending',
    };

    const first = await ctx.post(`${API_BASE}/leaves`, { data: payload });
    expect(first.status(), `first create should succeed: ${await first.text()}`).toBe(201);
    createdId = (await first.json()).data.id as string;

    // The exact same range must now be a 409, not a second row.
    const duplicate = await ctx.post(`${API_BASE}/leaves`, { data: payload });
    expect(duplicate.status()).toBe(409);
    const conflict = await duplicate.json();
    expect(conflict.success).toBe(false);
    expect(conflict.message).toContain('already has a pending or approved leave');
    expect(conflict.message).toContain(START);
    expect(conflict.message).toContain(END);

    // A non-overlapping range still succeeds, proving the guard is scoped, not blanket.
    const adjacent = await ctx.post(`${API_BASE}/leaves`, {
      data: { ...payload, start_date: day(5), end_date: day(6), reason: 'E2E non-overlap check' },
    });
    expect(adjacent.status(), `adjacent create should succeed: ${await adjacent.text()}`).toBe(201);
    const adjacentId = (await adjacent.json()).data.id as string;
    await ctx.delete(`${API_BASE}/leaves/${adjacentId}`);

    await ctx.dispose();
  });
});

test.describe('leave module UI (live stack)', () => {
  test('signs in and renders the leave hub with server data', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

    await page.goto('/login');
    await page.locator('#login-email').fill(IDENTIFIER!);
    await page.locator('#login-password').fill(PASSWORD!);
    await page.getByRole('button', { name: /sign in|log in|login/i }).first().click();
    await page.waitForURL((url) => !url.pathname.includes('/login'));

    await page.goto('/leave');
    await expect(page.getByRole('heading', { name: /leaves & time off/i })).toBeVisible();

    // Scope tabs come from the live payload; at least one must render.
    await expect(page.getByText(/all team requests/i).first()).toBeVisible();
    await expect(page.getByText(/to review/i).first()).toBeVisible();

    // Requests tab resolves to rows or the empty state — never an endless skeleton.
    await expect(
      page.locator('table tbody tr').first().or(page.getByText(/no leave requests/i).first()),
    ).toBeVisible({ timeout: 30_000 });

    expect(consoleErrors, `console errors: ${consoleErrors.join(' | ')}`).toHaveLength(0);
  });
});
