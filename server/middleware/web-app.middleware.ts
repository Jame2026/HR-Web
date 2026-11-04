import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import helmet from 'helmet';

const BACKEND_PATHS = /^\/(api|iclock|health)(\/|$)/;

// The API's strict CSP would block the client's Google Fonts, Maps, Firebase and object-store
// requests, so pages get their own headers. Replace this with a real CSP once those origins are listed.
const pageHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

/**
 * Serves the Vite build (<cwd>/out, or WEB_ROOT) and falls back to index.html for client routes.
 * Does nothing when no build exists, as in development, where Vite serves the client.
 */
export function webApp(webRoot = process.env.WEB_ROOT || join(process.cwd(), 'out')): RequestHandler {
  const indexHtml = join(webRoot, 'index.html');
  if (!existsSync(indexHtml)) return (_req, _res, next) => next();

  const pages = Router();
  pages.use(pageHeaders);
  pages.use('/assets', express.static(join(webRoot, 'assets'), { immutable: true, maxAge: '1y', index: false }));
  pages.use(express.static(webRoot, {
    index: false,
    setHeaders: (res, path) => { if (path.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); },
  }));
  pages.use((req, res, next) => {
    // A missing file (/assets/old.js) stays a 404 rather than returning the page as its content.
    if (extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });

  return (req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') && !BACKEND_PATHS.test(req.path)) return pages(req, res, next);
    next();
  };
}
