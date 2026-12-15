import type { Request, Response, NextFunction } from 'express';

interface DynamicLimitConfig {
  otpCodesPerHour: number;
  otpResendWaitMs: number;
  resetPerHour: number;
  resetResendWaitMs: number;
}

let _dynamicConfigCache: DynamicLimitConfig | null = null;
let _dynamicConfigFetchedAt = 0;
const DYNAMIC_CONFIG_TTL_MS = 60_000;

async function getDynamicRateLimitConfig(): Promise<DynamicLimitConfig> {
  const now = Date.now();
  if (_dynamicConfigCache && now - _dynamicConfigFetchedAt < DYNAMIC_CONFIG_TTL_MS) {
    return _dynamicConfigCache;
  }

  try {
    const { prisma } = await import('../../config/database.js');
    const data = await prisma.system_settings.findMany({
      where: { key: { in: [
        'otp_codes_per_hour',
        'otp_resend_wait_seconds',
        'password_reset_per_hour',
        'password_reset_resend_wait_seconds',
      ] } },
      select: { key: true, value: true },
    });

    const map: Record<string, string> = {};
    (data || []).forEach(({ key, value }) => {
      map[key] = value ?? '';
    });

    _dynamicConfigCache = {
      otpCodesPerHour: Math.max(1, Number.parseInt(map['otp_codes_per_hour'] ?? '3', 10) || 3),
      otpResendWaitMs: Math.max(10_000, (Number.parseInt(map['otp_resend_wait_seconds'] ?? '60', 10) || 60) * 1000),
      resetPerHour: Math.max(1, Number.parseInt(map['password_reset_per_hour'] ?? '3', 10) || 3),
      resetResendWaitMs: Math.max(10_000, (Number.parseInt(map['password_reset_resend_wait_seconds'] ?? '60', 10) || 60) * 1000),
    };
    _dynamicConfigFetchedAt = now;
  } catch {
    _dynamicConfigCache = {
      otpCodesPerHour: 3,
      otpResendWaitMs: 60_000,
      resetPerHour: 3,
      resetResendWaitMs: 60_000,
    };
    _dynamicConfigFetchedAt = now;
  }

  return _dynamicConfigCache!;
}

/**
 * Dynamic OTP rate limiter — reads limits from system_settings (Settings → 🔐 OTP).
 */
const _otpHitStore = new Map<string, number[]>();
const _otpLastSent = new Map<string, number>();

export async function dynamicOtpLimiter(req: Request, res: Response, next: NextFunction) {
  const cfg = await getDynamicRateLimitConfig();

  const identifier = (
    req.body?.identifier ||
    req.body?.email ||
    req.body?.phone ||
    req.headers['x-forwarded-for'] ||
    req.ip ||
    'unknown'
  ) as string;
  const key = String(identifier).toLowerCase().trim();
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;

  // 1. Resend wait check
  const lastSent = _otpLastSent.get(key) ?? 0;
  const waitRemaining = Math.ceil((lastSent + cfg.otpResendWaitMs - now) / 1000);
  if (waitRemaining > 0) {
    res.setHeader('Retry-After', waitRemaining);
    return res.status(429).json({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `Please wait ${waitRemaining} second${waitRemaining !== 1 ? 's' : ''} before requesting a new code.`,
      retryAfterSeconds: waitRemaining,
    });
  }

  // 2. Hourly quota check
  const cutoff = now - windowMs;
  const hits = (_otpHitStore.get(key) ?? []).filter((t) => t > cutoff);

  if (hits.length >= cfg.otpCodesPerHour) {
    const resetSec = Math.ceil((hits[0] + windowMs - now) / 1000);
    res.setHeader('Retry-After', resetSec);
    res.setHeader('RateLimit-Limit', cfg.otpCodesPerHour);
    res.setHeader('RateLimit-Remaining', 0);
    res.setHeader('RateLimit-Reset', resetSec);
    return res.status(429).json({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `OTP limit reached. You can request at most ${cfg.otpCodesPerHour} code${cfg.otpCodesPerHour !== 1 ? 's' : ''} per hour. Try again in ${resetSec}s.`,
      retryAfterSeconds: resetSec,
    });
  }

  // 3. Record this request
  hits.push(now);
  _otpHitStore.set(key, hits);
  _otpLastSent.set(key, now);

  res.setHeader('RateLimit-Limit', cfg.otpCodesPerHour);
  res.setHeader('RateLimit-Remaining', Math.max(0, cfg.otpCodesPerHour - hits.length));
  res.setHeader('RateLimit-Reset', Math.ceil(windowMs / 1000));

  next();
}

/**
 * Dynamic Password Reset Rate Limiter
 */
const _pwResetHitStore = new Map<string, number[]>();
const _pwResetLastSent = new Map<string, number>();

export async function dynamicPasswordResetLimiter(req: Request, res: Response, next: NextFunction) {
  const cfg = await getDynamicRateLimitConfig();

  const identifier = (
    req.body?.identifier ||
    req.body?.email ||
    req.headers['x-forwarded-for'] ||
    req.ip ||
    'unknown'
  ) as string;
  const key = String(identifier).toLowerCase().trim();
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;

  // 1. Resend wait check
  const lastSent = _pwResetLastSent.get(key) ?? 0;
  const waitRemaining = Math.ceil((lastSent + cfg.resetResendWaitMs - now) / 1000);
  if (waitRemaining > 0) {
    res.setHeader('Retry-After', waitRemaining);
    return res.status(429).json({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `Please wait ${waitRemaining} second${waitRemaining !== 1 ? 's' : ''} before requesting another password reset.`,
      retryAfterSeconds: waitRemaining,
    });
  }

  // 2. Hourly quota check
  const cutoff = now - windowMs;
  const hits = (_pwResetHitStore.get(key) ?? []).filter((t) => t > cutoff);

  if (hits.length >= cfg.resetPerHour) {
    const resetSec = Math.ceil((hits[0] + windowMs - now) / 1000);
    res.setHeader('Retry-After', resetSec);
    res.setHeader('RateLimit-Limit', cfg.resetPerHour);
    res.setHeader('RateLimit-Remaining', 0);
    res.setHeader('RateLimit-Reset', resetSec);
    return res.status(429).json({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `Password reset request limit reached. You can submit at most ${cfg.resetPerHour} request${cfg.resetPerHour !== 1 ? 's' : ''} per hour. Try again in ${resetSec}s.`,
      retryAfterSeconds: resetSec,
    });
  }

  // 3. Record this request
  hits.push(now);
  _pwResetHitStore.set(key, hits);
  _pwResetLastSent.set(key, now);

  res.setHeader('RateLimit-Limit', cfg.resetPerHour);
  res.setHeader('RateLimit-Remaining', Math.max(0, cfg.resetPerHour - hits.length));
  res.setHeader('RateLimit-Reset', Math.ceil(windowMs / 1000));

  next();
}
