import { expect, test } from "@playwright/test";

const branch = { id: "branch-change-status", name: "Main Office", status: "active", location: null };
const employee = { id: "employee-change-status", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch, work_locations: null, position: "Manager", head_of_department: "Sokha Department", head_of_department_id: "department-head-id" };

test("Change Status displays division and department heads below Supervisor Name", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript((branchId) => {
    localStorage.setItem("access_token", "change-status-token");
    localStorage.setItem("refresh_token", "change-status-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input.url;
      if (url.includes("/reference/divisions")) {
        (window as unknown as { divisionFetchCache?: string }).divisionFetchCache = init?.cache;
      }
      return originalFetch(input, init);
    };
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "change-status-user", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me") || pathname.endsWith("/employees/directory") || pathname.endsWith("/employees/approval-options")) data = pathname.endsWith("/me") ? employee : [employee];
    else if (pathname.endsWith("/reference/branches") || pathname.endsWith("/reference/my-role-branch")) data = pathname.endsWith("/branches") ? [branch] : branch;
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role-change-status", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["employees", "change-statuses", "settings"], employees_manage: true } };
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    else if (pathname.endsWith("/reference/divisions")) data = [{ id: "division-testing", name: "TESTING", head_of_division_id: null, head_of_division_name: "Chem", status: "active" }];
    else if (pathname.endsWith("/reference/departments")) data = [{ id: "department-engineering", name: "Engineering", head_of_department_id: "department-head-id", head_of_department_name: "Sokha Department", status: "active" }];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());

  await page.goto("/change-statuses");
  await page.getByRole("button", { name: "Change Status", exact: true }).click();
  await page.getByRole("button", { name: "Create New Change Status" }).click();
  await expect(page.getByRole("heading", { name: "Create Change Status" })).toBeVisible();
  await page.getByPlaceholder("Search...").first().click();
  await page.getByRole("button", { name: /Admin User/ }).click();
  const headTrigger = page.getByRole("button", { name: "Search / Select Head of Div. / Depart...." });
  await expect(headTrigger).toBeVisible();
  await headTrigger.click();
  await expect(page.getByRole("option", { name: /Chem · Head of Division TESTING/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Sokha Department · Head of Department Engineering/ })).toBeVisible();
  await page.getByRole("option", { name: /Chem · Head of Division TESTING/ }).click();
  await expect(page.getByRole("button", { name: /Chem/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { divisionFetchCache?: string }).divisionFetchCache)).toBe("no-store");
  await page.screenshot({ path: ".tmp/change-status-leadership.png" });
});
