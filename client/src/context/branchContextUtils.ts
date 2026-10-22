import type { BranchInfo } from "./branchTypes";

export function computeIsSuperAdmin(isSuperRole: boolean, role: any): boolean {
  return Boolean(
    isSuperRole ||
    role?.is_admin ||
    role?.name === "Super Admin" ||
    role?.allowed_modules?.includes("*")
  );
}

export function computeIsBranchAdmin(isSuperAdmin: boolean, isAdmin: boolean, role: any): boolean {
  if (isSuperAdmin) return false;
  const roleName = (role?.name || "").trim().toLowerCase();
  return (
    isAdmin ||
    /(branch|bu)\s*.*admin/i.test(roleName) ||
    /(branch|bu)\s*ceo/i.test(roleName) ||
    (role?.allowed_modules?.includes("admin") ?? false)
  );
}

export function computeIsHrDivision(
  isSuperAdmin: boolean,
  role: any,
  userBranchName?: string | null,
  userSiteName?: string | null
): boolean {
  if (isSuperAdmin) return true;
  const isHrBranch =
    /(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(userBranchName || "") ||
    /(^|\b)(hr|human\s*resources?|people|talent)(\b|$)|hr\s*(&|and|\/|\+)\s*admin/i.test(userSiteName || "");
  const hasHrPermissions = Boolean(
    role?.hiring_requests_hr_admin_approve ||
    role?.hiring_requests_hr_review ||
    role?.hiring_requests_chairman_approve
  );
  return Boolean(hasHrPermissions || isHrBranch);
}

export function computeSelectedBranchId(
  isBranchAdmin: boolean,
  isSuperAdmin: boolean,
  isHrDivision: boolean,
  userBranchId: string | null,
  storedBranchId: string,
  branches: BranchInfo[]
): string {
  if (isBranchAdmin && userBranchId) {
    if (storedBranchId && branches.some((b) => b.id === storedBranchId && (b.id === userBranchId || b.branch_id === userBranchId))) {
      return storedBranchId;
    }
    return userBranchId;
  }
  if (isSuperAdmin || isHrDivision) {
    if (!storedBranchId || storedBranchId === "all") return "all";
    if (storedBranchId && branches.some((b) => b.id === storedBranchId)) return storedBranchId;
    if (userBranchId && branches.some((b) => b.id === userBranchId)) return userBranchId;
    return "all";
  }
  if (storedBranchId && branches.some((b) => b.id === storedBranchId && (b.id === userBranchId || b.branch_id === userBranchId))) {
    return storedBranchId;
  }
  return userBranchId || branches[0]?.id || "";
}
