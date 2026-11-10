import { api } from "@/shared/lib/apiClient";

export interface RecipientInfo {
  userId: string | null;
  employeeId?: string | null;
  name: string;
  email?: string | null;
  role?: string | null;
}

interface RecruitmentRecipientContext {
  employees: Array<{ id: string; first_name: string; last_name: string; email: string | null; phone?: string | null; role: string | null; department: string | null; branch_id: string | null }>;
  branches: Array<{ id: string; name: string }>;
  roleAssignments: Array<{ user_id: string | null; email: string | null; display_name: string | null }>;
}

async function loadRecipientContext() {
  return api.get<RecruitmentRecipientContext>("/recruitment/hire-data");
}

/**
 * Resolves the Supabase Auth user_id for an employee using email, phone, or employee ID
 */
export async function resolveUserIdForEmployee(empIdentifier: {
  employeeId?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
}): Promise<string | null> {
  try {
    const context = await loadRecipientContext();
    const email = empIdentifier.email?.trim().toLowerCase();
    const phone = empIdentifier.phone?.replace(/[^0-9]/g, "");
    const name = empIdentifier.name?.trim().toLowerCase();
    const employee = context.employees.find((item) =>
      (empIdentifier.employeeId && item.id === empIdentifier.employeeId) ||
      (email && item.email?.toLowerCase() === email) ||
      (phone && item.phone?.replace(/[^0-9]/g, "") === phone) ||
      (name && `${item.first_name} ${item.last_name}`.toLowerCase().includes(name))
    );
    const targetEmail = employee?.email?.trim().toLowerCase() || email || (phone ? `${phone}@phone.hrmsystem.local` : null);
    const assignment = context.roleAssignments.find((item) =>
      (targetEmail && item.email?.trim().toLowerCase() === targetEmail) ||
      (name && item.display_name?.toLowerCase().includes(name))
    );
    if (assignment?.user_id) return assignment.user_id;
    return null;
  } catch (err) {
    console.error("resolveUserIdForEmployee error:", err);
    return null;
  }
}

/**
 * Finds the default active recruiter in the company (from HR Division or Recruiter role)
 */
export async function getDefaultRecruiter(): Promise<{ id: string; name: string; email?: string } | null> {
  try {
    const { employees, branches } = await loadRecipientContext();

    const hrBranchIds = new Set(
      (branches || [])
        .filter((b) => /(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(b.name))
        .map((b) => b.id)
    );

    if (!employees || employees.length === 0) return null;

    const hrRecruiters = employees.filter((e) => {
      if (e.branch_id && hrBranchIds.has(e.branch_id)) return true;
      const role = (e.role || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      return (
        /(recruiter|recruitment|talent|hr\s*manager|hr\s*officer|hr)/i.test(role) ||
        /(recruitment|talent|hr)/i.test(dept)
      );
    });

    const chosen = hrRecruiters[0] || employees[0];
    return {
      id: chosen.id,
      name: `${chosen.last_name || ""} ${chosen.first_name || ""}`.trim(),
      email: chosen.email || undefined,
    };
  } catch (err) {
    console.error("getDefaultRecruiter error:", err);
    return null;
  }
}
