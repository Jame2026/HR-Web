/**
 * Postgres-backed fixed-window rate limiter using the check_rate_limit RPC
 * that already exists in the database (created by the edge-function era
 * migration 20260923000000_add_rate_limiting). Falls back to an in-process
 * limiter when the RPC is unavailable (e.g. older restored databases).
 */

export interface RateLimitResult {
  allowed: boolean;
  currentCount: number;
  retryAfterSeconds: number;
}

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function memoryLimit(key: string, maxRequests: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, currentCount: 1, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  const allowed = bucket.count <= maxRequests;
  return {
    allowed,
    currentCount: bucket.count,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export async function checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
  try {
    const { prisma } = await import('../config/database.js');
    const rows = await prisma.$queryRaw<{ allowed: boolean; current_count: number; retry_after_seconds: number }[]>`
      SELECT allowed, current_count, retry_after_seconds FROM public.check_rate_limit(
        ${key}, ${maxRequests}::int, ${windowSeconds}::int
      )`;
    const row = Array.isArray(rows) ? rows[0] : undefined;
    if (!row) return { allowed: true, currentCount: 1, retryAfterSeconds: 0 };
    return {
      allowed: row.allowed ?? true,
      currentCount: Number(row.current_count ?? 1),
      retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
    };
  } catch {
    return memoryLimit(key, maxRequests, windowSeconds);
  }
}
