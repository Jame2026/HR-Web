import { api } from "@/shared/lib/apiClient";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { updateEmployee } from "@/features/workforce/employees/services/employeeService";

export const fmtDateTime = (iso?: string | null): string =>
  iso
    ? new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

export const calculateTenure = (joinDate?: string | null): number | null =>
  joinDate
    ? Math.floor((Date.now() - new Date(joinDate).getTime()) / (365.25 * 86400000))
    : null;

export const getUserInitials = (displayName?: string, email?: string): string => {
  const fallback = isPhoneSyntheticEmail(email) ? syntheticEmailToPhone(email) : email;
  return (displayName || fallback || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

export async function syncEmployeeAndCandidate(
  employeeId: string,
  candidateId: string | null | undefined,
  payload: Record<string, any>
) {
  const { error } = await updateEmployee(employeeId, payload);
  if (error) throw error;
  if (candidateId) {
    const candidateFields = ["full_name", "email", "phone", "location", "education", "work_experience", "skills", "languages", "expected_salary", "notice_period", "assigned_recruiter_id", "tags", "source", "notes"];
    const candidatePayload = Object.fromEntries(Object.entries(payload).filter(([key]) => candidateFields.includes(key)));
    if (Object.keys(candidatePayload).length) {
      await api.patch(`/recruitment/candidates/${candidateId}/profile`, candidatePayload);
    }
  }
}
