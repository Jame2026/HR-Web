import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-task14-e2e", name: "Task 14 E2E", status: "active" };
const employee = {
  id: "employee-task14-e2e",
  first_name: "Task",
  last_name: "Tester",
  email: "admin@hrmops.com",
  branch_id: branch.id,
  branches: branch,
  status: "active",
  department: "Operations",
  role: "Staff",
};

async function prepareSession(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript((branchId) => {
    localStorage.setItem("access_token", "playwright-task14-token");
    localStorage.setItem("refresh_token", "playwright-task14-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user-task14-e2e", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) {
      data = {
        app_roles: {
          id: "role-task14-e2e",
          name: "Super Admin",
          category: "admin",
          is_admin: true,
          allowed_modules: ["it-management", "tools"],
        },
      };
    } else if (pathname === "/api/v1/it/management-data") {
      data = { assets: [], tickets: [], employees: [], branches: [branch] };
    } else if (pathname === "/api/v1/tools") {
      data = { tools: [], assignments: [], usages: [], employees: [] };
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  return errors;
}

test("Assets and Tools destinations render from the IT Assets & Tools feature", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await prepareSession(page);

  await page.goto("/assets");
  await expect(page.getByRole("heading", { name: "Asset Category" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^Asset (?!Category|Setting)/ }).click();
  await page.getByRole("button", { name: "Asset Inventory" }).click();
  await expect(page.getByRole("heading", { name: "Asset Inventory" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/tools");
  await expect(page.getByRole("heading", { name: "Tools & Workspace Integrations" })).toBeVisible({ timeout: 15_000 });

  expect(errors).toEqual([]);
});
