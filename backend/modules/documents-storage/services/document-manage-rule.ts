import { isEmployeeCategoryRole, type ModuleRole } from '../../../services/module-access-policy.js';
import { isBranchAdminName } from '../../auth/policies/role-grant-policy.js';

export type DocumentRole = Pick<ModuleRole, 'name' | 'category' | 'is_admin' | 'allowed_modules'>;

/** Admins, plus staff above employee level whose role includes the documents module. BU limits are checked separately. */
export function roleCanManageDocuments(role: DocumentRole | null | undefined): boolean {
  if (!role) return false;
  if (role.is_admin || isBranchAdminName(role.name)) return true;
  const hasDocumentsModule = role.allowed_modules.some((entry) => entry === '*' || entry === 'documents' || entry.startsWith('documents:'));
  return hasDocumentsModule && !isEmployeeCategoryRole(role);
}
