import type { ModalManagerEmployee } from "./types";

export interface BranchRecord {
  id: string;
  name: string;
  location: string | null;
}

export interface WorkLocationRecord {
  id: string;
  name: string;
  description: string | null;
  branch_id: string | null;
}

export function normalizeText(text: string | null | undefined): string {
  if (!text) return "";
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function getBranchCode(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("head office") || lower.includes("corporate")) return "BU-HQ";
  if (lower.includes("hr")) return "BU-HR";
  if (lower.includes("ops")) return "BU-OPS";
  if (lower.includes("pinex")) return "BU-PINEX";
  const clean = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `BU-${clean.slice(0, 5)}`;
}

export function filterCleanBranches(branches: BranchRecord[]): BranchRecord[] {
  const seen = new Set<string>();
  return branches.filter((b) => {
    if (!b.name || b.name.toLowerCase().startsWith("site:")) return false;
    const key = b.name.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function isEmployeeInCurrentBu(
  emp: ModalManagerEmployee,
  candBuNameRaw: string | null | undefined,
  candBuCodeRaw: string | null | undefined,
  branches: BranchRecord[]
): boolean {
  const candBuName = normalizeText(candBuNameRaw);
  const candBuCode = normalizeText(candBuCodeRaw);
  if (!candBuName && !candBuCode) return true;

  const empBranch = branches.find((b) => b.id === emp.branch_id);
  const empBranchName = normalizeText(empBranch?.name);
  const empBuFull = normalizeText(emp.bu_full_name);
  const empBuCode = normalizeText(emp.code_bu);

  if (candBuName && empBranchName && (empBranchName.includes(candBuName) || candBuName.includes(empBranchName))) return true;
  if (candBuName && empBuFull && (empBuFull.includes(candBuName) || candBuName.includes(empBuFull))) return true;
  if (candBuCode && empBuCode && (empBuCode.includes(candBuCode) || candBuCode.includes(empBuCode))) return true;

  return false;
}

export function filterBuManagers(buEmployees: ModalManagerEmployee[]): ModalManagerEmployee[] {
  const seen = new Set<string>();
  return buEmployees.filter((e) => {
    const r = e.realRole.toLowerCase();
    if (!r.includes("manager")) return false;
    const key = `${e.first_name.trim().toLowerCase()}_${(e.last_name || "").trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function filterBuCeos(
  buEmployees: ModalManagerEmployee[],
  buManagers: ModalManagerEmployee[]
): ModalManagerEmployee[] {
  const seen = new Set<string>();
  return buEmployees.filter((e) => {
    const r = e.realRole.toLowerCase();
    if (!r.includes("ceo")) return false;
    if (buManagers.some((m) => m.id === e.id)) return false;
    const key = `${e.first_name.trim().toLowerCase()}_${(e.last_name || "").trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function enrichModalEmployees(rawEmployees: any[], assignments: any[]): ModalManagerEmployee[] {
  return rawEmployees
    .map((emp) => {
      let matchedAssignment: any = null;
      const empEmail = emp.email?.toLowerCase().trim();
      if (empEmail) {
        matchedAssignment = assignments.find(
          (a) => a.email && a.email.toLowerCase().trim() === empEmail
        );
      }
      if (!matchedAssignment && emp.phone) {
        const empPhoneDigits = emp.phone.replace(/\D/g, "");
        if (empPhoneDigits.length >= 6) {
          matchedAssignment = assignments.find((a) => {
            if (!a.email) return false;
            const aDigits = a.email.split("@")[0].replace(/\D/g, "");
            return (
              aDigits === empPhoneDigits ||
              (empPhoneDigits.startsWith("0") && aDigits === "855" + empPhoneDigits.slice(1)) ||
              (empPhoneDigits.startsWith("855") && aDigits === "0" + empPhoneDigits.slice(3))
            );
          });
        }
      }
      if (!matchedAssignment) {
        const fullName = `${emp.last_name || ""} ${emp.first_name || ""}`.trim().toLowerCase();
        matchedAssignment = assignments.find(
          (a) => a.display_name && a.display_name.trim().toLowerCase() === fullName
        );
      }

      const assignedRoleName = matchedAssignment?.app_roles?.name || null;
      const realRole = assignedRoleName || emp.position || emp.role || "Staff";
      const lowerRole = realRole.toLowerCase();
      const isSuperAdmin = lowerRole.includes("super admin") || lowerRole === "super admin";

      const isExcluded =
        isSuperAdmin ||
        lowerRole === "new hire" ||
        lowerRole.includes("worker") ||
        lowerRole.includes("operator") ||
        lowerRole.includes("helper") ||
        emp.first_name.toLowerCase() === "chem" ||
        emp.first_name.toLowerCase() === "hrm" ||
        (emp.first_name.toLowerCase() === "sophat" && (emp.last_name || "").toLowerCase() === "it");

      const isManager =
        !isExcluded &&
        !isSuperAdmin &&
        (Boolean(matchedAssignment?.app_roles?.is_admin) ||
          lowerRole.includes("manager") ||
          lowerRole.includes("lead") ||
          lowerRole.includes("director") ||
          lowerRole.includes("head") ||
          lowerRole.includes("supervisor") ||
          lowerRole.includes("ceo") ||
          lowerRole.includes("admin") ||
          lowerRole.includes("officer") ||
          lowerRole.includes("chair") ||
          lowerRole.includes("chief"));

      const isAdmin =
        !isSuperAdmin &&
        (Boolean(matchedAssignment?.app_roles?.is_admin) ||
          lowerRole.includes("admin") ||
          lowerRole.includes("ceo") ||
          lowerRole.includes("chair"));

      return {
        ...emp,
        realRole,
        isManager,
        isAdmin,
      };
    })
    .filter(
      (e) =>
        !e.first_name.toLowerCase().includes("chem") &&
        e.realRole.toLowerCase() !== "new hire" &&
        !e.realRole.toLowerCase().includes("super admin")
    );
}
