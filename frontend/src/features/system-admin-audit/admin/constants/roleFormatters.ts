import { ROLE_CATEGORIES } from "./categoryDefinitions";

export function getRoleCategoryKey(role: {
  name?: string;
  is_admin?: boolean;
  category?: string | null;
  id?: number;
}): string {
  const n = (role.name || "").toLowerCase();
  if (
    role.category === "admin" &&
    !role.is_admin &&
    /\b(line\s*manager|supervisor|hod)\b|\bhead\s+of\b/i.test(n)
  ) {
    return "line_manager";
  }
  if (role.category && ROLE_CATEGORIES.some((c) => c.key === role.category)) {
    return role.category;
  }
  if (role.id) {
    try {
      const catMap = JSON.parse(localStorage.getItem("hrm_role_category_map") || "{}");
      if (catMap[role.id] && ROLE_CATEGORIES.some((c) => c.key === catMap[role.id])) {
        return catMap[role.id];
      }
    } catch (_e) {
      /* ignore */
    }
  }
  if (role.is_admin || (role.name || "").trim().toLowerCase() === "super admin") {
    return "super_admin";
  }
  if (/chair/i.test(n)) {
    return "chairperson";
  }
  if (/line\s*manager|supervisor|head\s*of|\bhod\b/i.test(n)) {
    return "line_manager";
  }
  if (/employee|staff/i.test(n) && !/admin|manager/i.test(n)) {
    return "employee";
  }
  return "admin";
}

export function getShortBuName(name?: string | null): string {
  if (!name) return "";
  const trimmed = name.trim();
  const normalized = trimmed.toUpperCase();

  if (normalized.includes("HR ADMIN") || normalized.includes("HUMAN RESOURCE")) {
    return "HR Admin";
  }
  if (normalized === "HEADQUARTERS" || normalized.includes("HEADQUARTER") || normalized === "HQ") {
    return "HQ";
  }

  let shortName = trimmed
    .replace(/UNIQUE\s+NOBLE/gi, "UN")
    .replace(/HOLDINGS?/gi, "Holdings")
    .replace(/INVESTMENTS?/gi, "Invest")
    .replace(/TRADING/gi, "Trading")
    .replace(/DEVELOPMENTS?/gi, "Dev")
    .replace(/MANAGEMENT/gi, "Mgmt")
    .replace(/ENTERPRISES?/gi, "Ent")
    .replace(/LOGISTICS?/gi, "Logistics")
    .replace(/INTERNATIONAL/gi, "Intl")
    .replace(/CORPORATION/gi, "Corp")
    .replace(/SERVICES?/gi, "Services")
    .replace(/DIVISIONS?/gi, "Div")
    .replace(/DEPARTMENTS?/gi, "Dept")
    .replace(/\s+/g, " ")
    .trim();

  return shortName || trimmed;
}

export function getRoleParentCategoryName(role: {
  name?: string;
  is_admin?: boolean;
  category?: string | null;
  id?: number;
}): string {
  const catKey = role.category || getRoleCategoryKey(role);
  const catObj = ROLE_CATEGORIES.find((c) => c.key === catKey);
  return catObj ? catObj.name : "Custom";
}

export function getRoleScopeLabel(role: {
  branch_name?: string | null;
  branch_ids?: string[] | null;
  branch_id?: string | null;
  site_name?: string | null;
}): string {
  if (role.site_name) {
    return `Site: ${getShortBuName(role.site_name)}`;
  }
  const bIds =
    role.branch_ids ||
    (role.branch_id ? role.branch_id.split(",").map((s) => s.trim()).filter(Boolean) : []);
  if (bIds.length === 0) {
    return "Global (All BUs)";
  }
  if (role.branch_name) {
    const parts = role.branch_name.split(",").map((s) => getShortBuName(s.trim())).filter(Boolean);
    return parts.join(", ");
  }
  return `${bIds.length} BUs`;
}

export function formatRoleOptionLabel(role: {
  name?: string;
  is_admin?: boolean;
  category?: string | null;
  id?: number;
  branch_name?: string | null;
  branch_ids?: string[] | null;
  branch_id?: string | null;
  site_name?: string | null;
}): string {
  const roleName = role.name || "Role";
  const catName = getRoleParentCategoryName(role);
  const scopeLabel = getRoleScopeLabel(role);
  const isDirectArchetype = roleName.trim().toLowerCase() === catName.toLowerCase();

  if (isDirectArchetype) {
    return `${roleName} • ${scopeLabel}`;
  }
  return `${roleName} [Parent: ${catName}] • ${scopeLabel}`;
}
