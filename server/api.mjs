import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ApiError, fail } from './store.mjs';

const MAX_BODY = 262144;
const SESSION_SECONDS = 8 * 60 * 60;
const routes = new Set([
  'GET /api/catalog', 'GET /api/content', 'POST /api/order-quotes', 'POST /api/events',
  'POST /api/admin/login', 'POST /api/admin/logout',
  'GET /api/admin/catalog', 'PUT /api/admin/catalog', 'GET /api/admin/orders',
  'POST /api/admin/sales', 'GET /api/admin/metrics', 'GET /api/admin/backup', 'GET /api/admin/export',
  'GET /api/admin/content', 'PUT /api/admin/content', 'GET /api/admin/audit',
]);
const digest = value => createHash('sha256').update(value).digest();
const sessionHash = value => digest(value).toString('hex');
const baseHeaders = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Referrer-Policy': 'no-referrer',
};
const response = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8', ...headers },
});
async function readJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) fail(415, 'Usá application/json.');
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY)) fail(413, 'Solicitud demasiado grande.');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'JSON inválido.');
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); fail(413, 'Solicitud demasiado grande.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { fail(400, 'JSON inválido.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail(400, 'Se requiere un objeto JSON.');
  return parsed;
}
function pagination(url) {
  const result = {};
  for (const key of ['limit', 'before']) if (url.searchParams.has(key)) {
    const value = url.searchParams.get(key);
    if (!/^\d{1,16}$/.test(value)) fail(400, 'Paginación inválida.');
    result[key] = Number(value);
  }
  return result;
}
function csvCell(value) {
  let output = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(output) || /^[\t\r\n]/.test(output)) output = `'${output}`;
  return `"${output.replaceAll('"', '""')}"`;
}

export function createApi({ store, adminKey, origin }) {
  if (typeof adminKey !== 'string' || !/^[a-fA-F0-9]{64,128}$/.test(adminKey)) throw new Error('Admin key must contain 32–64 random bytes encoded as hex.');
  const trusted = new URL(origin);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(trusted.hostname);
  if (origin !== trusted.origin || (!loopback && trusted.protocol !== 'https:') || !['http:', 'https:'].includes(trusted.protocol)) throw new Error('A canonical HTTPS origin is required outside loopback.');
  const keyDigest = digest(adminKey);
  const cookie = (token, age = SESSION_SECONDS) => `ecoclean_session=${token}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${loopback ? '' : '; Secure'}`;
  function tokenHash(request) {
    const raw = request.headers.get('cookie') || '';
    if (raw.length > 4096) return '';
    const token = raw.split(';').map(item => item.trim()).find(item => item.startsWith('ecoclean_session='))?.slice(17);
    return /^[a-f0-9]{64}$/.test(token || '') ? sessionHash(token) : '';
  }
  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const path = url.pathname;
      const method = request.method;
      const mutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
      if (mutation && request.headers.get('origin') !== origin) fail(403, 'Origen no permitido.');
      if (!routes.has(`${method} ${path}`) && !(method === 'PATCH' && /^\/api\/admin\/orders\/\d{1,16}$/.test(path))) {
        return response({ error: 'Ruta no encontrada.' }, 404);
      }
      if (method === 'GET' && path === '/api/catalog') return response(store.catalog({ public: true }));
      if (method === 'GET' && path === '/api/content') return response(store.content({ ...pagination(url), public: true }));
      if (method === 'POST' && path === '/api/admin/login') {
        if (!store.rateLimit('login', 10)) fail(429, 'Demasiados intentos. Esperá un minuto.');
        const body = await readJson(request);
        if (typeof body.key !== 'string' || body.key.length > 128 || !timingSafeEqual(digest(body.key), keyDigest)) fail(401, 'Clave incorrecta.');
        const token = randomBytes(32).toString('hex');
        store.createSession(sessionHash(token), Date.now() + SESSION_SECONDS * 1000);
        return response({ authenticated: true }, 200, { 'Set-Cookie': cookie(token) });
      }
      if (path.startsWith('/api/admin/')) {
        const hash = tokenHash(request);
        if (!hash || !store.hasSession(hash)) fail(401, 'Iniciá sesión para continuar.');
        if (method === 'POST' && path === '/api/admin/logout') {
          store.revokeSession(hash);
          return response({ authenticated: false }, 200, { 'Set-Cookie': cookie('', 0) });
        }
        if (path === '/api/admin/catalog') {
          if (method === 'GET') return response(store.catalog());
          if (method === 'PUT') return response(store.updateCatalog(await readJson(request)));
        }
        if (method === 'GET' && path === '/api/admin/orders') return response(store.orders(pagination(url)));
        const orderPath = /^\/api\/admin\/orders\/(\d{1,16})$/.exec(path);
        if (method === 'PATCH' && orderPath) {
          const body = await readJson(request);
          return response(store.updateOrder(Number(orderPath[1]), body.status));
        }
        if (method === 'POST' && path === '/api/admin/sales') return response(store.recordSale(await readJson(request)));
        if (method === 'GET' && path === '/api/admin/metrics') return response(store.metrics());
        if (method === 'GET' && path === '/api/admin/content') return response(store.content(pagination(url)));
        if (method === 'PUT' && path === '/api/admin/content') return response(store.saveContent(await readJson(request)));
        if (method === 'GET' && path === '/api/admin/audit') return response(store.audit(pagination(url)));
        if (method === 'GET' && path === '/api/admin/backup') return response(store.backup(pagination(url)), 200, {
          'Content-Disposition': 'attachment; filename="ecoclean-backup-page.json"',
        });
        if (method === 'GET' && path === '/api/admin/export') {
          const page = store.orders(pagination(url));
          const rows = [['orderId', 'requestId', 'status', 'product', 'presentation', 'quantity', 'priceMinor', 'subtotalMinor', 'createdAt']];
          for (const order of page.items) for (const line of order.quote.lines) rows.push([
            order.id, order.requestId, order.status, line.name, line.presentation, line.quantity, line.priceMinor, line.subtotalMinor, order.createdAt,
          ]);
          return new Response('\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n'), {
            headers: { ...baseHeaders, 'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': 'attachment; filename="ecoclean-orders-page.csv"', 'X-Next-Before': String(page.nextBefore ?? '') },
          });
        }
      }
      if (method === 'POST' && path === '/api/order-quotes') {
        if (!store.rateLimit('orders', 20)) fail(429, 'Demasiados pedidos. Esperá un minuto.');
        return response(store.createOrder(await readJson(request), request.headers.get('idempotency-key')), 201);
      }
      if (method === 'POST' && path === '/api/events') {
        if (!store.rateLimit('events', 60)) fail(429, 'Demasiados eventos. Esperá un minuto.');
        const body = await readJson(request);
        if (!Object.hasOwn(body, 'name') || Object.keys(body).some(key => !['name', 'productId'].includes(key))) fail(400, 'Enviá únicamente nombre e identificador de producto cuando corresponda.');
        store.event(body.name, body.productId);
        return response({ recorded: true });
      }
      return response({ error: 'Ruta no encontrada.' }, 404);
    } catch (error) {
      const known = error instanceof ApiError;
      const status = known ? error.status : 500;
      return response({ error: known ? error.message : 'No se pudo procesar la solicitud.' }, status,
        status === 429 ? { 'Retry-After': '60' } : {});
    }
  };
}
