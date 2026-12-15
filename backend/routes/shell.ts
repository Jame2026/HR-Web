import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../shared/middleware/auth.middleware.js';
import { getSyncCursor } from '../shared/middleware/sync-tracker.js';
import { referenceDataService } from '../modules/reference-tools/reference/services/reference-data.service.js';
import type {
  GlobalBootstrapResponse,
  DeltaSyncResponse,
} from '../shared/types/shell.js';
import {
  safe,
  getDirectory,
  getAnnouncements,
  getCachedAnnouncements,
  getSettings,
  getNotificationsForUser,
  getUnreadCount,
  getReferenceBundle,
  getOrganizationBundle,
  getProfile,
} from './shell-data.js';
import type { SystemSettingRow } from './shell-data.js';

const router = Router();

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
          branchId: user.branchId ?? null,
          permissions: [user.role || 'STAFF'],
        }),
        safe('reference', getReferenceBundle, {
          positions: [], employeeTypes: [], employeeLevels: [], contractTypes: [], jobStatuses: [], leaveTypes: [],
        }),
        safe('organization', getOrganizationBundle, { departments: [], branches: [] }),
        safe('holidays', () => referenceDataService.getHolidays(new Date().getFullYear(), user.branchId ?? undefined), []),
        safe('settings', getSettings, []),
        safe('employeeDirectory', () => getDirectory(null), []),
        safe('announcements', () => getCachedAnnouncements(user.branchId ?? null), []),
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
  // Invalid client cursors must never silently narrow the delta — Prisma would reject the
  // query, every safe() would fall back to [], and the client would skip real changes.
  const deltaSince = !clientSince || Number.isNaN(sinceDate.getTime()) ? new Date(0) : sinceDate;

  try {
    const [employees, announcements, notifications, unreadNotificationsCount] = await Promise.all([
      safe('delta-employees', () => getDirectory(deltaSince), []),
      safe('delta-announcements', () => getAnnouncements(user.branchId ?? null, deltaSince), []),
      safe('delta-notifications', () => getNotificationsForUser(user.id, user.branchId ?? undefined, deltaSince), []),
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
