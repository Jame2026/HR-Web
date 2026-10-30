import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../../utils/http-error.js';
import { supabaseAdminClient, supabaseAnonClient } from '../../config/supabase.js';
import { prisma } from '../../config/database.js';
import { tokenService } from '../../services/token.service.js';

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

      const employee = await prisma.employees.findFirst({
        where: {
          OR: [
            ...(localClaims.email ? [{ email: { equals: localClaims.email, mode: 'insensitive' as const } }] : []),
            { id: localClaims.sub },
          ],
          deleted_at: null,
        },
        select: { id: true, role: true, branch_id: true, email: true },
      });

      req.user = {
        id: localClaims.sub,
        email: localClaims.email,
        role: employee?.role || 'STAFF',
        branchId: employee?.branch_id || undefined,
        employeeId: employee?.id || undefined,
        sessionId: localClaims.sid,
      };
      return next();
    }

    // Transition fallback: accept Supabase-issued tokens while mixed sessions exist.
    const authClient = supabaseAdminClient || supabaseAnonClient;
    if (authClient) {
      const { data: userData, error: authError } = await authClient.auth.getUser(token);
      if (!authError && userData?.user) {
        const authUser = userData.user;
        const userEmail = typeof authUser.email === 'string' ? authUser.email : '';
        const userId = typeof authUser.id === 'string' ? authUser.id : '';

        const employee = await prisma.employees.findFirst({
          where: {
            OR: [
              ...(userEmail ? [{ email: { equals: userEmail, mode: 'insensitive' as const } }] : []),
              ...(userId ? [{ id: { equals: userId } }] : []),
            ],
            deleted_at: null,
          },
          select: { id: true, role: true, branch_id: true, email: true },
        });

        req.user = {
          id: authUser.id,
          email: userEmail,
          role: employee?.role || (authUser.app_metadata?.role as string) || 'STAFF',
          branchId: employee?.branch_id || undefined,
          employeeId: employee?.id || undefined,
        };
        return next();
      }
    }

    return next(new UnauthorizedError('Invalid or expired session token'));
  } catch (err) {
    next(new UnauthorizedError('Authentication verification failed'));
  }
}
