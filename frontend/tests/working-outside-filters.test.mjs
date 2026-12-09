import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { filterOutsideRecords } from "../src/features/working-outside/hooks/filterOutsideRecords.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("filterOutsideRecords keeps all dates, statuses, and work types while filtering by search", () => {
  const records = [
    {
      id: "1",
      title: "Client Site Audit",
      work_type: "Field Visit",
      work_status: "checked_in",
      status: "pending",
      work_date: "2024-03-15",
      work_address: "Phnom Penh Tower",
      employees: {
        first_name: "Sok",
        last_name: "Dara",
        display_name: "Sok Dara",
        employee_code: "EMP-101",
        position: "Field Officer",
        division: "Operations",
        department: "Logistics",
      },
    },
    {
      id: "2",
      title: "Warehouse Handover",
      work_type: "Inspection",
      work_status: "checked_out",
      status: "voided",
      work_date: "2026-11-20",
      work_check_out_address: "Siem Reap Depot",
      employees: {
        first_name: "Chan",
        last_name: "Malis",
        employee_code: "EMP-202",
        role: "Coordinator",
        division: "Support",
        department: "Inventory",
      },
    },
  ];

  assert.equal(filterOutsideRecords(records, "").length, 2);
  assert.equal(filterOutsideRecords(records, "   ").length, 2);
  assert.deepEqual(filterOutsideRecords(records, "siem reap").map((r) => r.id), ["2"]);
  assert.deepEqual(filterOutsideRecords(records, "emp-101").map((r) => r.id), ["1"]);
  assert.deepEqual(filterOutsideRecords(records, "handover").map((r) => r.id), ["2"]);
  assert.deepEqual(filterOutsideRecords(records, "logistics").map((r) => r.id), ["1"]);
});

test("Working Outside toolbar renders Search and Export without filter dropdowns while Missions keeps them", () => {
  const filterBarSrc = readFrontend("src/features/working-outside/components/WorkingOutsideFilterBar.tsx");
  const pageSrc = readFrontend("src/features/working-outside/page.tsx");
  const hookSrc = readFrontend("src/features/working-outside/hooks/useWorkingOutsideData.ts");
  const missionsFilterBarSrc = readFrontend("src/features/missions/components/MissionsFilterBar.tsx");

  assert.match(filterBarSrc, /FilterToolbar/);
  assert.match(filterBarSrc, /Export/);
  assert.doesNotMatch(
    filterBarSrc,
    /MissionsFilterBar|MissionStatusDropdown|MissionTypeDropdown|MissionScopeDropdown|MissionDateRangeDropdown|<select/
  );

  assert.doesNotMatch(
    pageSrc,
    /\b(?:selectedType|selectedFilter|selectedStatus|dateRange|workTypes|handleDateRangePreset)\b/
  );
  assert.doesNotMatch(
    hookSrc,
    /\b(?:selectedType|selectedFilter|selectedStatus|dateRange|workTypes|handleDateRangePreset)\b/
  );

  for (const symbol of [
    "MissionStatusDropdown",
    "MissionTypeDropdown",
    "MissionScopeDropdown",
    "MissionDateRangeDropdown",
  ]) {
    assert.match(missionsFilterBarSrc, new RegExp(`\\b${symbol}\\b`));
  }
});
