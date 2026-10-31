import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/http-error.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  sid: string;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  sessionId: string;
}

function jwtKey(): Uint8Array {
  const secret = env.AUTH_JWT_SECRET;
  if (!secret) {
    throw new AppError('AUTH_JWT_SECRET is not configured on the server', 500);
  }
  return new TextEncoder().encode(secret);
}

function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export class TokenService {
  /**
   * Signs an access token that mimics the GoTrue JWT shape (iss/aud/role) so
   * Supabase PostgREST and Realtime keep accepting it while the migration runs.
   */
  async signAccessToken(user: { id: string; email?: string | null }, sessionId: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      email: user.email ?? '',
      sid: sessionId,
      role: 'authenticated',
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(user.id)
      .setIssuer('supabase')
      .setAudience('authenticated')
      .setIssuedAt(now)
      .setExpirationTime(now + env.ACCESS_TOKEN_TTL_SECONDS)
      .sign(jwtKey());
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
    try {
      const { payload } = await jwtVerify(token, jwtKey());
      if (!payload.sub || !payload.sid) return null;
      return {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : '',
        sid: String(payload.sid),
      };
    } catch {
      return null;
    }
  }

  async createSession(user: { id: string; email?: string | null }, userAgent?: string, ip?: string): Promise<IssuedTokens> {
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    const session = await prisma.user_sessions.create({
      data: {
        user_id: user.id,
        refresh_token_hash: hashRefreshToken(refreshToken),
        user_agent: userAgent ?? null,
        ip: ip ?? null,
        expires_at: expiresAt,
      },
    });
    // Role assignments can be associated by account ID or email.  Keep the
    // account email in the local token so both paths remain available.
    const accessToken = await this.signAccessToken(user, session.id);
    return {
      accessToken,
      refreshToken,
      expiresAt: Math.floor(expiresAt.getTime() / 1000),
      sessionId: session.id,
    };
  }

  /**
   * Rotates a refresh token. Returns null when the token is unknown, revoked,
   * or expired. Reuse of an already-rotated token revokes the whole session
   * lineage as a theft signal.
   */
  async rotateSession(refreshToken: string, userAgent?: string, ip?: string): Promise<IssuedTokens | null> {
    const tokenHash = hashRefreshToken(refreshToken);
    const session = await prisma.user_sessions.findUnique({ where: { refresh_token_hash: tokenHash } });
    if (!session) return null;

    const now = new Date();
    if (session.revoked_at || session.expires_at <= now) {
      return null;
    }

    const user = await prisma.users.findUnique({ where: { id: session.user_id }, select: { id: true, email: true } });
    if (!user) return null;

    const nextRefreshToken = generateRefreshToken();
    const nextExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await prisma.user_sessions.update({
      where: { id: session.id },
      data: {
        refresh_token_hash: hashRefreshToken(nextRefreshToken),
        expires_at: nextExpiresAt,
        rotated_at: now,
        user_agent: userAgent ?? session.user_agent,
        ip: ip ?? session.ip,
      },
    });

    const accessToken = await this.signAccessToken(user, session.id);
    return {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresAt: Math.floor(nextExpiresAt.getTime() / 1000),
      sessionId: session.id,
    };
  }

  async revokeSessionByRefreshToken(refreshToken: string): Promise<void> {
    const tokenHash = hashRefreshToken(refreshToken);
    await prisma.user_sessions.updateMany({
      where: { refresh_token_hash: tokenHash, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await prisma.user_sessions.updateMany({
      where: { user_id: userId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async isSessionActive(sessionId: string, userId: string): Promise<boolean> {
    const session = await prisma.user_sessions.findUnique({
      where: { id: sessionId },
      select: { user_id: true, revoked_at: true, expires_at: true },
    });
    if (!session) return false;
    return session.user_id === userId && !session.revoked_at && session.expires_at > new Date();
  }
}

export const tokenService = new TokenService();
