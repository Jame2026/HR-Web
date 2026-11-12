import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../../utils/http-error.js';
import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role?: string;
  permissions?: string[];
  branchId?: string;
  employeeId?: string;
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new UnauthorizedError('No authentication token provided'));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new UnauthorizedError('Invalid authentication token format'));
    }

    // Primary: tokens issued by the local Express auth stack.
    const localClaims = await tokenService.verifyAccessToken(token);
    if (localClaims) {
      const sessionActive = await tokenService.isSessionActive(localClaims.sid, localClaims.sub);
      if (!sessionActive) {
        return next(new UnauthorizedError('Session has expired or been revoked'));
      }

      const syntheticPhone = localClaims.email.toLowerCase().endsWith('@phone.hrmsystem.local')
        ? localClaims.email.slice(0, -'@phone.hrmsystem.local'.length).replace(/\D/g, '')
        : '';
      const nationalPhone = syntheticPhone.startsWith('855') ? `0${syntheticPhone.slice(3)}` : syntheticPhone;
      const phoneTail = nationalPhone.replace(/^0+/, '');
      const employee = await prisma.employees.findFirst({
        where: {
          OR: [
            ...(localClaims.email ? [{ email: { equals: localClaims.email, mode: 'insensitive' as const } }] : []),
            { id: localClaims.sub },
            ...(phoneTail ? [{ phone: { in: [nationalPhone, phoneTail, `855${phoneTail}`, `+855${phoneTail}`] } }] : []),
          ],
          deleted_at: null,
        },
        select: { id: true, role: true, branch_id: true, email: true },
      });
      const assignment = await prisma.user_role_assignments.findFirst({
        where: {
          deleted_at: null,
          OR: [
            { user_id: localClaims.sub },
            ...(localClaims.email ? [{ email: { equals: localClaims.email, mode: 'insensitive' as const } }] : []),
          ],
        },
        select: { app_roles: { select: { name: true } } },
        orderBy: { updated_at: 'desc' },
      });

      req.user = {
        id: localClaims.sub,
        email: localClaims.email,
        role: assignment?.app_roles?.name || employee?.role || 'STAFF',
        branchId: employee?.branch_id || undefined,
        employeeId: employee?.id || undefined,
        sessionId: localClaims.sid,
      };
      return next();
    }

    return next(new UnauthorizedError('Invalid or expired session token'));
  } catch (err) {
    next(new UnauthorizedError('Authentication verification failed'));
  }
}
