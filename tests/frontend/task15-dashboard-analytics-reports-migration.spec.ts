import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-task15-e2e", name: "Task 15 E2E", status: "active" };
const employee = {
  id: "employee-task15-e2e",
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
    localStorage.setItem("access_token", "playwright-task15-token");
    localStorage.setItem("refresh_token", "playwright-task15-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) {
      data = { id: "user-task15-e2e", email: employee.email, role: "Super Admin", user_metadata: { display_name: "Task Tester" } };
    } else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) {
      data = {
        app_roles: {
          id: "role-task15-e2e",
          name: "Super Admin",
          category: "admin",
          is_admin: true,
          allowed_modules: ["dashboard", "analytics", "reports"],
        },
      };
    } else if (pathname === "/api/v1/dashboard/company") {
      data = {
        branches: [branch], employees: [], onboarding: [], leaveRequests: [], notifications: [], jobs: [],
        candidates: [], announcements: [], attendance: [], training: [], disciplinary: [], offboarding: [],
      };
    } else if (pathname === "/api/v1/analytics/branch") {
      data = {
        employees: [], leaveRequests: [], payroll: [], jobs: [], candidates: [], offboarding: [], expenses: [],
        itAssets: [], itTickets: [], benefitEnrollments: [], benefitPlans: [],
      };
    } else if (pathname === "/api/v1/analytics/report-filters") data = { departments: [] };
    else if (pathname === "/api/v1/reference/managed-shifts") data = { shifts: [], assignments: [] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  return errors;
}

test("Dashboard, Analytics, and Reports routes render from their migrated feature", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await prepareSession(page);

  await page.goto("/dashboard");
  await expect(page.getByText("EXECUTIVE DASHBOARD")).toBeVisible({ timeout: 15_000 });

  await page.goto("/analytics");
  await expect(page.getByRole("heading", { name: "Analytics Dashboard" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Reports & Export Center" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Attendance Schedules").first()).toBeVisible();

  expect(errors).toEqual([]);
});
