interface ScopeChoices {
  branches: { is_site?: boolean }[];
  roleName: string;
  /** Whether the role already belonged to a company when the popup opened. */
  openedWithScope: boolean;
}

/** These roles manage accounts only when assigned to a company (see the backend role grant policy). */
const NEEDS_A_COMPANY = /branch\s*admin|bu\s*ceo/i;

/** With one business unit and no sites there is nothing to choose, so the fields can be hidden. */
export function shouldShowRoleScope({ branches, roleName, openedWithScope }: ScopeChoices): boolean {
  const businessUnits = branches.filter((branch) => !branch.is_site).length;
  const hasSites = branches.some((branch) => branch.is_site);
  return businessUnits > 1 || hasSites || openedWithScope || NEEDS_A_COMPANY.test(roleName);
}
