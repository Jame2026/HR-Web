import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "UNI Holding", status: "active" };
const employee = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch, position: "HR Officer", department: "ADMIN & FINANCE" };

test("Create Entitlement Rule uses the full-page Change Status shell", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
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
    else if (pathname.endsWith("/reference/leave-entitlement-rules")) data = [
      { id: "r1", code: "Expat", name: "Expat", leave_type_codes: ["AL", "SL", "SP", "ML", "CL"], total_employee: 2, remark: "", status: "Active" },
    ];
    else if (pathname.endsWith("/reference/leave-types/settings")) data = [
      { id: "t1", name: "Annual Leave", code: "AL", is_active: true, period_type: "daily" },
      { id: "t2", name: "Sick Leave", code: "SL", is_active: true, period_type: "daily" },
      { id: "t3", name: "Unpaid Leave", code: "UL", is_active: true, period_type: "daily" },
      { id: "t4", name: "Maternity Leave", code: "ML", is_active: true, period_type: "daily" },
      { id: "t5", name: "Special Leave", code: "SP", is_active: true, period_type: "daily" },
    ];
    else if (pathname.endsWith("/reference/leave-approval-groups")) data = [];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["leave"], leave_approve: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (r) => r.abort());

  await page.goto("/leave");
  await page.getByRole("button", { name: "Leave settings" }).click();
  await page.getByRole("menuitem", { name: "Leave Setting" }).click();
  await page.getByRole("button", { name: "Leave Entitlement Rule", exact: true }).click();
  await page.getByRole("button", { name: "Add Entitlement Rule" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  // Full-page panel, not a centered small dialog: it starts at the sidebar edge and fills the height.
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.height).toBeGreaterThan(viewport.height * 0.6);
  expect(box.width).toBeGreaterThan(viewport.width * 0.5);

  await expect(dialog.getByRole("heading", { name: "Create Entitlement Rule" })).toBeVisible();
  // Sticky header: title + Back button, with the Back button not overlapping the title.
  const header = dialog.locator(":scope > div").first();
  const backBtn = header.locator("button").first();
  await expect(backBtn).toBeVisible();
  await expect(backBtn).toHaveText(/Back/);
  const headingBox = (await dialog.getByRole("heading", { name: "Create Entitlement Rule" }).boundingBox())!;
  const backBox = (await backBtn.boundingBox())!;
  expect(backBox.x).toBeGreaterThan(headingBox.x + headingBox.width);

  // Section cards in the Change Status style.
  for (const title of ["ENTITLEMENT RULE INFO", "APPLICABLE LEAVE TYPES", "REMARK"]) {
    await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
  }

  // 36px controls, 6px radius.
  const codeInput = dialog.getByPlaceholder("e.g. Expat, Local, Executive");
  await expect(codeInput).toBeVisible();
  const inputBox = (await codeInput.boundingBox())!;
  expect(Math.round(inputBox.height)).toBe(36);
  const radius = await codeInput.evaluate((el) => getComputedStyle(el).borderRadius);
  expect(radius).toBe("6px");

  // Save disabled until a code is entered.
  const save = dialog.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await codeInput.fill("Senior");
  await expect(save).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Discard" })).toBeEnabled();

  // Leave-code toggles work.
  const ul = dialog.getByRole("button", { name: "UL" });
  await ul.click();
  await expect(dialog.getByText(/Selected codes:/)).toBeVisible();

  await page.screenshot({ path: ".tmp/leave-entitlement-form.png", fullPage: true });
  expect(errors).toEqual([]);
});
