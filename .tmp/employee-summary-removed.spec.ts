import { expect, test } from "@playwright/test";

test("employee directory renders without summary metric cards", async ({ page }) => {
  const branch = { id: "branch", name: "Main Office", status: "active" };
  const employee = {
    id: "employee",
    employee_code: "EMP-001",
    email: "admin@example.test",
    first_name: "Admin",
    last_name: "User",
    status: "active",
    branches: branch,
  };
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
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["employees", "settings"], employees_manage: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());

  await page.goto("/employees");
  await expect(page.getByRole("heading", { name: "Employees", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Employee directory", exact: true })).toBeVisible();
  await expect(page.getByText("EMP-001", { exact: true })).toBeVisible();
  for (const label of ["Total employees", "Active employees", "Onboarding", "Business units"]) {
    await expect(page.getByText(label, { exact: true })).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
