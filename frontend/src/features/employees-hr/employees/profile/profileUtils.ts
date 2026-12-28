import { getUiLocale } from "@/i18n/locale";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

export const fmtDateTime = (iso?: string | null): string =>
  iso
    ? new Date(iso).toLocaleString(getUiLocale("en-US"), {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

/** DD/MM/YYYY; unparseable values are returned unchanged. */
export const formatProfileDate = (value?: string | null): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
};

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
  let candidatePayload: Record<string, any> = {};
  if (candidateId) {
    const candidateFields = ["location", "education", "work_experience", "skills", "languages", "expected_salary", "notice_period", "resume_url", "resume_name"];
    candidatePayload = Object.fromEntries(Object.entries(payload).filter(([key]) => candidateFields.includes(key)));
  }
  const { error } = await updateEmployee(employeeId, {
    ...payload,
    ...(candidateId && Object.keys(candidatePayload).length ? { candidateProfile: candidatePayload } : {}),
  });
  if (error) throw error;
}
