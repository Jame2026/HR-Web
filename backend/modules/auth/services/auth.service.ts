import { refresh, logout } from './auth-session.service.js';
import { phoneLoginVariants, assignedRoleName } from './auth-identifiers.js';
import { changePassword, setPassword, updateProfileMetadata } from './auth-password.service.js';
import bcrypt from 'bcryptjs';
import { prisma } from '../../../config/database.js';
import { AuthRepository, authRepository } from '../repositories/auth.repository.js';
import { tokenService } from './token.service.js';
import { isAccessRemoved } from './removed-access.js';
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
function assertLoginNotLocked(emailKey: string, now: number): void {
  const existing = loginLockoutStore.get(emailKey);
  if (!existing || existing.lockoutUntil <= now) return;
  const retryAfterSeconds = Math.ceil((existing.lockoutUntil - now) / 1000);
  const minutes = Math.ceil(retryAfterSeconds / 60);
  const useMinutes = retryAfterSeconds > 60;
  const amount = useMinutes ? minutes : retryAfterSeconds;
  const unit = useMinutes ? 'minute' : 'second';
  const timeStr = `${amount} ${unit}${amount !== 1 ? 's' : ''}`;
  throw new TooManyRequestsError(`Too many failed login attempts. Please wait ${timeStr} before trying again.`,
    { retryAfterSeconds, stage: existing.stage });
}

function rejectInvalidLogin(emailKey: string, now: number): never {
  const rec = loginLockoutStore.get(emailKey) || { failedAttempts: 0, stage: 0, lockoutUntil: 0, lastFailedAt: 0 };
  rec.failedAttempts += 1;
  rec.lastFailedAt = now;
  if (rec.stage === 0) {
    if (rec.failedAttempts >= 5) {
      rec.stage = 1;
      rec.lockoutUntil = now + 60 * 1000;
      loginLockoutStore.set(emailKey, rec);
      throw new TooManyRequestsError('Too many failed login attempts. Please wait 1 minute before trying again.',
        { retryAfterSeconds: 60, stage: 1 });
    }
    const remaining = 5 - rec.failedAttempts;
    loginLockoutStore.set(emailKey, rec);
    throw new UnauthorizedError(`Invalid credentials. You have ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining before temporary lockout.`);
  }
  const durationSec = rec.stage === 1 ? 5 * 60 : 25 * 60;
  rec.stage += 1;
  rec.lockoutUntil = now + durationSec * 1000;
  loginLockoutStore.set(emailKey, rec);
  throw new TooManyRequestsError(`Too many failed login attempts. Please wait ${Math.round(durationSec / 60)} minutes before trying again.`,
    { retryAfterSeconds: durationSec, stage: rec.stage });
}

async function findLoginEmployee(repo: AuthRepository, email: string | null, phoneVariants: ReturnType<typeof phoneLoginVariants>) {
  try {
    const byEmail = email ? await repo.findEmployeeByEmail(email) : null;
    if (byEmail || !phoneVariants) return byEmail;
    return await prisma.employees.findFirst({ where: { deleted_at: null, phone: { in: phoneVariants.phones } } });
  } catch (dbErr: any) {
    logger.warn('[Auth] Employee database lookup failed during login:', dbErr?.message || dbErr);
    return null;
  }
}

async function isTelegramOtpEnabled(): Promise<boolean> {
  try {
    const setting = await prisma.system_settings.findUnique({ where: { key: 'telegram_otp_enabled' } });
    return setting?.value !== 'false';
  } catch (settingErr: any) {
    logger.warn('[Auth] Failed to check telegram_otp_enabled setting:', settingErr?.message || settingErr);
    return true;
  }
}

async function recordLastSignIn(userId: string): Promise<void> {
  try {
    await prisma.users.update({ where: { id: userId }, data: { last_sign_in_at: new Date() } });
  } catch { /* Non-fatal. */ }
}
export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

export class AuthService {
  constructor(private readonly repo: AuthRepository = authRepository) {}

  async login(dto: LoginDTO, meta: RequestMeta = {}) {
    const identifier = dto.email.trim();
    const emailKey = identifier.toLowerCase();
    const phoneVariants = phoneLoginVariants(identifier);
    const now = Date.now();
    assertLoginNotLocked(emailKey, now);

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

    // Same response as a wrong password, so a removed account reveals nothing.
    if (!account || !passwordValid || await isAccessRemoved(account.id, account.email)) rejectInvalidLogin(emailKey, now);

    loginLockoutStore.delete(emailKey);

    const employee = await findLoginEmployee(this.repo, account.email, phoneVariants);
    const telegramOtpEnabled = await isTelegramOtpEnabled();
    await recordLastSignIn(account.id);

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

  async requestPasswordReset(dto: ForgotPasswordDTO, meta: RequestMeta = {}) {
    return passwordResetService.requestReset({ identifier: dto.email, ip: meta.ip });
  }

  async resetPassword(dto: ResetPasswordDTO) {
    return passwordResetService.resetWithToken(dto.token, dto.newPassword);
  }

  changePassword = changePassword;
  setPassword = setPassword;

  async getCurrentUser(userId: string, email?: string, employeeId?: string) {
    // account and employee are independent lookups — run them concurrently
    // (three serial hops to the DB on every bootstrap); the role assignment
    // needs account?.email as a fallback, so it runs right after account.
    const lookupEmployee = () =>
      employeeId
        ? this.repo.findEmployeeById(employeeId)
        : email
          ? this.repo.findEmployeeByEmail(email)
          : this.repo.findEmployeeById(userId);

    const [account, employeeResult] = await Promise.all([
      prisma.users.findUnique({ where: { id: userId } }),
      (async () => {
        try {
          return await lookupEmployee();
        } catch (dbErr: any) {
          logger.warn('[Auth] Employee database lookup failed while loading current user:', dbErr?.message || dbErr);
          return null;
        }
      })(),
    ]);
    const employee = employeeResult ?? null;
    const assignedRole = await assignedRoleName(userId, email ?? account?.email);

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

    const employeeName = [employee.last_name?.trim(), employee.first_name?.trim()].filter(Boolean).join(' ')
      || employee.display_name?.trim() || employee.full_name?.trim();

    return {
      id: userId,
      email: employee.email || email,
      role: assignedRole || employee.role || 'STAFF',
      created_at: account?.created_at?.toISOString() ?? null,
      last_sign_in_at: account?.last_sign_in_at?.toISOString() ?? null,
      user_metadata: employeeName ? { ...metadata, display_name: employeeName, full_name: employeeName } : metadata,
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
