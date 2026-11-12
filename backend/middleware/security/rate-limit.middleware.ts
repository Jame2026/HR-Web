import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../../modules/auth/services/token.service.js';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  statusCode?: number;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
}

interface ClientHistory {
  hits: number[];
}

export function createRateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    message = 'Too many requests, please try again later.',
    statusCode = 429,
    keyGenerator = (req: Request) => {
      const forwarded = req.headers['x-forwarded-for'];
      if (forwarded) {
        return String(forwarded).split(',')[0]?.trim() || req.ip || 'unknown';
      }
      return req.ip || req.socket.remoteAddress || 'unknown';
    },
    skip = () => false,
  } = options;

  const storage = new Map<string, ClientHistory>();

  // Cleanup expired hits every 5 minutes
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    const cutoff = now - windowMs;
    for (const [key, record] of storage.entries()) {
      const validHits = record.hits.filter((t) => t > cutoff);
      if (validHits.length === 0) {
        storage.delete(key);
      } else {
        storage.set(key, { hits: validHits });
      }
    }
  }, 5 * 60 * 1000);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    if (skip(req)) {
      return next();
    }

    const key = keyGenerator(req);
    const now = Date.now();
    const cutoff = now - windowMs;

    const record = storage.get(key) || { hits: [] };
    const activeHits = record.hits.filter((t) => t > cutoff);

    const remaining = Math.max(0, max - activeHits.length - 1);
    const resetTime = activeHits.length > 0 ? Math.ceil((activeHits[0] + windowMs - now) / 1000) : Math.ceil(windowMs / 1000);

    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', resetTime);

    if (activeHits.length >= max) {
      res.setHeader('Retry-After', resetTime);
      return res.status(statusCode).json({
        statusCode,
        error: 'Too Many Requests',
        message,
        retryAfterSeconds: resetTime,
      });
    }

    activeHits.push(now);
    storage.set(key, { hits: activeHits });

    next();
  };
}

function positiveLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/** Allow navigation and polling without pooling all signed-in users behind one IP. */
export function createGeneralApiLimiter({
  windowMs = 60 * 1000,
  authenticatedMax = positiveLimit(process.env.API_AUTHENTICATED_RATE_LIMIT, 600),
  anonymousMax = positiveLimit(process.env.API_ANONYMOUS_RATE_LIMIT, 120),
  verifyToken = (token: string) => tokenService.verifyAccessToken(token),
}: {
  windowMs?: number;
  authenticatedMax?: number;
  anonymousMax?: number;
  verifyToken?: (token: string) => Promise<{ sub: string } | null>;
} = {}) {
  const subjects = new WeakMap<Request, string>();
  const message = 'API rate limit exceeded. Please wait a minute before making more requests.';
  const authenticatedLimiter = createRateLimiter({
    windowMs, max: authenticatedMax, message,
    keyGenerator: (req) => subjects.get(req)!,
  });
  const anonymousLimiter = createRateLimiter({ windowMs, max: anonymousMax, message });

  return async (req: Request, res: Response, next: NextFunction) => {
    const authorization = req.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    // Verify the signature before using a claimed identity as a bucket key.
    // Endpoint authentication still checks session validity and permissions.
    const claims = token ? await verifyToken(token).catch(() => null) : null;
    if (claims?.sub) {
      subjects.set(req, claims.sub);
      return authenticatedLimiter(req, res, next);
    }
    return anonymousLimiter(req, res, next);
  };
}

export const generalApiLimiter = createGeneralApiLimiter();

/**
 * Login endpoint flood limiter: protects server from automated flood attacks
 * (Credential lockout with 5 attempts -> 1m -> 5m -> 25m is enforced in authService)
 */
export const authLoginLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many login requests from your network. Please wait a minute before trying again.',
  keyGenerator: (req: Request) => {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      return String(Array.isArray(forwarded) ? forwarded[0] : forwarded).split(',')[0]?.trim() || 'unknown';
    }
    return req.ip || req.socket.remoteAddress || 'unknown';
  },
});

/**
 * Password reset / OTP rate limiter: 3 requests per 15 minutes per IP + Email
 */
export const passwordResetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: 'Too many password reset requests. Please wait 15 minutes before requesting again.',
  keyGenerator: (req: Request) => {
    const ip = req.headers['x-forwarded-for'] || req.ip || req.socket.remoteAddress || 'unknown';
    const email = req.body?.email ? String(req.body.email).toLowerCase().trim() : '';
    return `pwreset:${ip}:${email}`;
  },
});

// ─── Dynamic Config Cache ──────────────────────────────────────────────────
export { dynamicOtpLimiter, dynamicPasswordResetLimiter } from './dynamic-rate-limit.middleware.js';
