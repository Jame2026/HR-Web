// Compatibility export; implementation lives in server/modules/auth/policies/role-grant-policy.ts.
export { isGlobalAdmin, isBranchAdmin, canGrantRole, canManageAssignment } from '../modules/auth/policies/role-grant-policy.js';
export type { GrantRole } from '../modules/auth/policies/role-grant-policy.js';
