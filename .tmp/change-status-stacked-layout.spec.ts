import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "PINEX AGRO CO., LTD", status: "active" };
const employee = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch, position: "Production Supervisor", department: "Production" };

test("Change Status uses stacked fields and preserves employee selection", async ({ page }) => {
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
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["employees", "change-statuses", "settings"], employees_manage: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/change-statuses");
  await page.getByRole("button", { name: "Change Status", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create Change Status" });
  await expect(dialog).toBeVisible();
  const employeeLabel = dialog.locator("label").first();
  const employeeInput = dialog.getByPlaceholder("Search...").first();
  const labelBox = await employeeLabel.boundingBox();
  const inputBox = await employeeInput.boundingBox();
  expect(labelBox!.y + labelBox!.height).toBeLessThanOrEqual(inputBox!.y);
  expect(labelBox!.x).toBe(inputBox!.x);

  await employeeInput.click();
  await dialog.getByRole("button", { name: /User Admin/ }).click();
  await expect(employeeInput).toHaveValue("User Admin");
  await expect(dialog.locator('section[aria-label="EMPLOYEE INFO"]')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: ".tmp/change-status-stacked-desktop.png" });

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: ".tmp/change-status-stacked-mobile.png" });
  expect(errors).toEqual([]);
});
