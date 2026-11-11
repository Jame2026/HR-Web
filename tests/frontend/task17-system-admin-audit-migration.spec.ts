import { expect, test, type Page } from "@playwright/test";

const branch = { id: "branch-task17-e2e", name: "Task 17 E2E", status: "active" };
const employee = {
  id: "employee-task17-e2e", first_name: "Task", last_name: "Tester", email: "admin@hrmops.com",
  branch_id: branch.id, branches: branch, status: "active", department: "Operations", role: "Staff",
};

async function prepareSession(page: Page, isAdmin = true) {
  const errors: string[] = [];
  const binRows = [
    { id: "task17-restore", name: "Restore fixture", location: "Local test", status: "inactive", deleted_at: "2026-11-01T12:00:00.000Z", deleted_by: "task17@example.com" },
    { id: "task17-delete", name: "Delete fixture", location: "Local test", status: "inactive", deleted_at: "2026-11-02T12:00:00.000Z", deleted_by: "task17@example.com" },
  ];
  const settingsWrites: unknown[] = [];
  const restoreRequests: string[] = [];
  const deleteRequests: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.addInitScript((branchId) => {
    localStorage.setItem("access_token", "playwright-task17-token");
    localStorage.setItem("refresh_token", "playwright-task17-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", branchId);
  }, branch.id);
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "user-task17-e2e", email: isAdmin ? employee.email : "regular.task17@example.com", role: isAdmin ? "Super Admin" : "Employee" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/reference/my-role")) {
      data = { app_roles: { id: "role-task17-e2e", name: isAdmin ? "Super Admin" : "Employee", category: isAdmin ? "admin" : "employee", is_admin: isAdmin, allowed_modules: isAdmin ? ["admin", "settings", "recycle-bin", "audit-log"] : ["employees"] } };
    } else if (pathname === "/api/v1/recycle-bin") data = { branches: [...binRows] };
    else if (pathname.startsWith("/api/v1/recycle-bin/branches/") && pathname.endsWith("/restore")) {
      const id = pathname.split("/").at(-2)!;
      restoreRequests.push(id);
      binRows.splice(binRows.findIndex((row) => row.id === id), 1);
    } else if (pathname.startsWith("/api/v1/recycle-bin/branches/") && route.request().method() === "DELETE") {
      const id = pathname.split("/").at(-1)!;
      deleteRequests.push(id);
      binRows.splice(binRows.findIndex((row) => row.id === id), 1);
    } else if (pathname === "/api/v1/audit-logs") data = [
      { id: "task17-log-created", module: "employees", action: "created", entity_type: "employee", entity_id: "fixture-1", actor_name: "Task Tester", actor_role: "Super Admin", description: "Task17 created fixture", metadata: {}, created_at: "2026-11-10T10:00:00.000Z", branch_id: branch.id, branches: branch },
      { id: "task17-log-updated", module: "settings", action: "updated", entity_type: "system_setting", entity_id: "fixture-2", actor_name: "Task Tester", actor_role: "Super Admin", description: "Task17 updated fixture", metadata: {}, created_at: "2026-11-09T10:00:00.000Z", branch_id: branch.id, branches: branch },
    ];
    else if (pathname === "/api/v1/settings/system" && route.request().method() === "PUT") {
      settingsWrites.push(route.request().postDataJSON());
      data = { written: route.request().postDataJSON()?.entries?.length ?? 0 };
    } else if (pathname === "/api/v1/settings/system") data = [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/api/settings/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({}) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
  return { errors, binRows, settingsWrites, restoreRequests, deleteRequests };
}

test("System administration and audit destinations load from the migrated feature", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const { errors } = await prepareSession(page);

  await page.goto("/admin?tab=users");
  await expect(page.getByRole("heading", { name: "Super Admin Portal" })).toBeVisible({ timeout: 15_000 });

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible({ timeout: 15_000 });
  await page.locator("main button").filter({ hasText: "Notifications" }).click();
  await expect(page.getByRole("heading", { name: "Event Notifications" })).toBeVisible();

  await page.goto("/recycle-bin");
  await expect(page.getByRole("heading", { name: "Recycle Bin", exact: true })).toBeVisible({ timeout: 15_000 });

  await page.goto("/audit-log");
  await expect(page.getByRole("heading", { name: "Activity Audit Log" })).toBeVisible({ timeout: 15_000 });

  expect(errors).toEqual([]);
});

test("non-admin users are denied access to the Admin Portal", async ({ page }) => {
  await prepareSession(page, false);
  await page.goto("/admin?tab=users");
  await expect(page.getByText("You don't have permission to access the admin portal.")).toBeVisible({ timeout: 15_000 });
  await page.goto("/audit-log");
  await expect(page.getByText("You don't have permission to access this module.")).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("You don't have permission to access this module.")).toBeVisible();
});

test("settings changes save through the API", async ({ page }) => {
  const { settingsWrites, errors } = await prepareSession(page);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible();
  await page.locator("main button").filter({ hasText: "Notifications" }).click();
  await page.locator("main input[type=checkbox]").first().check();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect.poll(() => settingsWrites.length).toBeGreaterThan(0);
  expect(settingsWrites[0]).toMatchObject({ entries: [expect.objectContaining({ key: expect.any(String), value: "true" })] });
  expect(errors).toEqual([]);
});

test("audit search filters results and Clear all restores the list", async ({ page }) => {
  const { errors } = await prepareSession(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/audit-log");
  await expect(page.getByText("Task17 created fixture")).toBeVisible();
  await expect(page.getByText("Task17 updated fixture")).toBeVisible();
  await page.getByPlaceholder("Search logs, actor, BU, reason...").fill("Task17 created");
  await expect(page.getByText("Task17 created fixture")).toBeVisible();
  await expect(page.getByText("Task17 updated fixture")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByText("Task17 updated fixture")).toBeVisible();
  expect(errors).toEqual([]);
});

test("recycle-bin restore and delete confirmation call their corresponding APIs", async ({ page }) => {
  const { binRows, restoreRequests, deleteRequests, errors } = await prepareSession(page);
  await page.goto("/recycle-bin");
  await expect(page.getByText("Restore fixture", { exact: true })).toBeVisible();
  const restoreRow = page.getByRole("row").filter({ hasText: "Restore fixture" });
  await restoreRow.locator("button[title=\"Actions\"]").click();
  await restoreRow.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Restore fixture", { exact: true })).toHaveCount(0);
  expect(restoreRequests).toEqual(["task17-restore"]);

  const deleteRow = page.getByRole("row").filter({ hasText: "Delete fixture" });
  await deleteRow.locator("button[title=\"Actions\"]").click();
  await deleteRow.getByRole("button", { name: "Delete forever" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Delete forever" }).click();
  await expect(page.getByText("Delete fixture", { exact: true })).toHaveCount(0);
  expect(deleteRequests).toEqual(["task17-delete"]);
  expect(binRows).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("public health probe works and admin pages remain usable on mobile", async ({ page }) => {
  const { errors } = await prepareSession(page);
  const health = await page.request.get("/health");
  expect(health.ok()).toBeTruthy();
  expect(await health.json()).toMatchObject({ success: true, data: { status: "healthy" } });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible();
  await page.goto("/admin?tab=users");
  await expect(page.getByRole("heading", { name: "Super Admin Portal" })).toBeVisible();
  await page.goto("/recycle-bin");
  await expect(page.getByRole("heading", { name: "Recycle Bin", exact: true })).toBeVisible();
  await page.goto("/audit-log");
  await expect(page.getByRole("heading", { name: "Activity Audit Log" })).toBeVisible();
  await expect(page.getByText("Coming Soon", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});



