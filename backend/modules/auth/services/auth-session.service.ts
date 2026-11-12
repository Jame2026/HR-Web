import { tokenService } from './token.service.js';
import { UnauthorizedError } from '../../../utils/http-error.js';
import type { RequestMeta } from './auth.service.js';

export async function refresh(refreshToken: string, meta: RequestMeta = {}) {
    const tokens = await tokenService.rotateSession(refreshToken, meta.userAgent, meta.ip);
    if (!tokens) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
    return tokens;
  }

export async function logout(refreshToken: string) {
    if (refreshToken) {
      await tokenService.revokeSessionByRefreshToken(refreshToken);
    }
    return { success: true };
  }

