import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-task16-e2e", name: "Task 16 E2E", status: "active" };
const employee = {
  id: "employee-task16-e2e", first_name: "Task", last_name: "Tester", email: "admin@hrmops.com",
  branch_id: branch.id, branches: branch, status: "active", department: "Operations", role: "Staff",
};
const notification = {
  id: "notification-task16-e2e", title: "Company update", message: "Open the announcement",
  type: "info", source: "announcements", entity_id: "announcement-task16-e2e",
  recipient_user_id: "user-task16-e2e", branch_id: branch.id, is_read: false,
  created_at: new Date().toISOString(),
};

async function prepareSession(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.addInitScript((branchId) => {
    localStorage.setItem("access_token", "playwright-task16-token");
    localStorage.setItem("refresh_token", "playwright-task16-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user-task16-e2e", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) {
      data = { app_roles: { id: "role-task16-e2e", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["notifications", "announcements", "settings"] } };
    } else if (pathname === "/api/v1/notifications") data = searchParams.get("unread") === "true" ? [notification] : [notification];
    else if (pathname === "/api/v1/announcements") data = [];
    else if (pathname === "/api/v1/announcements/acknowledgements") data = [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  return errors;
}

test("Notifications and Announcements routes, unread row, and announcement deep link work", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await prepareSession(page);

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible({ timeout: 15_000 });
  const announcementNotification = page.getByText("Company update", { exact: true }).last();
  await expect(announcementNotification).toBeVisible();
  await announcementNotification.click();
  await expect(page).toHaveURL(/\/announcements\?highlight=announcement-task16-e2e/);
  await expect(page.getByRole("heading", { name: /Company Announcements/ })).toBeVisible({ timeout: 15_000 });

  await page.goto("/announcements");
  await expect(page.getByRole("heading", { name: /Company Announcements/ })).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);
});
