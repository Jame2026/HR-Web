import { expect, test } from "@playwright/test";

const branch = { id: "branch", name: "UNI Holding", status: "active" };
const employee = {
  id: "employee", email: "admin@example.test", first_name: "Admin", last_name: "User",
  status: "active", branch_id: branch.id, branches: branch,
  position: "HR Officer", department: "ADMIN & FINANCE",
};

const groups = [
  {
    id: "group-and",
    flow_name: "AND CONDITION",
    sort_order: 1,
    business_units: ["UNI Holding", "UNIQUE NOBLE INVESTMENT CO., LTD"],
    sites: ["UNI Building"],
    departments: ["ADMIN & FINANCE"],
    positions: [],
    employee_types: [],
    steps: [
      { id: "s1", flowTitle: "Checking", flowType: "Line Supervisor", description: "Line Supervisor", condition: ">=0", step: 1, expiredHours: "", displayInPrint: true },
      { id: "s2", flowTitle: "Approved", flowType: "Head of Department", description: "Head of Department", condition: ">=0", step: 2, expiredHours: "", displayInPrint: true, conditionPrefix: "AND" },
      { id: "s3", flowTitle: "Notified to", flowType: "HR Division and Department", description: "HR Division and Department", condition: ">=0", step: 3, expiredHours: "", displayInPrint: true },
    ],
  },
  {
    id: "group-or",
    flow_name: "OR CONDITION",
    sort_order: 2,
    business_units: ["OPS SOLUTIONS CO., LTD"],
    sites: ["UNI Building"],
    departments: [],
    positions: [],
    employee_types: [],
    steps: [
      { id: "o1", flowTitle: "Notified to", flowType: "Line Supervisor", description: "Line Supervisor", condition: ">=0", step: 1, expiredHours: "", displayInPrint: true },
    ],
  },
];

test("Leave Setting approval flow tab renders the consolidated controls bar", async ({ page }) => {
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
    else if (pathname.endsWith("/reference/work-locations")) data = [{ id: "loc", name: "UNI Building", branch_id: branch.id }];
    else if (pathname.endsWith("/reference/leave-approval-groups")) data = groups;
    else if (pathname.endsWith("/reference/leave-types")) data = [];
    else if (pathname.endsWith("/reference/my-role")) data = { app_roles: { id: "role", name: "Super Admin", category: "admin", is_admin: true, allowed_modules: ["leave", "leave-calendar", "leave-settings", "settings"], leave_approve: true } };
    else if (pathname.endsWith("/reference/my-role-branch")) data = branch;
    else if (pathname.endsWith("/employees/directory-metadata")) data = { roles: [], assignmentRoles: {}, managerEmails: [], accountStatus: {} };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data }) });
  });
  await page.route("**/*.supabase.co/**", (route) => route.abort());

  await page.goto("/leave");
  await page.getByRole("button", { name: "Leave settings" }).click();
  await page.getByRole("menuitem", { name: "Leave Setting" }).click();
  await page.getByRole("button", { name: "Approval Flow", exact: true }).click();

  const search = page.getByPlaceholder("Search BUs, sites, designations...");
  await expect(search).toBeVisible();

  // The Add action sits on the same row as the search, to the right — like the sibling tabs.
  const add = page.getByRole("button", { name: "Add Leave Approval Flow" });
  await expect(add).toBeVisible();
  const searchBox = (await search.boundingBox())!;
  const addBox = (await add.boundingBox())!;
  expect(addBox.x).toBeGreaterThan(searchBox.x + searchBox.width);
  expect(Math.abs(addBox.y + addBox.height / 2 - (searchBox.y + searchBox.height / 2))).toBeLessThan(12);

  // No dead blue search button.
  expect(await page.locator("button.bg-\\[\\#0088cc\\]").count()).toBe(0);

  // Clear button appears only once there is a query, and empties the field.
  await expect(page.getByLabel("Clear search")).toHaveCount(0);
  await search.fill("UNI");
  await expect(search).toHaveValue("UNI");
  await page.getByLabel("Clear search").click();
  await expect(search).toHaveValue("");

  // Empty state offers a clear action once a search hides every group.
  await search.fill("zzzzz");
  await expect(page.getByText("No leave approval flows match your search.")).toBeVisible();

  await search.fill("");
  await expect(page.getByText("AND CONDITION")).toBeVisible();
  await expect(page.getByText("OR CONDITION")).toBeVisible();

  // Tabs must not paint the browser's default black focus rectangle; a soft primary ring replaces it.
  const tab = page.getByRole("button", { name: "Approval Flow", exact: true });
  await tab.focus();
  const focusStyle = await tab.evaluate((el) => {
    const s = getComputedStyle(el);
    return { outlineColor: s.outlineColor, outlineWidth: s.outlineWidth, boxShadow: s.boxShadow };
  });
  expect(["rgba(0, 0, 0, 0)", "transparent"]).toContain(focusStyle.outlineColor);
  expect(focusStyle.outlineWidth).not.toBe("0px");
  expect(focusStyle.boxShadow).toContain("rgba(47, 87, 218, 0.3)");

  await page.screenshot({ path: ".tmp/leave-settings-approval-flow.png", fullPage: true });
  expect(errors).toEqual([]);
});
