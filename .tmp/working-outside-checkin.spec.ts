import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "UNI Holding", status: "active" };
const employee = {
  id: "emp-1", employee_code: "EMP001", email: "admin@example.test",
  first_name: "Testing", last_name: "Twelve", display_name: "12 Testing",
  status: "active", branch_id: branch.id, branches: branch,
  position: "HR Officer", role: "HR Officer", employee_level: "Officer",
  department: "ADMIN", avatar_url: null,
};

const records: any[] = [];

async function boot(page: any, opts: { denied?: boolean } = {}) {
  await page.addInitScript((denied: boolean) => {
    localStorage.setItem("access_token", "token");
    localStorage.setItem("refresh_token", "refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    const mode = denied ? "denied" : "granted";
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success: any, error: any) {
          if (mode === "denied") {
            error({ code: 1, message: "denied" });
            return;
          }
          success({ coords: { latitude: 11.5564, longitude: 104.9282, accuracy: 12 } });
        },
      },
    });
  }, Boolean(opts.denied));

  await page.route("**/api/v1/**", async (route: any) => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    let data: unknown = [];

    if (pathname.endsWith("/auth/me")) data = { id: "user", email: employee.email, role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = employee;
    else if (pathname.endsWith("/working-outside/check-in") && method === "POST") {
      const body = JSON.parse(route.request().postData() || "{}");
      const record = {
        id: "wo-1", employee_id: employee.id, title: body.reason || "Working Outside",
        work_status: "checked_in", work_checked_in_at: "2026-02-01T08:00:00.000Z",
        work_checked_out_at: null, work_lat: body.latitude, work_lng: body.longitude,
        work_accuracy_m: body.accuracy_m, work_address: body.address,
        work_image_url: null, work_media_urls: body.media_urls ?? null,
        work_type: "Outside Work", status: "in_progress",
        employees: employee, created_at: "2026-02-01T08:00:00.000Z",
      };
      records.unshift(record);
      data = record;
    } else if (pathname.endsWith("/working-outside/check-out") && method === "POST") {
      const body = JSON.parse(route.request().postData() || "{}");
      const record = records.find((r) => r.id === body.record_id);
      if (record) {
        record.work_status = "checked_out";
        record.work_checked_out_at = "2026-02-01T10:30:00.000Z";
        record.work_check_out_lat = body.latitude;
        record.work_check_out_lng = body.longitude;
        record.status = "done";
      }
      data = record ?? {};
    } else if (pathname.endsWith("/working-outside") && method === "GET") {
      data = records;
    } else if (pathname.endsWith("/missions/types")) data = [];
    else if (pathname.endsWith("/reference/branches")) data = [branch];
    else if (pathname.endsWith("/reference/my-role")) data = {
      app_roles: {
        id: "role", name: "Super Admin", category: "admin", is_admin: true,
        allowed_modules: ["working-outside", "attendance"], is_working_outside_admin: true,
      },
    };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.includes("/employees/directory")) data = [];

    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/api/v1/storage/**", (route: any) =>
    route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ success: true, data: { uploadUrl: "https://s3.test/upload", publicUrl: "https://s3.test/file.pdf" } }),
    }));
  await page.route("https://s3.test/**", (route: any) => route.fulfill({ status: 200, body: "ok" }));
  await page.route("**/*.supabase.co/**", (r: any) => r.abort());
}

const pdf = { name: "evidence.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") };

test("three-step check-in then check-out", async ({ page }) => {
  await boot(page);
  await page.goto("/working-outside");
  await expect(page.getByRole("heading", { name: "Working Outside" })).toBeVisible();

  await page.getByRole("button", { name: "Check In" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Working Outside Check In" })).toBeVisible();

  // Step 1: GPS gate
  await expect(dialog.getByText("Location not captured yet")).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("Capture a valid GPS location before continuing.")).toBeVisible();

  await dialog.getByRole("button", { name: "Recapture GPS" }).click();
  await expect(dialog.getByText("Location captured")).toBeVisible({ timeout: 8000 });
  await expect(dialog.getByText(/GPS successfully captured/)).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();

  // Step 2: reason gate
  const textarea = dialog.getByLabel(/^Reason/);
  await expect(textarea).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("Enter a reason for working outside.")).toBeVisible();
  await textarea.fill("Client meeting at their office");

  // Back navigation preserves the reason
  await dialog.getByRole("button", { name: "Back" }).click();
  await expect(dialog.getByText("Location captured")).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(textarea).toHaveValue("Client meeting at their office");

  await dialog.getByRole("button", { name: "Continue" }).click();

  // Step 3: attachment + explicit confirmation
  await expect(dialog.getByRole("heading", { name: "Upload & Confirm Check In" })).toBeVisible();
  const submit = dialog.getByRole("button", { name: "Confirm Check In" });
  await expect(submit).toBeDisabled();
  await dialog.locator('input[type="file"]').setInputFiles(pdf);
  await expect(dialog.getByText("evidence.pdf")).toBeVisible();
  await expect(submit).toBeDisabled();
  await dialog.getByRole("checkbox").check();
  await expect(submit).toBeEnabled();
  await submit.click();

  // Closes, banner appears, action flips to Check Out, no reload
  await expect(dialog).toBeHidden({ timeout: 10000 });
  await expect(page.getByRole("button", { name: "Check Out" })).toBeVisible({ timeout: 8000 });
  await expect(page.getByText("Client meeting at their office").first()).toBeVisible();
  await page.screenshot({ path: ".tmp/wo-checked-in.png", fullPage: true });

  // Check out
  await page.getByRole("button", { name: "Check Out" }).click();
  const outDialog = page.getByRole("dialog");
  await expect(outDialog.getByRole("heading", { name: "Working Outside Check Out" })).toBeVisible();
  await outDialog.getByRole("button", { name: "Recapture GPS" }).click();
  await expect(outDialog.getByText("Location captured")).toBeVisible({ timeout: 8000 });
  const confirmOut = outDialog.getByRole("button", { name: "Confirm Check Out" });
  await expect(confirmOut).toBeDisabled();
  await outDialog.getByRole("checkbox").check();
  await expect(confirmOut).toBeEnabled();
  await confirmOut.click();
  await expect(outDialog).toBeHidden({ timeout: 10000 });

  // Session completed and duration recorded
  const session = records[0];
  expect(session.work_status).toBe("checked_out");
  expect(session.work_check_out_lat).toBeCloseTo(11.5564, 3);
});

test("denied GPS shows an actionable error and blocks progress", async ({ page }) => {
  await boot(page, { denied: true });
  await page.goto("/working-outside");
  await page.getByRole("button", { name: "Check In" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Recapture GPS" }).click();
  await expect(dialog.getByText(/Location access was denied/)).toBeVisible({ timeout: 8000 });
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("Capture Current Work Site GPS")).toBeVisible();
  await page.screenshot({ path: ".tmp/wo-gps-denied.png", fullPage: true });
});

test("cancel closes without creating a session", async ({ page }) => {
  await boot(page);
  const before = records.length;
  await page.goto("/working-outside");
  await page.getByRole("button", { name: "Check In" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(records.length).toBe(before);
});
