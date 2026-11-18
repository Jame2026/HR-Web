import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "OPS SOLUTIONS CO., LTD", status: "active" };
const employee = {
  id: "employee",
  email: "chem@example.test",
  first_name: "Chem",
  last_name: "Khoeurn",
  employee_code: "168",
  status: "active",
  branch_id: branch.id,
  branches: branch,
  position: "Full Stack Developer",
  department: "TECHNOLOGY & DEVELOPMENT",
  division: "",
  work_locations: { id: "site", name: "UNI Building" },
  line_manager: "Yin Loch Linna",
  head_of_department: "",
  employment_type: "FULL-TIME",
  join_date: "2026-08-03",
  avatar_url: "/logo-mark.png",
};

test("Change Status displays the selected employee summary responsively", async ({ page }) => {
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
  await expect(dialog.locator('section[aria-label="EMPLOYEE INFO"]')).toHaveCount(0);
  await dialog.getByPlaceholder("Search...").first().click();
  await dialog.getByRole("button", { name: /Khoeurn Chem/ }).click();

  const summary = dialog.locator('section[aria-label="EMPLOYEE INFO"]');
  await expect(summary).toBeVisible();
  for (const text of ["Khoeurn Chem", "Employed", "168", "Full Stack Developer", "TECHNOLOGY & DEVELOPMENT", "OPS SOLUTIONS CO., LTD", "UNI Building", "03/08/2026", "Yin Loch Linna", "FULL-TIME", "Employee Code", "Position", "Division", "Department", "Business Unit", "Supervisor", "Head of Department", "Site", "Joining Date", "Employee Type"]) {
    await expect(summary.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(summary.getByRole("img", { name: "Khoeurn Chem" })).toBeVisible();
  await page.screenshot({ path: ".tmp/change-status-employee-summary-desktop.png" });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(summary).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const summaryBox = await summary.boundingBox();
  expect(summaryBox?.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: ".tmp/change-status-employee-summary-mobile.png" });
  expect(errors).toEqual([]);
});
