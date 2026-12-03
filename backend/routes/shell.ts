import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedUser } from '../shared/middleware/auth.middleware.js';
import { getSyncCursor } from '../shared/middleware/sync-tracker.js';
import { authService } from '../modules/auth/services/auth.service.js';
import { referenceDataService } from '../modules/reference-tools/reference/services/reference-data.service.js';
import { systemSettingsService } from '../modules/system/settings/services/system-settings.service.js';
import { prisma } from '../config/database.js';
import { cacheService } from '../services/cache.service.js';
import { logger } from '../config/logger.js';
import type {
  GlobalBootstrapResponse,
  DeltaSyncResponse,
  EmployeeSummary,
  AnnouncementItem,
  NotificationItem,
  ShellProfile,
} from '../shared/types/shell.js';

const router = Router();

const DIRECTORY_SELECT = {
  id: true,
  employee_code: true,
  full_name: true,
  display_name: true,
  department: true,
  avatar_url: true,
  status: true,
  updated_at: true,
  deleted_at: true,
} as const;

type EmployeeDirectoryRow = {
  id: string;
  employee_code: string | null;
  full_name: string | null;
  display_name: string | null;
  department: string | null;
  avatar_url: string | null;
  status: string;
  updated_at: Date;
  deleted_at: Date | null;
};

function toEmployeeSummary(row: EmployeeDirectoryRow): EmployeeSummary {
  return {
    id: row.id,
    employeeCode: row.employee_code,
    fullName: row.full_name || row.display_name || null,
    department: row.department,
    avatarUrl: row.avatar_url,
    status: row.status,
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  };
}

function toAnnouncementItem(row: {
  id: string;
  title: string;
  category: string | null;
  priority: string | null;
  pinned: boolean;
  published_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}): AnnouncementItem {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    priority: row.priority,
    pinned: row.pinned,
    publishedAt: row.published_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  };
}

function toNotificationItem(row: {
  id: string;
  title: string;
  type: string;
  is_read: boolean;
  created_at: Date;
  updated_at: Date;
}): NotificationItem {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    isRead: row.is_read,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function notificationScope(userId: string, branchId?: string | null) {
  return {
    OR: branchId
      ? [
          { recipient_user_id: null, branch_id: null },
          { recipient_user_id: userId },
          { recipient_user_id: null, branch_id: branchId },
        ]
      : [
          { recipient_user_id: null, branch_id: null },
          { recipient_user_id: userId },
        ],
  };
}

function safeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

async function safe<T>(label: string, fetcher: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fetcher();
  } catch (err) {
    logger.error(`[shell] ${label} failed: ${safeErrorMessage(err)}`);
    return fallback;
  }
}

async function getDirectory(since: Date | null): Promise<EmployeeSummary[]> {
  const where = since ? { updated_at: { gte: since } } : {};
  const fetcher = async () =>
    prisma.employees.findMany({ where, select: DIRECTORY_SELECT }) as Promise<EmployeeDirectoryRow[]>;
  const rows = since
    ? await fetcher()
    : await cacheService.getOrSet<EmployeeDirectoryRow[]>('shell:employee-directory:full', fetcher, 30);
  return rows.map(toEmployeeSummary);
}

async function getAnnouncements(
  branchId: string | null | undefined,
  since: Date | null
): Promise<AnnouncementItem[]> {
  const where = {
    ...(since ? { updated_at: { gte: since } } : { deleted_at: null }),
    ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}),
  };
  const rows = await prisma.announcements.findMany({
    where,
    select: {
      id: true,
      title: true,
      category: true,
      priority: true,
      pinned: true,
      published_at: true,
      updated_at: true,
      deleted_at: true,
    },
    orderBy: since ? { updated_at: 'asc' } : [{ pinned: 'desc' }, { published_at: 'desc' }],
  });
  return rows.map(toAnnouncementItem);
}

async function getNotificationsForUser(
  userId: string,
  branchId: string | null | undefined,
  since: Date | null
): Promise<NotificationItem[]> {
  const rows = await prisma.notifications.findMany({
    where: {
      ...notificationScope(userId, branchId),
      ...(since ? { updated_at: { gte: since } } : {}),
    },
    orderBy: { created_at: 'desc' },
    take: since ? 500 : 200,
    select: { id: true, title: true, type: true, is_read: true, created_at: true, updated_at: true },
  });
  return rows.map(toNotificationItem);
}

async function getUnreadCount(userId: string, branchId: string | null | undefined): Promise<number> {
  return prisma.notifications.count({
    where: { is_read: false, ...notificationScope(userId, branchId) },
  });
}

interface ReferenceBundle {
  positions: unknown[];
  employeeTypes: unknown[];
  employeeLevels: unknown[];
  contractTypes: unknown[];
  jobStatuses: unknown[];
  leaveTypes: unknown[];
}

async function getReferenceBundle(): Promise<ReferenceBundle> {
  const [positions, employeeTypes, employeeLevels, contractTypes, jobStatuses, leaveTypes] = await Promise.all([
    referenceDataService.listPositions(),
    referenceDataService.listEmployeeTypes(),
    referenceDataService.listEmployeeLevels(),
    referenceDataService.listContractTypes(),
    referenceDataService.listJobStatuses(),
    prisma.leave_types.findMany({ orderBy: { created_at: 'asc' } }),
  ]);
  return { positions, employeeTypes, employeeLevels, contractTypes, jobStatuses, leaveTypes };
}

interface OrganizationBundle {
  departments: unknown[];
  branches: unknown[];
}

async function getOrganizationBundle(): Promise<OrganizationBundle> {
  const [departments, branches] = await Promise.all([
    cacheService.getOrSet('shell:organization:departments', () =>
      prisma.departments.findMany({ where: { deleted_at: null }, orderBy: { name: 'asc' } }), 30),
    cacheService.getOrSet('shell:organization:branches', () =>
      prisma.branches.findMany({ where: { deleted_at: null }, orderBy: { name: 'asc' } }), 30),
  ]);
  return { departments: departments as unknown[], branches: branches as unknown[] };
}

async function getProfile(user: AuthenticatedUser): Promise<ShellProfile> {
  const me = await authService.getCurrentUser(user.id, user.email ?? undefined, user.employeeId ?? undefined);
  const metadata = (me.user_metadata as Record<string, unknown> | undefined) || {};
  return {
    id: me.id,
    email: me.email ?? user.email ?? null,
    name: ((metadata.display_name as string | undefined) || (metadata.full_name as string | undefined) || user.email) ?? null,
    role: me.role || 'STAFF',
    branchId: (me.employee as { branchId?: string | null } | null)?.branchId ?? user.branchId ?? null,
    permissions: [me.role || 'STAFF'],
  };
}

interface SystemSettingRow {
  key: string;
  value: string | null;
}

router.get('/bootstrap', authenticate, async (req: Request, res: Response<GlobalBootstrapResponse>, next: NextFunction) => {
  const start = performance.now();
  const user = req.user!;

  try {
    const [profile, reference, organization, holidays, settings, employeeDirectory, announcements, notifications, unreadNotificationsCount] =
      await Promise.all([
        safe('profile', () => getProfile(user), {
          id: user.id,
          email: user.email ?? null,
          name: user.email ?? null,
          role: 'STAFF',
          permissions: [user.role || 'STAFF'],
        }),
        safe('reference', getReferenceBundle, {
          positions: [], employeeTypes: [], employeeLevels: [], contractTypes: [], jobStatuses: [], leaveTypes: [],
        }),
        safe('organization', getOrganizationBundle, { departments: [], branches: [] }),
        safe('holidays', () => referenceDataService.getHolidays(new Date().getFullYear(), user.branchId ?? undefined), []),
        safe('settings', () => systemSettingsService.list(null), []),
        safe('employeeDirectory', () => getDirectory(null), []),
        safe('announcements', () => getAnnouncements(user.branchId ?? null, null), []),
        safe('notifications', () => getNotificationsForUser(user.id, user.branchId ?? undefined, null), []),
        safe('unreadNotificationsCount', () => getUnreadCount(user.id, user.branchId ?? undefined), 0),
      ]);

    res.setHeader('Server-Timing', `bootstrap;dur=${(performance.now() - start).toFixed(2)}`);
    res.json({
      profile,
      reference: reference as unknown as Record<string, unknown[]>,
      organization,
      holidays,
      settings: Object.fromEntries(settings.map((s: SystemSettingRow) => [s.key, s.value])),
      employeeDirectory,
      announcements,
      notifications,
      unreadNotificationsCount,
      syncCursor: getSyncCursor(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/sync', authenticate, async (req: Request, res: Response<DeltaSyncResponse>, next: NextFunction) => {
  const start = performance.now();
  const user = req.user!;
  const rawSince = req.query.since;
  const clientSince = typeof rawSince === 'string' ? rawSince : '';
  const serverCursor = getSyncCursor();

  if (clientSince && clientSince === serverCursor) {
    res.setHeader('Server-Timing', `sync-ram;dur=${(performance.now() - start).toFixed(2)}`);
    return res.status(304).end();
  }

  const sinceDate = clientSince ? new Date(clientSince) : new Date(0);

  try {
    const [employees, announcements, notifications, unreadNotificationsCount] = await Promise.all([
      safe('delta-employees', () => getDirectory(sinceDate), []),
      safe('delta-announcements', () => getAnnouncements(user.branchId ?? null, sinceDate), []),
      safe('delta-notifications', () => getNotificationsForUser(user.id, user.branchId ?? undefined, sinceDate), []),
      safe('delta-unreadNotificationsCount', () => getUnreadCount(user.id, user.branchId ?? undefined), 0),
    ]);

    res.setHeader('Server-Timing', `sync-db;dur=${(performance.now() - start).toFixed(2)}`);
    res.json({
      changes: { employees, announcements, notifications },
      unreadNotificationsCount,
      syncCursor: serverCursor,
    });
  } catch (err) {
    next(err);
  }
});

export const shellRoutes = router;
