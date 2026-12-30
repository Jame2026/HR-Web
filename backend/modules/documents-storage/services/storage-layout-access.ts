import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord, isEmployeeCategoryRole } from '../../../services/module-access-policy.js';
import { storageService } from '../../../shared/storage/storage.service.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../../../utils/http-error.js';
import {
  ASSET_REQUEST_TOPICS, EMPLOYEE_TOPIC_MODULES, PENDING_OWNER, UPLOAD_PURPOSES, cleanFileName, datedFileName,
  folderSafeCode, isFixedNamePurpose, isUuid, parseLayoutKey, purposeFolder, slugify, type UploadPurpose, type UploadPurposeName,
} from '../../../utils/storage-layout.js';
import { assertInventoryAccess, requireAssetManagement, requireAssetRead, type AssetAccess } from '../../it-management/assets/services/it-asset-access.js';
import { documentService } from './document.service.js';
import { canUseAssetFile, canUseCompanyFile, isOwnCompanyLogo } from './company-file-access.js';

type Action = 'read' | 'write';
const RASTER = /^image\/(?:jpeg|png|webp|gif|avif)$/i;
const UPLOADER = 'uploaded-by';
// Files a browser would execute when opened from storage.
const ACTIVE_EXTENSION = /\.(?:html?|xhtml|svgz?|xml|m?js)$/i;
const ACTIVE_TYPE = /^(?:text\/(?:html|xml|javascript)|application\/(?:xhtml\+xml|xml|javascript)|image\/svg\+xml)\b/i;
const denied = () => new ForbiddenError('You do not have access to this file');

const employeeSelect = { id: true, employee_code: true, branch_id: true } as const;
type EmployeeOwner = { id: string; employee_code: string | null; branch_id: string | null };

function userId(req: Request): string {
  if (!req.user?.id) throw new UnauthorizedError();
  return req.user.id;
}

async function isEmployeeLevel(req: Request): Promise<boolean> {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [{ user_id: userId(req) }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])],
    },
    select: { app_roles: { select: { name: true, category: true, is_admin: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return !assignment?.app_roles || isEmployeeCategoryRole(assignment.app_roles);
}

export async function hasAnyModule(req: Request, modules: string[]): Promise<boolean> {
  if (await isEmployeeLevel(req)) return false;
  for (const module of modules) {
    const access = await getModuleAccess(req, module);
    if (access.global || access.hasModule) return true;
  }
  return false;
}

async function passes(check: () => Promise<unknown>): Promise<boolean> {
  try { await check(); return true; } catch (error) {
    if (error instanceof ForbiddenError || error instanceof UnauthorizedError) return false;
    throw error;
  }
}

async function isUploader(req: Request, key: string): Promise<boolean> {
  const metadata = await storageService.getObjectMetadata(key);
  return metadata?.[UPLOADER] === userId(req);
}

export async function assertMissionUpload(req: Request, key: string, employeeId: string) {
  const file = parseLayoutKey(key);
  if (file?.kind !== 'employee' || file.topic !== 'missions') throw new ValidationError('Invalid mission file');
  const owner = await employeeByFolder(file.owner);
  if (owner?.id !== employeeId) throw denied();
  const info = await storageService.getObjectInfo(key);
  if (info?.metadata?.[UPLOADER] !== userId(req)) throw denied();
  if (info.size === undefined || info.size > 10 * 1024 * 1024) throw new ValidationError('Maximum 10 MB per file.');
}

async function employeeFolder(employee: EmployeeOwner): Promise<string> {
  const code = folderSafeCode(employee.employee_code);
  if (code && await prisma.employees.count({ where: { employee_code: code } }) === 1) return code;
  return employee.id;
}

async function employeeByFolder(folder: string): Promise<EmployeeOwner | null> {
  if (isUuid(folder)) return prisma.employees.findUnique({ where: { id: folder }, select: employeeSelect });
  const matches = await prisma.employees.findMany({ where: { employee_code: folder }, select: employeeSelect, take: 2 });
  return matches.length === 1 ? matches[0] : null;
}

async function canUseEmployee(req: Request, employee: EmployeeOwner, topic: string, action: Action): Promise<boolean> {
  const rule = EMPLOYEE_TOPIC_MODULES[topic];
  if (req.user?.employeeId === employee.id && (action === 'read' || rule.selfWrite)) return true;
  if (await isEmployeeLevel(req)) return false;
  for (const module of rule.modules) {
    const access = await getModuleAccess(req, module);
    if (canAccessRecord(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false })) return true;
  }
  return false;
}

async function candidateWithBranch(where: { id: string } | { candidate_code: string }) {
  return prisma.candidates.findFirst({
    where: { ...where, deleted_at: null },
    select: { id: true, candidate_code: true, job_postings: { select: { branch_id: true } } },
  });
}

async function canUseCandidate(req: Request, candidate: { id: string; job_postings: { branch_id: string | null } | null }, action: Action) {
  const access = await getModuleAccess(req, 'hire');
  const ownEmployee = action === 'read' && req.user?.employeeId
    ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, candidate_id: candidate.id }, select: { id: true } })
    : null;
  if (ownEmployee) return true;
  if (await isEmployeeLevel(req)) return false;
  return canAccessRecord(access, { branchId: candidate.job_postings?.branch_id ?? null }, { allowOwn: false });
}

async function nameFolder(id: string, name: string, others: { id: string; name: string }[]): Promise<string> {
  const slug = folderSafeCode(slugify(name));
  return slug && !others.some((other) => other.id !== id && slugify(other.name) === slug) ? slug : id;
}

async function assetFolder(assetId: string, access?: AssetAccess): Promise<string> {
  const asset = await prisma.it_assets.findFirst({
    where: { id: assetId, deleted_at: null },
    select: {
      id: true, asset_tag: true, branch_id: true, employee_id: true,
      employees: { select: { department: true, division: true, reports_to: true, head_of_department_id: true } },
    },
  });
  if (!asset) throw new NotFoundError('Asset not found');
  if (access) assertInventoryAccess(access, asset);
  const tag = folderSafeCode(asset.asset_tag);
  return tag && await prisma.it_assets.count({ where: { asset_tag: tag } }) === 1 ? tag : asset.id;
}

/** Repair and purchase requests need no asset permission, but stay inside one company. */
async function assertRequestAsset(req: Request, assetId: string) {
  const access = await getModuleAccess(req, 'it-management');
  if (access.global) return;
  const asset = await prisma.it_assets.findFirst({ where: { id: assetId, deleted_at: null }, select: { branch_id: true, employee_id: true } });
  if (!asset) throw new NotFoundError('Asset not found');
  const own = Boolean(access.employeeId && asset.employee_id === access.employeeId);
  if (!own && (!access.branchId || asset.branch_id !== access.branchId)) throw denied();
}

export async function assertAssetFile(
  req: Request, key: string, assetId: string | undefined,
  purpose: 'inventory' | 'photo' | 'assignments' | 'movements' | 'purchases' | 'repairs',
) {
  const parsed = parseLayoutKey(key);
  const photo = parsed?.kind === 'photo' && parsed.folder === 'assets';
  const document = parsed?.kind === 'asset' && parsed.topic === 'documents';
  if (purpose !== 'inventory' && purpose !== 'photo') {
    if (parsed?.kind !== 'asset' || parsed.topic !== purpose) throw new ValidationError('Invalid asset attachment');
  } else if (!photo && (purpose === 'photo' || !document)) {
    throw new ValidationError('Invalid inventory file');
  }
  if (parsed.owner === PENDING_OWNER) {
    if (!await isUploader(req, key)) throw denied();
  } else {
    if (!assetId || parsed.owner !== await assetFolder(assetId)) throw denied();
    if (purpose === 'repairs' && !await isUploader(req, key)) throw denied();
  }
}

async function resolveUploadOwner(req: Request, purpose: UploadPurposeName, ownerId: string | null | undefined): Promise<string> {
  const rule: UploadPurpose = UPLOAD_PURPOSES[purpose];
  const targetId = ownerId === undefined ? (rule.selfDefault ? req.user?.employeeId : undefined) : ownerId;

  switch (rule.owner) {
    case 'employee':
    case 'employee-photo': {
      const topic = rule.topic ?? 'profile';
      if (!targetId) {
        if (await hasAnyModule(req, EMPLOYEE_TOPIC_MODULES[topic].modules)) return PENDING_OWNER;
        if (rule.owner === 'employee-photo') return PENDING_OWNER; // accounts without an employee record
        throw denied();
      }
      const employee = await prisma.employees.findFirst({ where: { id: targetId, deleted_at: null }, select: employeeSelect });
      if (!employee) throw new NotFoundError('Employee not found');
      if (!await canUseEmployee(req, employee, topic, 'write')) throw denied();
      return employeeFolder(employee);
    }
    case 'candidate': {
      if (!targetId) {
        if (await hasAnyModule(req, ['hire'])) return PENDING_OWNER;
        throw denied();
      }
      const candidate = await candidateWithBranch({ id: targetId });
      if (!candidate) throw new NotFoundError('Candidate not found');
      if (!await canUseCandidate(req, candidate, 'write')) throw denied();
      return folderSafeCode(candidate.candidate_code) ?? candidate.id;
    }
    case 'asset':
    case 'asset-photo': {
      const requestFile = rule.owner === 'asset' && ASSET_REQUEST_TOPICS.has(rule.topic!);
      const access = requestFile ? undefined : await requireAssetManagement(req);
      if (requestFile && targetId) await assertRequestAsset(req, targetId);
      return targetId ? assetFolder(targetId, access) : PENDING_OWNER;
    }
    case 'company': {
      if (!await hasAnyModule(req, ['documents']) || !await documentService.canManageDocuments(userId(req), req.user?.email)) throw denied();
      return 'documents';
    }
    case 'meeting-room-photo': {
      if (!await hasAnyModule(req, ['meeting-rooms'])) throw denied();
      if (!targetId) return PENDING_OWNER;
      const rooms = await prisma.meeting_rooms.findMany({ where: { deleted_at: null }, select: { id: true, name: true } });
      const room = rooms.find((item) => item.id === targetId);
      if (!room) throw new NotFoundError('Meeting room not found');
      return nameFolder(room.id, room.name, rooms);
    }
    case 'logo': {
      if (!await hasAnyModule(req, ['branches'])) throw denied();
      if (!targetId) return PENDING_OWNER;
      const branches = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true, name: true } });
      const branch = branches.find((item) => item.id === targetId);
      if (!branch) throw new NotFoundError('Branch not found');
      if (!await isOwnCompanyLogo(req, branch.id)) throw denied();
      return nameFolder(branch.id, branch.name, branches);
    }
  }
}

export interface PreparedUpload { key: string; metadata: Record<string, string>; fixedName: boolean }

export async function prepareLayoutUpload(
  req: Request,
  input: { purpose: UploadPurposeName; ownerId?: string | null; fileName: string; contentType?: string },
): Promise<PreparedUpload> {
  const rule: UploadPurpose = UPLOAD_PURPOSES[input.purpose];
  if (ACTIVE_EXTENSION.test(input.fileName.trim()) || ACTIVE_TYPE.test(input.contentType?.trim() ?? '')) {
    throw new ValidationError('HTML, SVG, XML and script files cannot be uploaded');
  }
  if (rule.imageOnly && !RASTER.test(input.contentType ?? '')) throw new ValidationError('This upload must be a JPG, PNG, WebP, GIF or AVIF image');
  const owner = await resolveUploadOwner(req, input.purpose, input.ownerId);
  const folder = purposeFolder(input.purpose, owner);
  const metadata = { [UPLOADER]: userId(req) };

  if (isFixedNamePurpose(input.purpose, owner)) {
    const { ext } = cleanFileName(input.fileName);
    return { key: `${folder}/${owner}.${ext || 'jpg'}`, metadata, fixedName: true };
  }
  for (let copy = 1; copy <= 50; copy++) {
    const key = `${folder}/${datedFileName(input.fileName, copy)}`;
    if (!await storageService.objectExists(key)) return { key, metadata, fixedName: false };
  }
  throw new ConflictError('Too many files with this name today; rename the file and try again');
}

export async function authorizeLayoutKey(req: Request, key: string, action: Action): Promise<boolean> {
  const parsed = parseLayoutKey(key);
  if (!parsed) return false;
  userId(req);
  let allowed = false;

  switch (parsed.kind) {
    case 'employee': {
      if (parsed.owner === PENDING_OWNER) {
        allowed = await hasAnyModule(req, EMPLOYEE_TOPIC_MODULES[parsed.topic].modules);
        break;
      }
      const employee = await employeeByFolder(parsed.owner);
      allowed = Boolean(employee && await canUseEmployee(req, employee, parsed.topic, action));
      break;
    }
    case 'candidate': {
      if (parsed.owner === PENDING_OWNER) { allowed = await hasAnyModule(req, ['hire']); break; }
      const candidate = await candidateWithBranch(isUuid(parsed.owner) ? { id: parsed.owner } : { candidate_code: parsed.owner });
      allowed = Boolean(candidate && await canUseCandidate(req, candidate, action));
      break;
    }
    case 'asset': {
      const pending = parsed.owner === PENDING_OWNER;
      allowed = await passes(async () => {
        const access = await (action === 'read' ? requireAssetRead(req) : requireAssetManagement(req));
        if (!await canUseAssetFile(req, key, parsed.owner, pending, access)) throw denied();
      });
      if (!allowed && ASSET_REQUEST_TOPICS.has(parsed.topic) && action === 'read') allowed = await isUploader(req, key);
      break;
    }
    case 'company': {
      if (!await hasAnyModule(req, ['documents'])) break;
      const canManage = await documentService.canManageDocuments(userId(req), req.user?.email);
      allowed = (action === 'read' || canManage) && await canUseCompanyFile(req, key, action, canManage);
      break;
    }
    case 'photo':
      if (action === 'read') { allowed = true; break; }
      if (parsed.folder === 'assets') {
        allowed = await passes(async () => {
          const access = await requireAssetManagement(req);
          if (!await canUseAssetFile(req, key, parsed.owner, parsed.owner === PENDING_OWNER, access)) throw denied();
        });
        break;
      }
      if (parsed.folder === 'meeting-rooms') { allowed = await hasAnyModule(req, ['meeting-rooms']); break; }
      if (parsed.owner === PENDING_OWNER) { allowed = await hasAnyModule(req, ['employees']); break; }
      {
        const employee = await employeeByFolder(parsed.owner);
        allowed = Boolean(employee && await canUseEmployee(req, employee, 'profile', 'write'));
      }
      break;
    case 'logo':
      allowed = action === 'read' || (await hasAnyModule(req, ['branches']) && await isOwnCompanyLogo(req, parsed.owner));
      break;
  }

  if (!allowed && parsed.kind !== 'company' && 'owner' in parsed && parsed.owner === PENDING_OWNER) allowed = await isUploader(req, key);
  if (!allowed) throw denied();
  return true;
}
