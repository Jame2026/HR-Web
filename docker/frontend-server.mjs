
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, request as httpRequest } from 'node:http'; // NOSONAR: container binds behind TLS termination and probes HTTP locally.
import { request as httpsRequest } from 'node:https';
import { extname, join, normalize, sep } from 'node:path';

const PORT = Number(process.env.PORT) || 3000;
const ROOT = join(import.meta.dirname, 'out');
const INDEX = join(ROOT, 'index.html');

const UPSTREAM = new URL(process.env.API_UPSTREAM || 'http://api:4000'); // NOSONAR: internal Docker network upstream; set API_UPSTREAM=https://... for external links.
const PROXY_PREFIXES = ['/api', '/api-docs', '/health', '/iclock'];
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade',
]);

function isProxied(path) {
  return PROXY_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function proxy(req, res) {
  const headers = { ...req.headers };
  for (const name of Object.keys(headers)) {
    if (HOP_BY_HOP.has(name)) delete headers[name];
  }
  const incomingHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (incomingHost) headers['x-forwarded-host'] = incomingHost;
  headers.host = UPSTREAM.host;
  headers['x-forwarded-for'] = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');

  const send = UPSTREAM.protocol === 'https:' ? httpsRequest : httpRequest; // NOSONAR: supports internal Docker HTTP upstream and HTTPS when configured.
  const upstream = send({
    protocol: UPSTREAM.protocol,
    hostname: UPSTREAM.hostname,
    port: UPSTREAM.port || (UPSTREAM.protocol === 'https:' ? 443 : 80),
    method: req.method,
    path: req.url,
    headers,
  }, (upstreamRes) => {
    const responseHeaders = { ...upstreamRes.headers };
    for (const name of Object.keys(responseHeaders)) {
      if (HOP_BY_HOP.has(name)) delete responseHeaders[name];
    }
    res.writeHead(upstreamRes.statusCode ?? 502, responseHeaders);
    upstreamRes.pipe(res);
  });

  upstream.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end(`Bad gateway: ${err.code || err.message}\n`);
  });

  req.pipe(upstream);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

async function findFile(urlPath) {
  const file = normalize(join(ROOT, urlPath));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return null; // path traversal
  const info = await stat(file).catch(() => null);
  return info?.isFile() ? { file, size: info.size } : null;
}

function extractPathname(rawUrl) {
  if (!rawUrl?.startsWith('/') || rawUrl.startsWith('//')) {
    throw new Error('Invalid request target');
  }
  const end = rawUrl.search(/[?#]/);
  return decodeURIComponent(end === -1 ? rawUrl : rawUrl.slice(0, end));
}

createServer(async (req, res) => { // NOSONAR: internal container server; TLS terminates at reverse proxy.
  let path;
  try {
    path = extractPathname(req.url);
  } catch {
    res.writeHead(400).end();
    return;
  }

  if (path === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok\n');
    return;
  }

  if (isProxied(path)) {
    proxy(req, res);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

 
  let found = await findFile(path);
  if (!found && !extname(path)) found = await findFile('index.html');
  if (!found) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found\n');
    return;
  }

  res.writeHead(200, {
    'Content-Type': TYPES[extname(found.file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': found.size,
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(found.file).pipe(res);
}).listen(PORT, () => console.log(`Hrsystem-Frontend serving ${INDEX} on :${PORT}`));
