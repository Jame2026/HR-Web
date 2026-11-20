import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "UNI Holding", status: "active" };
const employee = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch, position: "HR Officer", department: "ADMIN & FINANCE" };

async function boot(page: any) {
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("access_token", "token");
    localStorage.setItem("refresh_token", "refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
  });
  await page.route("**/api/v1/**", async (route: any) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/missions/types")) data = [
      { id: "t1", name: "Delivery", code: "DELIVERY" },
      { id: "t2", name: "Site Visit", code: "SITE_VISIT" },
    ];
    else if (pathname.includes("/missions")) data = [
      { id: "m1", title: "Quarterly stock count", mission_type: "Site Visit", status: "approved", start_date: "2026-02-10", end_date: "2026-02-12", destination: "Kampong Thom", employees: employee, created_at: "2026-02-01T00:00:00Z" },
    ];
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["missions"], is_missions_admin: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory") || pathname.endsWith("/employees/directory-metadata")) data = [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (r: any) => r.abort());
  await page.goto("/missions");
  await expect(page.getByRole("heading", { name: "Missions" })).toBeVisible();
  return errors;
}

test("Missions filter bar uses the shared Employees FilterToolbar", async ({ page }) => {
  const errors = await boot(page);

  const toolbar = page.locator('[data-ui="filter-toolbar"]');
  await expect(toolbar).toHaveCount(1);

  // Inline search with the leading magnifier, no separate blue submit button.
  const search = toolbar.getByPlaceholder("Search...");
  await expect(search).toBeVisible();
  expect(await page.locator('button[title="Search"], button:has-text("Search") i.ri-search-line').count()).toBe(0);

  // Action buttons are the shared outline Buttons.
  await expect(toolbar.getByRole("button", { name: /Export/ })).toBeVisible();
  await expect(toolbar.getByRole("button", { name: /Sync/ })).toBeVisible();

  // Dropdown triggers share the Employees toolbar baseline and are not pills.
  for (const name of [/^Status/, /Mission Type/, /^Filter/, /01\/01\/2026 - 31\/12\/2026/]) {
    const trigger = toolbar.getByRole("button", { name });
    await expect(trigger).toBeVisible();
    const box = (await trigger.boundingBox())!;
    expect(Math.round(box.height)).toBe(36);
    expect(await trigger.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("10px");
  }

  // Status dropdown still filters.
  await toolbar.getByRole("button", { name: /Status/ }).click();
  await toolbar.getByRole("button", { name: "Pending" }).click();
  await expect(toolbar.getByRole("button", { name: /Pending/ })).toBeVisible();

  // Clear Filters appears once a filter is active and resets it.
  await toolbar.getByRole("button", { name: "Clear Filters" }).click();
  await expect(toolbar.getByRole("button", { name: /^Status/ })).toHaveText(/Status/);
  await expect(toolbar.getByRole("button", { name: "Clear Filters" })).toHaveCount(0);

  await page.screenshot({ path: ".tmp/missions-filter-bar.png", fullPage: true });
  expect(errors).toEqual([]);
});
