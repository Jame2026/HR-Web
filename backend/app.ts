import express, { Express } from 'express';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './docs/openapi.js';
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

  const swaggerHandler = swaggerUi.setup(openApiDocument, {
    customSiteTitle: 'HR System API Documentation',
    swaggerOptions: { persistAuthorization: true },
  });
  app.get(['/api-docs.json', '/api/docs.json', '/api/v1/docs.json'], (_req, res) => res.json(openApiDocument));
  app.use(['/api-docs', '/api/docs', '/api/v1/docs'], swaggerUi.serve, swaggerHandler);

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

  // 3. Body Parsing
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
