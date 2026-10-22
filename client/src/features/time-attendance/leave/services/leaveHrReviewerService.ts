export function getStoredHrReviewerIds(): string[] {
  try {
    const raw = localStorage.getItem("hrsystem_leave_hr_reviewer_ids");
    if (raw) return JSON.parse(raw);
    const single = localStorage.getItem("hrsystem_leave_hr_reviewer_id");
    if (single) return [single];
  } catch {
    // ignore
  }
  return [];
}

export function isEmployeeHrReviewer(
  employeeId?: string | null,
  employeeCode?: string | null,
  reviewerIds?: string[]
): boolean {
  if (!employeeId && !employeeCode) return false;
  const list = reviewerIds && reviewerIds.length > 0 ? reviewerIds : getStoredHrReviewerIds();
  if (employeeId && list.includes(employeeId)) return true;
  if (employeeCode && list.includes(employeeCode)) return true;
  return false;
}
