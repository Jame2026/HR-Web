import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-task13-e2e", name: "Task 13 E2E", status: "active" };
const employee = {
  id: "employee-task13-e2e",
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
    localStorage.setItem("access_token", "playwright-task13-token");
    localStorage.setItem("refresh_token", "playwright-task13-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user-task13-e2e", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) {
      data = {
        app_roles: {
          id: "role-task13-e2e",
          name: "Super Admin",
          category: "admin",
          is_admin: true,
          allowed_modules: ["documents"],
        },
      };
    } else if (pathname === "/api/v1/documents") data = { documents: [], folders: [] };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  return errors;
}

test("Documents destination loads its library and upload UI from the migrated feature", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await prepareSession(page);

  await page.goto("/documents");
  await expect(page.getByRole("heading", { name: /Corporate Knowledge & Files/ })).toBeVisible({ timeout: 15_000 });
  const uploadButton = page.getByRole("button", { name: /Upload Document$/ }).first();
  await expect(uploadButton).toBeVisible();
  await uploadButton.click();
  await expect(page.getByRole("heading", { name: "Upload Corporate Document" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  expect(errors).toEqual([]);
});
