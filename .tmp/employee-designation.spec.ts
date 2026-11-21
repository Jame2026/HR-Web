import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-1", name: "Main Office", status: "active", location: null };

const employee = {
  id: "emp-1",
  first_name: "Sokha",
  last_name: "Chan",
  display_name: "Chan Sokha",
  full_name: "Chan Sokha",
  kh_name: null,
  email: "chan.sokha@example.test",
  employee_code: "EMP-001",
  biometric_user_id: "001",
  role: "Senior HR & Admin Officer",
  position: "Senior HR & Admin Officer",
  employee_level: "Senior",
  department: "Human Resources",
  division: "Administration",
  status: "active",
  site: "Phnom Penh HQ",
  employment_type: "full_time",
  join_date: "2024-03-01",
  branch_id: branch.id,
  branches: { id: branch.id, name: branch.name },
};

async function boot(page: Page) {
  await page.addInitScript(
    (branchId) => {
      localStorage.setItem("access_token", "designation-token");
      localStorage.setItem("refresh_token", "designation-refresh");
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
      data = employee;
    } else if (pathname.endsWith("/reference/my-role")) {
      data = {
        app_roles: {
          id: "role-1",
          name: "Super Admin",
          category: "admin",
          is_admin: true,
          allowed_modules: ["self-service", "employees", "leave", "missions", "working-outside", "payroll"],
          employees_manage: true,
        },
      };
    } else if (pathname.endsWith("/reference/my-role-branch")) {
      data = branch;
    } else if (pathname.endsWith("/reference/branches")) {
      data = [branch];
    } else if (pathname.endsWith("/employees/directory")) {
      data = [employee];
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });

  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/self-service");
}

test("topbar employee search shows position with its level", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page);

  await page.getByRole("button", { name: /Search employees, modules/ }).click();
  const input = page.locator("#topbar-search");
  await expect(input).toBeVisible();
  await input.fill("Sokha");

  await expect(page.getByText("Senior HR & Admin Officer (Senior)")).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: ".tmp/employee-designation-global-search.png" });
});

test("searching by the level finds the employee", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page);

  await page.getByRole("button", { name: /Search employees, modules/ }).click();
  const input = page.locator("#topbar-search");
  await input.fill("senior");

  await expect(page.getByText("Senior HR & Admin Officer (Senior)")).toBeVisible({ timeout: 15_000 });
});
