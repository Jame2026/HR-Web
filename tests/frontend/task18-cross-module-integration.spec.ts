import { expect, test } from "@playwright/test";
import { DRAWER_GROUPS } from "../../frontend/src/components/layout/topbar/constants";

const expectedGroupNames = ["Core", "Workforce", "Operations", "Mission Management & CRM", "Insights", "System"];

function navigationDestinations() {
  return DRAWER_GROUPS.map((group) => ({
    name: group.label,
    items: group.items.flatMap((item) => item.children ?? [item]),
  }));
}

test("navigation matrix preserves six groups and exactly 44 unique destinations", async () => {
  const groups = navigationDestinations();
  expect(groups.map((group) => group.name)).toEqual(expectedGroupNames);
  const administration = DRAWER_GROUPS
    .flatMap((group) => group.items)
    .find((item) => item.label === "Administration");
  expect(administration?.children?.map((item) => item.label)).toEqual(["Admin Portal", "Organization", "Recycle Bin"]);
  const counts = groups.map((group) => group.items.length + (group.name === "System" ? 1 : 0));
  expect(counts).toEqual([8, 19, 8, 2, 2, 5]);

  const destinations = groups.flatMap((group) => group.items.map((item) => ({
    group: group.name,
    label: item.label,
    path: item.path,
    icon: item.icon,
    module: item.module ?? "",
  })));
  destinations.push({ group: "System", label: "Settings", path: "/settings", icon: "ri-settings-3-line", module: "settings" });

  expect(destinations).toHaveLength(44);
  const keys = destinations.map(({ path }) => path);
  expect(new Set(keys).size).toBe(44);
  expect(destinations.every(({ path, icon, module }) => Boolean(path && icon && module))).toBe(true);
  expect(destinations.some(({ label, path }) => label === "Tasks" || path === "/tasks")).toBe(false);
  expect(destinations.filter(({ label }) => label === "Device Identifications")).toHaveLength(1);
  expect(destinations.filter(({ label }) => label === "Admin Portal")).toHaveLength(1);
  expect(destinations.filter(({ label }) => label === "Recycle Bin")).toHaveLength(1);
});

async function prepareSuperAdmin(page: import("@playwright/test").Page, dataStatus = 200) {
  await page.addInitScript(() => {
    localStorage.setItem("access_token", "playwright-task18-token");
    localStorage.setItem("refresh_token", "playwright-task18-refresh");
    localStorage.setItem("token_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    localStorage.setItem("hrm_selected_branch_id", "task18-branch");
  });
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    const bootstrapEndpoints = ["/auth/me", "/employees/me", "/reference/branches", "/reference/my-role-branch", "/reference/my-role"];
    if (dataStatus !== 200 && !bootstrapEndpoints.some((endpoint) => pathname.endsWith(endpoint))) {
      await route.fulfill({ status: dataStatus, contentType: "application/json", body: JSON.stringify({ success: false, message: "Injected Task 18 API error" }) });
      return;
    }
    let data: unknown = [];
    if (pathname.endsWith("/auth/me")) data = { id: "task18-admin", email: "admin@hrmops.com", role: "Super Admin" };
    else if (pathname.endsWith("/employees/me")) data = { id: "task18-employee", email: "admin@hrmops.com", first_name: "Task", last_name: "Admin", status: "active", branch_id: "task18-branch" };
    else if (pathname.endsWith("/reference/branches")) data = [{ id: "task18-branch", name: "Task 18", status: "active" }];
    else if (pathname.endsWith("/reference/my-role-branch")) data = { id: "task18-branch", name: "Task 18", status: "active" };
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "task18-role", name: "Super Admin", category: "admin", is_admin: true } };
    else if (pathname.endsWith("/attendance/terminal/dashboard")) data = { devices: [], locations: [], employees: [], branches: [], commands: [] };
    else if (pathname.endsWith("/attendance/terminal/device-identifications")) data = [];
    else if (pathname.endsWith("/hr/meeting-rooms/bookings")) data = { bookings: [], rooms: [], training_courses: [] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());
}

async function waitForMainContent(page: import("@playwright/test").Page) {
  try {
    await page.waitForFunction(() => {
      const text = (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim();
      return Boolean(text) && !/^Loading(?:\s+.+)?\.{0,3}$/i.test(text);
    }, undefined, { timeout: 8_000 });
    return true;
  } catch {
    return false;
  }
}

test("mobile drawer shows six groups with no duplicate admin destinations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepareSuperAdmin(page);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible();
  await page.getByRole("button", { name: "More Apps & Modules" }).click();

  for (const name of expectedGroupNames) await expect(page.getByText(name, { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Admin" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Admin Portal" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Recycle Bin" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Device Identifications" })).toHaveCount(1);
});

test("restored Device Identifications destination opens its owned terminal workflow", async ({ page }) => {
  const requested: string[] = [];
  await prepareSuperAdmin(page);
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  await page.goto("/terminal/device-identifications");
  await expect(page.locator("main").getByText("Device Identifications", { exact: true })).toBeVisible();
  await expect.poll(() => requested.some((path) => path.endsWith("/api/v1/attendance/terminal/device-identifications"))).toBe(true);
});

test("mobile Workforce navigation carries attendance links into the selected schedule tabs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepareSuperAdmin(page);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible();
  await page.getByRole("button", { name: "More Apps & Modules" }).click();
  await page.getByRole("link", { name: "Monthly Attendance & Schedule" }).click();
  await expect(page).toHaveURL(/\/attendance\?tab=attendance-schedule$/);

  await page.getByRole("button", { name: "More Apps & Modules" }).click();
  await page.getByRole("link", { name: "Schedule Templates" }).click();
  await expect(page).toHaveURL(/\/attendance\?tab=schedule-templates$/);
  await expect(page.locator("main").getByRole("heading", { name: "Schedule Templates" })).toBeVisible();
});

for (const viewport of [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`all 44 destinations render without route errors or horizontal page overflow on ${viewport.name}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const pageErrors: string[] = [];
    let currentPath = "(before route navigation)";
    page.on("pageerror", (error) => pageErrors.push(`${currentPath}: ${error.stack || error.message}`));
    await prepareSuperAdmin(page);

    const destinations = navigationDestinations().flatMap((group) => group.items.map((item) => item.path));
    destinations.push("/settings");
    expect(destinations).toHaveLength(44);
    const failures: string[] = [];

    for (const path of destinations) {
      currentPath = path;
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const ready = await waitForMainContent(page);
      const result = await page.evaluate(() => ({
        text: document.body.innerText.replace(/\s+/g, " ").trim(),
        mainText: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim(),
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      }));
      if (!result.text || /404\s+This page has not been generated/i.test(result.text)) failures.push(`${path}: route did not render`);
      if (!ready) failures.push(`${path}: loading state did not resolve (${result.mainText.slice(0, 100)})`);
      if (result.overflow) failures.push(`${path}: page exceeds ${viewport.width}px viewport`);
    }

    expect(pageErrors, `uncaught browser errors on ${viewport.name}`).toEqual([]);
    expect(failures, `${viewport.name} route/overflow failures`).toEqual([]);
  });

  test(`all 44 destinations handle API failures without uncaught errors on ${viewport.name}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const pageErrors: string[] = [];
    const failedApiEndpoints: string[] = [];
    let apiFailures = 0;
    let currentPath = "(before route navigation)";
    page.on("pageerror", (error) => pageErrors.push(`${currentPath}: ${error.stack || error.message}; failed APIs: ${failedApiEndpoints.join(", ")}`));
    page.on("response", (response) => {
      if (response.url().includes("/api/v1/") && response.status() >= 500) {
        apiFailures += 1;
        failedApiEndpoints.push(new URL(response.url()).pathname + new URL(response.url()).search);
      }
    });
    await prepareSuperAdmin(page, 500);

    const destinations = navigationDestinations().flatMap((group) => group.items.map((item) => item.path));
    destinations.push("/settings");
    const routeFailures: string[] = [];
    for (const path of destinations) {
      currentPath = path;
      failedApiEndpoints.length = 0;
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const ready = await waitForMainContent(page);
      // Let data requests started by mount effects settle before attributing an error to the next route.
      await page.waitForTimeout(500);
      const result = await page.evaluate(() => ({
        text: document.body.innerText.replace(/\s+/g, " ").trim(),
        mainText: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ").trim(),
      }));
      if (!result.text || /404\s+This page has not been generated/i.test(result.text)) routeFailures.push(`${path}: route did not render with API failures`);
      if (!ready) routeFailures.push(`${path}: loading state remained after API failure (${result.mainText.slice(0, 100)})`);
    }
    expect(apiFailures, "fault injection reached feature API requests").toBeGreaterThan(0);
    expect(pageErrors, `uncaught browser errors on ${viewport.name}`).toEqual([]);
    expect(routeFailures, `${viewport.name} API-error route failures`).toEqual([]);
  });
}
