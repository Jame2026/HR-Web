import { expect, test } from "@playwright/test";

const branch = { id: "branch-composer-preview", name: "UNI Holding", status: "active" };
const writes: unknown[] = [];

test("composer matches the reference and preserves preview and broadcast", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript((branchId) => {
    localStorage.setItem("access_token", "composer-preview-token");
    localStorage.setItem("refresh_token", "composer-preview-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "composer-preview-user", email: "admin@example.test", role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = { id: "composer-preview-employee", first_name: "Admin", last_name: "User", email: "admin@example.test", branch_id: branch.id, branches: branch, status: "active", role: "Staff" };
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role-composer-preview", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["announcements", "settings"] } };
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [] };
    else if (pathname === "/api/v1/announcements" && route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      writes.push(body);
      data = { ...body, id: "composer-created-announcement", published_at: new Date().toISOString(), view_count: 0 };
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());

  await page.goto("/announcements");
  await page.getByRole("button", { name: "New Announcement" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Create Broadcast Announcement" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "All Branches (Global)" })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: ".tmp/announcement-composer-desktop.png" });

  await page.getByPlaceholder(/Mandatory System Maintenance/i).fill("Mandatory System Maintenance");
  await page.getByPlaceholder(/Type your company announcement/i).fill("The system will be unavailable this Saturday from 10 PM.");
  await dialog.getByRole("button", { name: "Preview" }).click();
  await expect(dialog.getByText("Card Preview")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Mandatory System Maintenance" })).toBeVisible();
  await dialog.getByRole("button", { name: "Composer", exact: true }).click();
  await dialog.getByRole("button", { name: "Broadcast Notice" }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toMatchObject({ title: "Mandatory System Maintenance", content: "The system will be unavailable this Saturday from 10 PM.", branch_id: null });

  await page.getByRole("button", { name: "New Announcement" }).first().click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: ".tmp/announcement-composer-mobile.png" });
});
