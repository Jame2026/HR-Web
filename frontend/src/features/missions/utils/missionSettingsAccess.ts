export function canManageMissionSettings(role: { is_admin: boolean; branch_id?: string | null } | null) {
  // Mission types are global. Match the server's check on the assigned role.
  return role?.is_admin === true && role.branch_id === null;
}
