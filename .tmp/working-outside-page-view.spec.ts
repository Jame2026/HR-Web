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

test("view opens as a full page like View Mission Detail", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 0 });

  await page.getByRole("row").filter({ hasText: "Admin User" }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "View Working Outside Detail" })).toBeVisible();
  await expect(page.getByText("EMPLOYEE INFO", { exact: true })).toBeVisible();
  await expect(page.getByText("WORKING OUTSIDE INFO", { exact: true })).toBeVisible();
  await expect(page.getByText("Full Stack Developer (Junior)", { exact: true })).toBeVisible();
  await expect(page.getByText("Met the client at their office", { exact: true })).toBeVisible();
  await page.screenshot({ path: ".tmp/working-outside-page-desktop.png", fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: ".tmp/working-outside-page-mobile.png", fullPage: true });

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Working Outside", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("delete confirmation uses the Change Status right-side card", async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page, { employeeDelayMs: 0, mapDelayMs: 0 });
  const row = page.getByRole("row").filter({ hasText: "Admin User" }).first();
  await row.locator("td").last().locator("button").first().click();
  await page.getByText("Delete this record", { exact: true }).click();
  const dialog = page.locator("dialog.confirmation-dialog--right[open]");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Delete this record?" })).toBeVisible();
  // Choosing Delete from the row menu must not also open the detail page.
  await expect(page.getByRole("heading", { name: "View Working Outside Detail" })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".tmp/working-outside-delete-confirm.png" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
});
