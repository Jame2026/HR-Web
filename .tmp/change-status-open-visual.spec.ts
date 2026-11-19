import { expect, test } from "@playwright/test";

test("Change Status form opens without layout overflow", async ({ page }) => {
  const branch = { id: "branch", name: "Main Office", status: "active" };
  await page.addInitScript(() => {
    localStorage.setItem("access_token", "token");
    localStorage.setItem("refresh_token", "refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
  });
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user", email: "admin@example.test", role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", branches: branch };
    else if (pathname.endsWith("/employees/directory") || pathname.endsWith("/employees/approval-options")) data = [{ id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", branches: branch }];
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["employees", "change-statuses", "settings"], employees_manage: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/change-statuses");
  await page.getByRole("button", { name: /Change Status/ }).click();
  await page.getByRole("button", { name: "Create New Change Status" }).click();
  await expect(page.getByRole("heading", { name: "Create Change Status" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  await page.screenshot({ path: ".tmp/change-status-open.png", fullPage: true });
});
