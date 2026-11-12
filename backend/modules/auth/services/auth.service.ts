import { refresh, logout } from './auth-session.service.js';
import { phoneLoginVariants, assignedRoleName } from './auth-identifiers.js';
import { changePassword, setPassword, updateProfileMetadata } from './auth-password.service.js';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { AuthRepository, authRepository } from '../repositories/auth.repository.js';
import { tokenService } from './token.service.js';
import { passwordResetService } from './password-reset.service.js';
import { LoginDTO, ForgotPasswordDTO, ResetPasswordDTO } from '../validators/auth.validator.js';
import { UnauthorizedError, TooManyRequestsError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';

interface LoginLockoutRecord {
  failedAttempts: number;
  stage: number;
  lockoutUntil: number;
  lastFailedAt: number;
}

const loginLockoutStore = new Map<string, LoginLockoutRecord>();
export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

export class AuthService {
  constructor(private repo: AuthRepository = authRepository) {}

  /**
   * Authenticate user with Email & Password against the local account store
   * (auth.users rows written by the Express auth stack) with escalating lockout:
   * - 5 consecutive failures -> 1 minute lockout
   * - 1 attempt allowed after 1 minute -> if failed, 5 minutes lockout (1x5)
   * - 1 attempt allowed after 5 minutes -> if failed, 25 minutes lockout (5x5)
   * - Successful login resets the lockout record
   */
  async login(dto: LoginDTO, meta: RequestMeta = {}) {
    const identifier = dto.email.trim();
    const emailKey = identifier.toLowerCase();
    const phoneVariants = phoneLoginVariants(identifier);
    const now = Date.now();
    const existing = loginLockoutStore.get(emailKey);

    if (existing && existing.lockoutUntil > now) {
      const retryAfterSeconds = Math.ceil((existing.lockoutUntil - now) / 1000);
      const minutes = Math.ceil(retryAfterSeconds / 60);
      const timeStr = retryAfterSeconds > 60
        ? `${minutes} minute${minutes !== 1 ? 's' : ''}`
        : `${retryAfterSeconds} second${retryAfterSeconds !== 1 ? 's' : ''}`;
      throw new TooManyRequestsError(
        `Too many failed login attempts. Please wait ${timeStr} before trying again.`,
        { retryAfterSeconds, stage: existing.stage }
      );
    }

    // (uses module-level prisma)
    const account = await prisma.users.findFirst({
      where: {
        deleted_at: null,
        OR: phoneVariants
          ? [
              ...phoneVariants.emails.map((email) => ({ email: { equals: email, mode: 'insensitive' as const } })),
              { phone: { in: phoneVariants.phones } },
            ]
          : [{ email: { equals: identifier, mode: 'insensitive' } }],
      },
    });

    const passwordValid =
      account?.encrypted_password && !account.banned_until
        ? await bcrypt.compare(dto.password, account.encrypted_password)
        : false;

    if (!account || !passwordValid) {
      let rec = loginLockoutStore.get(emailKey) || {
        failedAttempts: 0,
        stage: 0,
        lockoutUntil: 0,
        lastFailedAt: 0,
      };

      rec.failedAttempts += 1;
      rec.lastFailedAt = now;

      if (rec.stage === 0) {
        if (rec.failedAttempts >= 5) {
          rec.stage = 1;
          rec.lockoutUntil = now + 60 * 1000;
          loginLockoutStore.set(emailKey, rec);
          throw new TooManyRequestsError(
            'Too many failed login attempts. Please wait 1 minute before trying again.',
            { retryAfterSeconds: 60, stage: 1 }
          );
        }
        const remaining = 5 - rec.failedAttempts;
        loginLockoutStore.set(emailKey, rec);
        throw new UnauthorizedError(
          `Invalid credentials. You have ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining before temporary lockout.`
        );
      }

      let durationSec = 60;
      const nextStage = rec.stage + 1;
      if (rec.stage === 1) {
        durationSec = 5 * 60;
      } else {
        durationSec = 25 * 60;
      }

      rec.stage = nextStage;
      rec.lockoutUntil = now + durationSec * 1000;
      loginLockoutStore.set(emailKey, rec);
      const minutes = Math.round(durationSec / 60);
      throw new TooManyRequestsError(
        `Too many failed login attempts. Please wait ${minutes} minutes before trying again.`,
        { retryAfterSeconds: durationSec, stage: rec.stage }
      );
    }

    loginLockoutStore.delete(emailKey);

    let employee = null;
    try {
      employee = account?.email
        ? await this.repo.findEmployeeByEmail(account.email)
        : null;
      if (!employee && phoneVariants) {
        employee = await prisma.employees.findFirst({
          where: { deleted_at: null, phone: { in: phoneVariants.phones } },
        });
      }
    } catch (dbErr: any) {
      logger.warn('[Auth] Employee database lookup failed during login:', dbErr?.message || dbErr);
    }

    let telegramOtpEnabled = true;
    try {
      // (uses module-level prisma)
      const setting = await prisma.system_settings.findUnique({ where: { key: 'telegram_otp_enabled' } });
      if (setting && setting.value === 'false') {
        telegramOtpEnabled = false;
      }
    } catch (settingErr: any) {
      logger.warn('[Auth] Failed to check telegram_otp_enabled setting:', settingErr?.message || settingErr);
    }

    try {
      // (uses module-level prisma)
      await prisma.users.update({
        where: { id: account.id },
        data: { last_sign_in_at: new Date() },
      });
    } catch {
      // Non-fatal
    }

    const tokens = await tokenService.createSession(
      { id: account.id, email: account.email },
      meta.userAgent,
      meta.ip
    );
    const email = account.email || '';
    const assignedRole = await assignedRoleName(account.id, account.email);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      telegramOtpEnabled,
      user: {
        id: account.id,
        email,
        role: assignedRole || employee?.role || 'STAFF',
      },
      employee: employee
        ? {
            id: employee.id,
            employeeCode: employee.employee_code,
            firstName: employee.first_name,
            lastName: employee.last_name,
            email: employee.email,
            phone: employee.phone,
            role: employee.role,
            branchId: employee.branch_id,
            department: employee.department,
          }
        : null,
    };
  }

  refresh = refresh;
  logout = logout;

  /**
   * Request password reset. Creates an audit row and alerts admins via Telegram.
   * The approval flow lives in PasswordResetService (admin approve/reject).
   */
  async requestPasswordReset(dto: ForgotPasswordDTO, meta: RequestMeta = {}) {
    return passwordResetService.requestReset({ identifier: dto.email, ip: meta.ip });
  }

  /**
   * Reset user password using a one-time reset token (issued on admin approval)
   * or, for backward compatibility during rollout, a pending request ID.
   */
  async resetPassword(dto: ResetPasswordDTO) {
    return passwordResetService.resetWithToken(dto.token, dto.newPassword);
  }

  changePassword = changePassword;
  setPassword = setPassword;

  /**
   * Get current authenticated user profile
   */
  async getCurrentUser(userId: string, email?: string) {
    const account = await prisma.users.findUnique({ where: { id: userId } });
    const assignedRole = await assignedRoleName(userId, email ?? account?.email);
    let employee = null;
    try {
      employee = email
        ? await this.repo.findEmployeeByEmail(email)
        : await this.repo.findEmployeeById(userId);
    } catch (dbErr: any) {
      // Authentication accounts can exist without an employee profile. Keep
      // /auth/me usable when the optional employee lookup fails, as login does.
      logger.warn('[Auth] Employee database lookup failed while loading current user:', dbErr?.message || dbErr);
    }

    const metadata = (account?.raw_user_meta_data as Record<string, any>) || {};
    const appMetadata = (account?.raw_app_meta_data as Record<string, any>) || {};

    if (!employee) {
      return {
        id: userId,
        email: email ?? account?.email,
        role: assignedRole || 'STAFF',
        created_at: account?.created_at?.toISOString() ?? null,
        last_sign_in_at: account?.last_sign_in_at?.toISOString() ?? null,
        user_metadata: metadata,
        app_metadata: appMetadata,
        employee: null,
      };
    }

    return {
      id: userId,
      email: employee.email || email,
      role: assignedRole || employee.role || 'STAFF',
      created_at: account?.created_at?.toISOString() ?? null,
      last_sign_in_at: account?.last_sign_in_at?.toISOString() ?? null,
      user_metadata: metadata,
      app_metadata: appMetadata,
      employee: {
        id: employee.id,
        employeeCode: employee.employee_code,
        firstName: employee.first_name,
        lastName: employee.last_name,
        phone: employee.phone,
        department: employee.department,
        position: employee.position,
        branchId: employee.branch_id,
        workLocationId: employee.default_work_location_id,
        role: employee.role,
        status: employee.status,
      },
    };
  }

  updateProfileMetadata = updateProfileMetadata;

}

export const authService = new AuthService();
