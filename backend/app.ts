import express, { Express } from 'express';
import compression from 'compression';
import { routes } from './routes/index.js';
import { biometricRoutes } from './modules/attendance/routes/biometric.routes.js';
import { healthRoutes } from './modules/system/index.js';
import { syncMutationMiddleware } from './shared/middleware/sync-tracker.js';
import {
  securityHeaders,
  corsSecurity,
  sanitizeRequest,
  requestIdMiddleware,
  requestLogger,
  notFoundHandler,
  errorHandler,
} from './middleware/index.js';
import { webApp } from './middleware/web-app.middleware.js';

export function createApp(): Express {
  const app = express();

  // req.ip is taken from X-Forwarded-For only for this many trusted proxies in front of the API.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));

  // 1. Request ID Tracking & Correlation
  app.use(requestIdMiddleware);

  // Built client pages, which carry their own headers. Backend paths pass through.
  app.use(webApp());

  // 2. HTTP Hardening & CORS
  app.use(securityHeaders);
  app.use(corsSecurity);

  // 2b. Response compression (Gzip/Brotli) — shrinks shell bootstrap & delta payloads
  app.use(compression());

  // 2c. In-memory mutation cursor: bumps the Layer-4 sync cursor on 2xx mutations
  // so /shell/sync can return 304 without touching the DB.
  app.use(syncMutationMiddleware);

  // 3. Body Parsing. Routes open to signed-out callers get a small limit; the first parser to run wins.
  app.use(['/api/auth', '/api/v1/auth', '/api/public', '/api/v1/public'],
    express.json({ limit: '100kb' }),
    express.urlencoded({ extended: true, limit: '100kb' }),
    express.text({ type: ['text/plain', 'text/html'], limit: '100kb' }));
  // Terminals send tab-separated text under varying content types.
  app.use('/iclock', express.text({ type: () => true, limit: '15mb' }));
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use(express.text({ type: ['text/plain', 'text/html'], limit: '15mb' }));

  // 4. Request Sanitization (XSS & Injection filtering)
  app.use(sanitizeRequest);

  // 5. Structured Request Logging (with Request IDs)
  app.use(requestLogger);

  // 6. Direct Hardware Endpoint for ZKTeco ADMS terminals (e.g. /iclock/cdata)
  app.use('/iclock', biometricRoutes);

  // 7. Root & Health check probes (/health, /health/ready)
  app.use('/health', healthRoutes);

  // 8. REST API Endpoints (/api and /api/v1)
  app.use('/api/v1', routes);
  app.use('/api', routes);

  // 9. 404 Fallback Handler
  app.use(notFoundHandler);

  // 10. Centralized Safe Error Handler
  app.use(errorHandler);

  return app;
}
