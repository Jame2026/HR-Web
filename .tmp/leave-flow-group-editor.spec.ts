import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "UNI Holding", status: "active" };
const employee = { id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User", status: "active", branch_id: branch.id, branches: branch, position: "HR Officer", department: "ADMIN & FINANCE" };

test("Create Leave Approval Flow Group follows the Change Status template", async ({ page }) => {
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
    else if (pathname.endsWith("/reference/work-locations")) data = [{ id: "loc", name: "UNI Building", branch_id: branch.id }];
    else if (pathname.endsWith("/reference/departments")) data = [{ name: "ADMIN & FINANCE" }, { name: "OPS" }];
    else if (pathname.endsWith("/reference/positions")) data = [{ name: "HR Officer" }, { name: "Accounting Officer" }];
    else if (pathname.endsWith("/reference/leave-approval-groups")) data = [];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["leave"], leave_approve: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (r) => r.abort());

  await page.goto("/leave");
  await page.getByRole("button", { name: "Leave settings" }).click();
  await page.getByRole("menuitem", { name: "Leave Setting" }).click();
  await page.getByRole("button", { name: "Approval Flow", exact: true }).click();
  await page.getByRole("button", { name: "Add Leave Approval Flow" }).click();

  await expect(page.getByRole("heading", { name: "Create Leave Approval Flow Group" })).toBeVisible();

  // Three Change Status-style section cards with sky uppercase headings.
  const headings = page.locator("section h3");
  await expect(headings).toHaveCount(3);
  expect(await headings.allTextContents()).toEqual([
    "LEAVE APPROVAL FLOW GROUP INFO",
    "APPROVAL FLOW INFO",
    "APPROVAL STEPS",
  ]);
  for (const h of await headings.all()) {
    const color = await h.evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe("rgb(2, 132, 199)");
    expect(await h.evaluate((el) => getComputedStyle(el).textTransform)).toBe("uppercase");
  }

  // 36px / 6px controls, matching Change Status.
  const flowName = page.getByPlaceholder("e.g. UNI Holding Approval Flow");
  const inputBox = (await flowName.boundingBox())!;
  expect(Math.round(inputBox.height)).toBe(36);
  expect(await flowName.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("6px");

  // The multi-select trigger sits on the same 36px baseline.
  const buTrigger = page.locator('[role="button"]').filter({ hasText: "Select Business Unit / Company" }).first();
  const triggerBox = (await buTrigger.boundingBox())!;
  expect(Math.round(triggerBox.height)).toBeGreaterThanOrEqual(36);
  expect(await buTrigger.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("6px");

  // Labels align in the Change Status FieldRow column.
  const label = page.locator("label", { hasText: "Flow Name" }).first();
  const labelBox = (await label.boundingBox())!;
  expect(labelBox.x).toBeLessThan(inputBox.x);
  expect(Math.abs(labelBox.y + labelBox.height / 2 - (inputBox.y + inputBox.height / 2))).toBeLessThan(4);

  // Steps table with the "+" add-step action, and the Apply To footer.
  await expect(page.locator('button[title="Add flow step"]')).toBeVisible();
  await expect(page.getByText("No records found")).toBeVisible();
  await expect(page.getByText("Apply To:")).toBeVisible();

  // Save / Discard footer.
  const submit = page.locator('form button[type="submit"]');
  await expect(submit).toBeVisible();
  await expect(submit).toContainText("Save");
  await expect(page.locator('form button[type="button"]').filter({ hasText: "Discard" })).toBeVisible();

  await page.screenshot({ path: ".tmp/leave-flow-group-editor.png", fullPage: true });
  expect(errors).toEqual([]);
});
