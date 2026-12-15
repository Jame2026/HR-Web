import type { ReviewerType, AssignmentScope } from "./types";

/** English labels (translated with $ui) for reviewer types and assignment scope filters. */
export const reviewerTypeLabels: Record<ReviewerType, string> = {
  supervisor: "Line Supervisor", department_head: "Head of Department", employee: "Specific Employee", role: "Role",
};
export const assignmentScopeLabels: Record<AssignmentScope, string> = {
  business_units: "Business Unit", sites: "Site", departments: "Department", positions: "Position",
  employee_types: "Employee Type",
};
