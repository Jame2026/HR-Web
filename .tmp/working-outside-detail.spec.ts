import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-1", name: "Main Office", status: "active", location: null };

const snapshotEmployee = (id: string, name: string, code: string) => ({
  id,
  display_name: name,
  full_name: name,
  first_name: name.split(" ")[0],
  last_name: name.split(" ")[1] ?? "",
  email: `${id}@example.test`,
  employee_code: code,
  department: "Engineering",
  division: "Technology",
  position: "Full Stack Developer",
  employee_level: "Junior",
  bu_full_name: "OPS SOLUTIONS CO., LTD",
  head_of_department_name: "Sokha Department",
  role: "Full Stack Developer",
  site: "Phnom Penh HQ",
  employment_type: "full_time",
  join_date: "2024-03-01",
  status: "active",
  branch_id: branch.id,
  branches: { id: branch.id, name: branch.name },
});

const fullEmployee = (id: string, name: string, code: string) => ({
  ...snapshotEmployee(id, name, code),
  employee_level: "Junior",
  supervisor_name: "Dara Supervisor",
  head_of_department_name: "Sokha Department",
  bu_full_name: "OPS SOLUTIONS CO., LTD",
});

const checkedOutRecord = (id: string, employee: ReturnType<typeof snapshotEmployee>) => ({
  id,
  assigned_to: employee.id,
  work_status: "checked_out",
  status: "done",
  mission_type: "Client visit",
  work_type: "Client visit",
  title: "Client visit",
  description: "Met the client at their office",
  work_date: "2026-11-20",
  from_date: "2026-11-20",
  to_date: "2026-11-20",
  work_checked_in_at: "2026-11-20T01:00:00.000Z",
  work_checked_out_at: "2026-11-20T09:30:00.000Z",
  work_address: "Street 271, Phnom Penh, Cambodia",
  work_lat: 11.5564,
  work_lng: 104.9282,
  work_check_out_address: "Russian Boulevard, Phnom Penh, Cambodia",
  work_check_out_lat: 11.57,
  work_check_out_lng: 104.95,
  work_image_url: null,
  work_check_out_image_url: null,
  work_media_urls: [],
  work_check_out_media_urls: [],
  created_at: "2026-11-20T01:00:00.000Z",
  employees: employee,
});

const adminEmployee = snapshotEmployee("emp-1", "Admin User", "EMP-001");
const sokhaEmployee = snapshotEmployee("emp-2", "Sokha Chan", "EMP-002");

const firstRecord = checkedOutRecord("rec-1", adminEmployee);
const noCheckoutRecord = {
  ...checkedOutRecord("rec-2", sokhaEmployee),
  work_check_out_address: null,
  work_check_out_lat: null,
  work_check_out_lng: null,
};
const pendingRecord = { ...checkedOutRecord("rec-3", snapshotEmployee("emp-3", "Pending User", "EMP-003")), work_status: "pending", status: "pending", work_checked_in_at: null, work_checked_out_at: null, work_lat: null, work_lng: null, work_check_out_lat: null, work_check_out_lng: null };

async function boot(
  page: Page,
  options: { employeeDelayMs: number; mapDelayMs: number },
) {
  await page.addInitScript(
    (branchId) => {
      localStorage.setItem("access_token", "outside-detail-token");
      localStorage.setItem("refresh_token", "outside-detail-refresh");
      localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
      localStorage.setItem("hrm_selected_branch_id", branchId);
    },
    branch.id,
  );

  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];

    if (pathname.endsWith("/auth/me")) {
      data = {
        id: "user-1",
        email: "hr.admin@example.test",
        role: "authenticated",
        created_at: "2026-01-01T00:00:00.000Z",
        last_sign_in_at: "2026-11-21T00:00:00.000Z",
        user_metadata: {},
        app_metadata: {},
      };
    } else if (pathname.endsWith("/employees/me")) {
      data = adminEmployee;
    } else if (pathname.endsWith("/reference/my-role")) {
      data = {
        app_roles: {
          id: "role-1",
          name: "Super Admin",
          category: "admin",
          is_admin: true,
          allowed_modules: ["working-outside", "missions", "self-service"],
          employees_manage: true,
        },
      };
    } else if (pathname.endsWith("/reference/my-role-branch")) {
      data = branch;
    } else if (pathname.endsWith("/reference/branches")) {
      data = [branch];
    } else if (pathname.endsWith("/working-outside")) {
      data = [firstRecord, noCheckoutRecord, pendingRecord];
    } else if (pathname.endsWith("/employees/emp-1")) {
      if (options.employeeDelayMs) await new Promise((r) => setTimeout(r, options.employeeDelayMs));
      data = fullEmployee("emp-1", "Admin User", "EMP-001");
    } else if (pathname.endsWith("/employees/emp-2")) {
      if (options.employeeDelayMs) await new Promise((r) => setTimeout(r, options.employeeDelayMs));
      data = fullEmployee("emp-2", "Sokha Chan", "EMP-002");
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });

  await page.route("**/openstreetmap.org/**", async (route) => {
    if (options.mapDelayMs) await new Promise((r) => setTimeout(r, options.mapDelayMs));
    await route.fulfill({
      status: 200,
      contentType: "text/html",
      body: '<html><body style="margin:0;background:#cfe3d2;font:14px sans-serif">map tiles</body></html>',
    });
  });

  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/working-outside");
}

test("employee details use the complete record without a second fetch or layout shift", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page, { employeeDelayMs: 1500, mapDelayMs: 0 });

  await page.getByRole("row").filter({ hasText: "Admin User" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const grid = dialog.locator("div.grid").first();
  await expect(dialog.getByText("Full Stack Developer", { exact: true })).toHaveCount(0);
  const before = await grid.boundingBox();
  await expect(dialog.getByText("Full Stack Developer (Junior)", { exact: true })).toBeVisible();
  await page.waitForTimeout(1700);
  const after = await grid.boundingBox();

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(Math.abs((after?.height ?? 0) - (before?.height ?? 0))).toBeLessThanOrEqual(4);
  await expect(grid.locator(".animate-pulse")).toHaveCount(0);

  const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.screenshot({ path: ".tmp/working-outside-detail-loaded.png" });
});

test("header and close button stay visible while only the body scrolls", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 900, height: 600 });
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 0 });

  await page.getByRole("row").filter({ hasText: "Admin User" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Full Stack Developer (Junior)", { exact: true })).toBeVisible({ timeout: 10_000 });

  const body = dialog.locator("div.flex-1.min-h-0.overflow-y-auto");
  await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const scrolled = await body.evaluate((el) => el.scrollTop);
  expect(scrolled).toBeGreaterThan(0);

  await expect(dialog.getByRole("heading", { name: "Working Outside Detail" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".tmp/working-outside-detail-scrolled.png" });
});

test("map shows a loading placeholder before tiles appear", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 1500 });

  await page.getByRole("row").filter({ hasText: "Admin User" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  const maps = dialog.locator("iframe");
  await expect(maps).toHaveCount(2);
  await expect(dialog.locator("div.relative.h-32 .animate-pulse").first()).toBeVisible();

  await expect(dialog.locator("div.relative.h-32 .animate-pulse")).toHaveCount(0, { timeout: 15_000 });
});

test("a completed record without check-out GPS says the location is unavailable", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 0 });

  await page.getByRole("row").filter({ hasText: "Sokha Chan" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await expect(dialog.getByText("Location unavailable", { exact: true })).toBeVisible();
  await expect(dialog.getByText("No location recorded", { exact: true })).toBeVisible();
  await expect(dialog.getByText("--", { exact: true })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".tmp/working-outside-detail-no-checkout.png" });
});

test("reopening and switching employees keeps record data stable without console errors", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const employeeRequests: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (/\/employees\/emp-[12]$/.test(new URL(request.url()).pathname)) employeeRequests.push(request.url());
  });
  await boot(page, { employeeDelayMs: 1500, mapDelayMs: 0 });
  const firstRow = page.getByRole("row").filter({ hasText: "Admin User" }).first();
  const secondRow = page.getByRole("row").filter({ hasText: "Sokha Chan" }).first();
  for (const row of [firstRow, firstRow, secondRow]) {
    await row.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Full Stack Developer (Junior)", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Full Stack Developer", { exact: true })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
  }
  expect(employeeRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test("pending record and mobile viewport keep header, content and empty maps usable", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 640 });
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 0 });
  await page.getByRole("row").filter({ hasText: "Pending User" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("No location recorded", { exact: true })).toHaveCount(2);
  await expect(dialog.locator("iframe")).toHaveCount(0);
  const body = dialog.locator("div.flex-1.min-h-0.overflow-y-auto");
  await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
