import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { storageService } from '../../../shared/storage/storage.service.js';
import { ForbiddenError } from '../../../utils/http-error.js';
import { isUuid, slugify, folderSafeCode } from '../../../utils/storage-layout.js';
import { loadCompanyMembership } from '../../auth/services/account-access.js';
import { assertInventoryAccess, type AssetAccess } from '../../it-management/assets/services/it-asset-access.js';

const UPLOADER = 'uploaded-by';

async function uploaderOf(key: string): Promise<string | undefined> {
  const metadata = await storageService.getObjectMetadata(key);
  return metadata?.[UPLOADER];
}

/**
 * Every documents row pointing at the file must allow the action, so a row added in one
 * company cannot open another company's file. Group-wide rows are read-only for companies.
 */
export async function canUseCompanyFile(req: Request, key: string, action: 'read' | 'write', canManage: boolean): Promise<boolean> {
  const access = await getModuleAccess(req, 'documents');
  if (access.global) return true;
  if (!access.hasModule) return false;
  const rows = await prisma.documents.findMany({ where: { file_url: { contains: key } }, select: { branch_id: true, visibility: true } });
  // Not saved yet: only the person who uploaded it.
  if (!rows.length) return await uploaderOf(key) === req.user?.id;
  return rows.every((row) => action === 'write'
    ? row.branch_id === access.branchId
    : (row.branch_id === null || row.branch_id === access.branchId) && (canManage || row.visibility === 'all'));
}

/** Files of a saved asset follow the asset; unsaved-folder files follow the uploader's company. */
export async function canUseAssetFile(req: Request, key: string, folder: string, pending: boolean, access: AssetAccess): Promise<boolean> {
  if (access.global) return true;
  if (pending) {
    const uploader = await uploaderOf(key);
    if (!uploader || !access.branchId) return false;
    return uploader === req.user?.id || (await loadCompanyMembership(access.branchId))({ userId: uploader });
  }
  const assets = await prisma.it_assets.findMany({
    where: isUuid(folder) ? { id: folder } : { asset_tag: folder },
    select: {
      branch_id: true, employee_id: true,
      employees: { select: { department: true, division: true, reports_to: true, head_of_department_id: true } },
    },
  });
  try {
    for (const asset of assets) assertInventoryAccess(access, asset);
  } catch (error) {
    if (error instanceof ForbiddenError) return false;
    throw error;
  }
  return assets.length > 0;
}

/** Branch-limited users may change only their own company's logo. */
export async function isOwnCompanyLogo(req: Request, folder: string): Promise<boolean> {
  const access = await getModuleAccess(req, 'branches');
  if (access.global) return true;
  if (!access.hasModule) return false;
  const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true, name: true } });
  const own = branches.find((branch) => branch.id === access.branchId);
  if (!own) return false;
  const slug = folderSafeCode(slugify(own.name));
  const sharedName = branches.some((other) => other.id !== own.id && slugify(other.name) === slug);
  return folder === own.id || (!sharedName && folder === slug);
}
