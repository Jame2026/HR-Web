export interface LeavePolicyGroup {
  id: string;
  sort_order: number | null;
  business_units: string[] | null;
  sites: string[] | null;
  departments: string[] | null;
  positions: string[] | null;
  employee_types: string[] | null;
  steps: unknown;
}

export interface LeavePolicyEmployee {
  bu_full_name: string | null;
  site: string | null;
  department: string | null;
  position: string | null;
  employment_type: string | null;
}

export type PolicySelection =
  | { state: 'selected'; group: LeavePolicyGroup }
  | { state: 'invalid'; reason: string };

function matches(values: string[] | null, actual: string | null): boolean {
  if (!values || !values.length || values.some((value) => value.trim().toLowerCase() === 'all')) return true;
  if (!actual) return false;
  const normalized = actual.trim().toLowerCase();
  return values.some((value) => value.trim().toLowerCase() === normalized);
}

/** Select by all configured dimensions. Conflicting highest-priority groups fail closed. */
export function selectLeavePolicy(groups: LeavePolicyGroup[], employee: LeavePolicyEmployee): PolicySelection {
  const matching = groups.filter((group) =>
    matches(group.business_units, employee.bu_full_name) &&
    matches(group.sites, employee.site) &&
    matches(group.departments, employee.department) &&
    matches(group.positions, employee.position) &&
    matches(group.employee_types, employee.employment_type),
  ).sort((a, b) => (a.sort_order ?? 15) - (b.sort_order ?? 15));
  if (!matching.length) return { state: 'invalid', reason: 'No matching leave approval policy' };
  if (matching.length > 1 && (matching[0].sort_order ?? 15) === (matching[1].sort_order ?? 15)) {
    return { state: 'invalid', reason: 'Multiple leave policies have the same priority' };
  }
  if (!Array.isArray(matching[0].steps) || !matching[0].steps.length) {
    return { state: 'invalid', reason: 'Leave approval policy has no steps' };
  }
  return { state: 'selected', group: matching[0] };
}
