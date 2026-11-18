import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "Main Office", status: "active" };
const employee = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch };

test("Exit uses separate create/settings actions and global filter controls", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("access_token", "token");
    localStorage.setItem("refresh_token", "refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
  });
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/employees/directory") || pathname.endsWith("/employees/approval-options")) data = [employee];
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["employees", "exit", "settings"], employees_manage: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/exit");

  const toolbar = page.locator('[data-ui="filter-toolbar"]');
  await expect(toolbar).toBeVisible();
  for (const select of await toolbar.locator("select").all()) {
    await expect(select).toBeVisible();
    expect(await select.evaluate((element) => getComputedStyle(element).height)).toBe("36px");
  }
  await toolbar.getByRole("button", { name: /Export/ }).click();
  await expect(page.getByText("Excel (.xlsx)", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Exits", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Exit Requirement Form" })).toBeVisible();
  await page.goto("/exit");
  await page.getByRole("button", { name: "More Exit actions" }).click();
  const settings = page.getByRole("menuitem", { name: "Exit Setting" });
  await expect(settings).toBeVisible();
  await expect(settings).toHaveAttribute("href", "/exit/settings");
  await expect(page.getByRole("menuitem", { name: "Create New Exit" })).toHaveCount(0);
  await page.screenshot({ path: ".tmp/exit-global-controls.png" });
  expect(errors).toEqual([]);
});
