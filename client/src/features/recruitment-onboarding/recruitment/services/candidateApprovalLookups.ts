import { api } from "@/shared/lib/apiClient";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";

export interface BuEmployeeOption {
  id: string;
  name: string;
  role: string;
  department: string;
  branch_id?: string;
  branch_name?: string;
}

export async function fetchBuEmployeesForCandidate(
  branchId?: string | null,
  businessUnitName?: string | null
): Promise<BuEmployeeOption[]> {
  try {
    const allEmps = await api.get<any[]>(`/employees/directory${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`);
    let data = allEmps.filter((e) => e.status === "active");
    if (businessUnitName) {
      const matched = data.filter((e) => String(e.branches?.name || "").toLowerCase().includes(businessUnitName.toLowerCase()));
      if (matched.length) data = matched;
    }
    return data.map((e) => ({
      id: e.id,
      name: formatKhmerFullName(e),
      role: e.role || e.department || "Employee",
      department: e.department || "",
      branch_id: e.branch_id,
      branch_name: (e.branches as any)?.name || "",
    }));
  } catch (err) {
    console.error("Failed to fetch BU employees:", err);
    return [];
  }
}

export async function resolveSignatoryNamesForApproval(
  branchId?: string | null
): Promise<{
  ceo: string;
  hr_manager: string;
  division_director: string;
  chairwoman: string;
}> {
  let ceoName = "";
  let hrManagerName = "";
  let hrDirectorName = "";
  let chairwomanName = "";

  try {
    const context = await api.get<any>(`/recruitment/hire-data${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}`);
    const emps = context.employees || [];
    const uras = context.roleAssignments || [];

    // 1. BU CEO (Candidate's branch)
    if (branchId) {
      const branchCeo = emps?.find(
        (e) =>
          e.branch_id === branchId &&
          /(ceo|president|division\s*director|branch\s*admin|bu\s*admin|general\s*manager|admin)/i.test(e.role || "")
      );
      if (branchCeo) ceoName = formatKhmerFullName(branchCeo);
    }
    if (!ceoName) {
      const ceoUra = uras?.find((u) => {
        const r = u.app_roles as any;
        return /(bu\s*ceo|branch\s*admin)/i.test(r?.name || "") || r?.candidate_approval_ceo_sign;
      });
      if (ceoUra?.display_name) ceoName = ceoUra.display_name.trim();
    }
    if (!ceoName) {
      const ceoEmp = emps?.find((e) => /(ceo|president)/i.test(e.role || ""));
      if (ceoEmp) ceoName = formatKhmerFullName(ceoEmp);
    }

    // 2. HR Manager (HR Division)
    const hrUra = uras?.find((u) => {
      const r = u.app_roles as any;
      return /(hr\s*manager|talent\s*manager)/i.test(r?.name || "") || r?.candidate_approval_hr_sign;
    });
    if (hrUra?.display_name) hrManagerName = hrUra.display_name.trim();

    if (!hrManagerName) {
      const hrEmps = emps?.filter((e) => {
        const bName = (e.branches as any)?.name || "";
        return (
          (/(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(bName) ||
            /(^|\b)(hr|human\s*resources?|talent|people|admin)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(e.department || "")) &&
          /(hr\s*manager|manager|hr)/i.test(e.role || "") &&
          !/(director)/i.test(e.role || "")
        );
      });
      const bestHr =
        hrEmps?.find((e) => /manager/i.test(e.role || "")) ||
        hrEmps?.find((e) => /sokkhoeurn/i.test(e.first_name || "")) ||
        hrEmps?.[0];
      if (bestHr) hrManagerName = formatKhmerFullName(bestHr);
    }

    // 3. HR Admin Director (HR Division)
    const dirUra = uras?.find((u) => {
      const r = u.app_roles as any;
      return /(hr.*director|division\s*director)/i.test(r?.name || "") || r?.candidate_approval_director_sign;
    });
    if (dirUra?.display_name) hrDirectorName = dirUra.display_name.trim();

    if (!hrDirectorName) {
      const dirEmp =
        emps?.find((e) => {
          const bName = (e.branches as any)?.name || "";
          return (
            (/(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(bName) ||
              /(^|\b)(hr|human\s*resources?|talent|people|admin)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(e.department || "")) &&
            /(hr.*director|head\s*of\s*hr|director)/i.test(e.role || "")
          );
        }) || emps?.find((e) => /(hr.*director|head\s*of\s*hr)/i.test(e.role || ""));
      if (dirEmp) hrDirectorName = formatKhmerFullName(dirEmp);
    }

    // 4. Chairwoman
    const chairUra = uras?.find((u) => {
      const r = u.app_roles as any;
      return /(chair|board)/i.test(r?.name || "") || r?.candidate_approval_chairwoman_sign;
    });
    if (chairUra?.display_name) chairwomanName = chairUra.display_name.trim();

    if (!chairwomanName) {
      const chairEmp = emps?.find((e) => /(chair|board)/i.test(e.role || ""));
      if (chairEmp) chairwomanName = formatKhmerFullName(chairEmp);
    }
  } catch (err) {
    console.error("resolveSignatoryNamesForApproval error:", err);
  }

  return {
    ceo: ceoName || "CEO / Branch Director",
    hr_manager: hrManagerName || "HR Manager",
    division_director: hrDirectorName || "HR Admin Director",
    chairwoman: chairwomanName || "Chairwoman",
  };
}

