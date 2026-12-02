import cors, { CorsOptions } from 'cors';
import { env } from '../../config/env.js';

/**
 * 🌐 1. Static Production & Development URLs
 * These origins are always whitelisted by default.
 */
const STATIC_ALLOWED_ORIGINS: string[] = [
  'https://hrsystem.opssolution.tech',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:3002',
  'http://localhost:4000',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3002',
  'http://127.0.0.1:4000',
  'https://13.229.227.173',
  'http://localhost:8081',
];

/**
 * ⚙️ 2. Dynamic Origins from Environment Variables (.env.docker)
 * Resolves env.FRONTEND_URL and env.CORS_ORIGIN
 */
function getAllowedOrigins(): string[] | boolean {
  // If explicitly set to '*' allow all (useful for dev)
  if (env.CORS_ORIGIN === '*') {
    return true;
  }

  const origins = new Set<string>(
    STATIC_ALLOWED_ORIGINS.map((url) => url.replace(/\/$/, ''))
  );

  // Read FRONTEND_URL / VITE_APP_URL from env.ts
  if (env.FRONTEND_URL) {
    env.FRONTEND_URL.split(',').forEach((url) => {
      const trimmed = url.trim().replace(/\/$/, '');
      if (trimmed) origins.add(trimmed);
    });
  }

  // Read CORS_ORIGIN from env.ts
  if (env.CORS_ORIGIN) {
    env.CORS_ORIGIN.split(',').forEach((url) => {
      const trimmed = url.trim().replace(/\/$/, '');
      if (trimmed) origins.add(trimmed);
    });
  }

  return Array.from(origins);
}

const corsOptions: CorsOptions = {
  origin: (requestOrigin, callback) => {
    const allowed = getAllowedOrigins();

    // 1. Allow mobile apps, curl, server-to-server (no Origin header)
    if (!requestOrigin) {
      return callback(null, true);
    }

    // 2. Wildcard mode
    if (allowed === true) {
      return callback(null, true);
    }

    // 3. Exact origin match or preview domain matching (*.opssolution.tech)
    const normalizedOrigin = requestOrigin.replace(/\/$/, '');
    let isAllowed = (allowed as string[]).includes(normalizedOrigin);
    if (!isAllowed) {
      try {
        const origin = new URL(requestOrigin);
        isAllowed = origin.protocol === 'https:' && origin.hostname.endsWith('.opssolution.tech');
        // Tunnel domains used for testing. Keep them out of production.
        if (!isAllowed && env.NODE_ENV !== 'production') {
          isAllowed = origin.protocol === 'https:' && (
            origin.hostname.endsWith('.ngrok-free.dev') ||
            origin.hostname.endsWith('.ngrok-free.app') ||
            origin.hostname.endsWith('.ngrok.io') ||
            origin.hostname.endsWith('.trycloudflare.com') ||
            origin.hostname.endsWith('.exp.direct')
          );
        }
      } catch {
        isAllowed = false;
      }
    }

    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked for origin: ${requestOrigin}`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Idempotency-Key',
    'Authorization',
    'X-Requested-With',
    'X-Request-Id',
    'Accept',
    'Origin',
  ],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 86400, // 24 hours pre-flight caching
};

export const corsSecurity = cors(corsOptions);
