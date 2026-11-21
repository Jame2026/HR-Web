import { expect, test, type Locator } from "@playwright/test";

const branch = { id: "branch", name: "Main Office", status: "active" };
const employee = {
  id: "employee",
  employee_code: "EMP001",
  email: "admin@example.test",
  first_name: "Admin",
  last_name: "User",
  status: "active",
  branch_id: branch.id,
  branches: branch,
  work_locations: null,
};

async function visualStyles(locator: Locator) {
  return locator.evaluate((element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      width: style.width,
      maxHeight: style.maxHeight,
      borderRadius: style.borderRadius,
      backgroundColor: style.backgroundColor,
      borderColor: style.borderColor,
      padding: style.padding,
    };
  });
}

test("Change Status import uses Employee dialog UI and preserves upload flow", async ({ page }) => {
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

  await page.goto("/employees");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const employeeDialog = page.getByRole("dialog", { name: "Import Employees" });
  await expect(employeeDialog).toBeVisible();
  const employeeDialogStyles = await visualStyles(employeeDialog);
  const employeeDropzoneStyles = await visualStyles(employeeDialog.locator("input[type=file]").locator(".."));
  await employeeDialog.getByRole("button", { name: "Close import" }).click();

  await page.goto("/change-statuses");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import Employee Change Status" });
  await expect(dialog).toBeVisible();
  expect(await visualStyles(dialog)).toEqual(employeeDialogStyles);
  const dropzone = dialog.locator("input[type=file]").locator("..");
  expect(await visualStyles(dropzone)).toEqual(employeeDropzoneStyles);
  await expect(dialog.getByRole("button", { name: "Template (.xlsx)" })).toBeVisible();
  await expect(dialog.getByText("Upload Spreadsheet", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Preview & Confirm", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Need a formatted template with all required columns?")).toHaveCount(0);
  await page.screenshot({ path: ".tmp/change-status-import-upload.png", fullPage: true });

  const downloadEvent = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Template (.xlsx)" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("employee_change_status_import_template.xlsx");

  await dialog.locator("input[type=file]").setInputFiles({
    name: "change-status.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Effective date,Status Type,Employee Code,Employee Name,Position\n20/11/2026,Promotion,EMP001,User Admin,Senior Staff\n"),
  });
  await expect(dialog.getByText("Preview & Confirm", { exact: true })).toHaveClass(/text-primary/);
  await expect(dialog.getByRole("button", { name: "Confirm & Import ( 1 Valid)" })).toBeEnabled();
  await expect(dialog.getByText("Senior Staff", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Ready", { exact: true })).toBeVisible();
  await page.screenshot({ path: ".tmp/change-status-import-preview.png", fullPage: true });

  await dialog.getByRole("button", { name: /Choose Different File/ }).click();
  await expect(dialog.locator("input[type=file]")).toBeAttached();
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await dialog.getByRole("button", { name: "Close import" }).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});
