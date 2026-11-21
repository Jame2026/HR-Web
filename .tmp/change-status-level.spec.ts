import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-1", name: "UNI Holding", status: "active", location: null };

const employee = {
  id: "emp-1",
  first_name: "Dararith",
  last_name: "Thong",
  display_name: "Thong Dararith",
  full_name: "Thong Dararith",
  email: "dararith@example.test",
  employee_code: "117",
  biometric_user_id: "117",
  role: "Senior HR & Admin Officer",
  position: "Senior HR & Admin Officer",
  employee_level: "Senior",
  department: "ADMINISTRATION",
  division: "HR & ADMIN",
  status: "active",
  site: "UNI Building",
  employment_type: "full_time",
  contract_type: "2-YEAR FDC",
  branch_id: branch.id,
  branches: { id: branch.id, name: branch.name },
  join_date: "2026-10-01",
};

const movement = (
  id: string,
  title: string,
  effective: string,
  newValues: Record<string, unknown>,
) => ({
  id,
  employee_id: employee.id,
  movement_type: title === "Join" ? "join" : title.toLowerCase(),
  title,
  effective_date: effective,
  previous_values: {},
  new_values: newValues,
  remarks: "",
  employees: employee,
});

const movements = [
  movement("mv-1", "Transfer", "2026-12-01", {
    division: "FINANCE",
    department: "OPERATIONS",
    position: "C&B Supervisor",
    employee_level: "Supervisor",
    bu_full_name: "PINEX PRO CO., LTD",
    site: "Pinex Pro",
    contract_type: "2-YEAR FDC",
  }),
  movement("mv-2", "Promotion", "2026-11-01", {
    division: "HR & ADMIN",
    department: "ADMINISTRATION",
    position: "Senior HR & Admin Officer",
    employee_level: "Senior",
    bu_full_name: "UNI Holding",
    site: "UNI Building",
    contract_type: "2-YEAR FDC",
  }),
  movement("mv-3", "Join", "2026-10-01", {
    division: "HR & ADMIN",
    department: "GREEN ZONE",
    position: "Assistant Stylist",
    bu_full_name: "UNI Holding",
    site: "UNI Building",
    contract_type: "5 YEARS FDC",
  }),
];

async function boot(page: Page) {
  await page.addInitScript(
    (branchId) => {
      localStorage.setItem("access_token", "change-status-level-token");
      localStorage.setItem("refresh_token", "change-status-level-refresh");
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
          allowed_modules: ["employees", "change-statuses", "self-service"],
          employees_manage: true,
        },
      };
    } else if (pathname.endsWith("/reference/my-role-branch")) {
      data = branch;
    } else if (pathname.endsWith("/reference/branches")) {
      data = [branch];
    } else if (pathname.endsWith("/employees/directory")) {
      data = [employee];
    } else if (pathname.endsWith("/hr/movements")) {
      data = movements;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });

  await page.route("**/*.supabase.co/**", (route) => route.abort());
  await page.goto("/change-statuses");
}

test("change status rows show the position with its level", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page);

  const promotionRow = page.getByRole("row").filter({ hasText: "Promotion" });
  await expect(promotionRow).toBeVisible({ timeout: 20_000 });
  await expect(promotionRow.getByText("Senior HR & Admin Officer (Senior)")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Transfer" }).getByText("C&B Supervisor (Supervisor)")).toBeVisible();
  // A record whose snapshot has no level falls back to the employee level, matching the
  // Employee Level column. Never renders "(undefined)" or an empty pair.
  await expect(page.getByRole("row").filter({ hasText: "Join" }).getByText("Assistant Stylist (Senior)")).toBeVisible();

  await page.screenshot({ path: ".tmp/change-status-level-rows.png", fullPage: false });
});

test("opening a change status record shows the level beside the position", async ({ page }) => {
  test.setTimeout(120_000);
  await boot(page);

  const promotionRow = page.getByRole("row").filter({ hasText: "Promotion" });
  await expect(promotionRow).toBeVisible({ timeout: 20_000 });
  await promotionRow.getByRole("button", { name: /Actions for/ }).click();
  await page.getByText("View this change status").click();

  // The detail page is its own screen, showing the record's snapshot position + level.
  await expect(page.getByRole("heading", { name: "View Employee Change Status Detail" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Senior HR & Admin Officer (Senior)").first()).toBeVisible();
  await expect(page.getByText("EMPLOYEE INFO")).toBeVisible();
  await page.screenshot({ path: ".tmp/change-status-level-detail.png" });
});
