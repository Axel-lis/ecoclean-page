import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { seedCatalog, validateCatalog, quoteCart, whatsappMessage, text, integer } from '../src/domain/commerce.mjs';
import { validateEditorial } from '../src/domain/editorial.mjs';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function fail(status, message) { throw new ApiError(status, message); }
function domain(action) {
  try { return action(); } catch (error) {
    if (error instanceof ApiError) throw error;
    fail(400, error instanceof TypeError ? 'Datos inválidos.' : error.message);
  }
}
const json = JSON.stringify;
const hash = value => createHash('sha256').update(value).digest('hex');
const events = new Set(['catalog_view', 'product_view', 'cart_created', 'whatsapp_opened', 'assistant_used']);
const now = () => new Date().toISOString();
const numericId = value => domain(() => {
  integer(value, Number.MAX_SAFE_INTEGER);
  if (!value) fail(400, 'Identificador inválido.');
  return value;
});
function page({ limit = 50, before = Number.MAX_SAFE_INTEGER } = {}) {
  return domain(() => {
    if (!integer(limit, 100)) fail(400, 'Límite inválido.');
    integer(before, Number.MAX_SAFE_INTEGER);
    return { limit, before };
  });
}
function settings(input) {
  return domain(() => {
    if (!input || !/^\d{8,15}$/.test(input.whatsappNumber)) fail(400, 'Número de WhatsApp inválido.');
    if (!Array.isArray(input.deliveryMethods) || input.deliveryMethods.length > 20) fail(400, 'Entregas inválidas.');
    const deliveryMethods = input.deliveryMethods.map(value => text(value, 120));
    if (deliveryMethods.some(value => !value) || new Set(deliveryMethods).size !== deliveryMethods.length) fail(400, 'Entregas inválidas.');
    return { whatsappNumber: input.whatsappNumber, deliveryMethods };
  });
}
const orderRow = row => ({ id: row.id, requestId: row.request_id, status: row.status,
  ...JSON.parse(row.result), createdAt: row.created_at, updatedAt: row.updated_at });
const saleRow = row => ({ id: row.id, orderId: row.order_id, quote: JSON.parse(row.quote), createdAt: row.created_at });

export function createStore(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = action(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  run('INSERT OR IGNORE INTO catalog VALUES (1,1,?,?)', json(validateCatalog(seedCatalog)),
    json({ whatsappNumber: '5492954474697', deliveryMethods: [] }));

  function catalog(options = {}) {
    const row = get('SELECT version, products, settings FROM catalog WHERE id=1');
    let products = JSON.parse(row.products);
    if (options.public) products = products.filter(p => p.active).map(p => ({ ...p,
      knowledge: p.knowledge.approved ? p.knowledge : { approved: false } }));
    return { products, version: row.version, settings: JSON.parse(row.settings) };
  }
  function saveCatalog(products, currentSettings, version) {
    run('UPDATE catalog SET products=?,settings=?,version=version+1 WHERE id=1 AND version=?',
      json(products), json(currentSettings), version);
    return catalog();
  }
  function addAudit(operation, details) {
    run('INSERT INTO audit(operation,details,created_at) VALUES(?,?,?)', operation, json(details), now());
  }
  function updateCatalog(input) {
    return transaction(() => {
      const current = catalog();
      if (input?.version !== current.version) fail(409, 'El catálogo cambió. Recargá antes de guardar.');
      const products = domain(() => validateCatalog(input.products));
      for (const old of current.products) {
        const replacement = products.find(p => p.id === old.id);
        if (!replacement) fail(400, 'No se eliminan productos; usá active: false.');
        if (old.presentations.some(v => !replacement.presentations.some(n => n.id === v.id))) fail(400, 'No se eliminan presentaciones existentes.');
      }
      const stockAndPrice = [];
      for (const product of products) for (const variant of product.presentations) {
        const old = current.products.find(p => p.id === product.id)?.presentations.find(v => v.id === variant.id);
        if (!old || old.stock !== variant.stock || old.priceMinor !== variant.priceMinor) stockAndPrice.push({ productId: product.id, presentationId: variant.id, before: old ? { stock: old.stock, priceMinor: old.priceMinor } : null, after: { stock: variant.stock, priceMinor: variant.priceMinor } });
      }
      const result = saveCatalog(products, input.settings === undefined ? current.settings : settings(input.settings), current.version);
      addAudit('catalog_edit', { version: result.version, stockAndPrice });
      return result;
    });
  }
  function createOrder(input, idempotencyKey) {
    if (typeof idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) fail(400, 'Se requiere Idempotency-Key de 8 a 128 caracteres.');
    return transaction(() => {
      // Hash the bounded original body so a key cannot silently change its intent.
      const inputJson = json(input);
      if (!inputJson || Buffer.byteLength(inputJson) > 262144) fail(400, 'Pedido inválido.');
      const inputHash = hash(inputJson);
      const existing = get('SELECT input_hash,result FROM orders WHERE idempotency_key=?', idempotencyKey);
      if (existing) {
        if (existing.input_hash !== inputHash) fail(409, 'La clave ya corresponde a otro pedido.');
        return JSON.parse(existing.result);
      }
      const current = catalog();
      const quote = domain(() => quoteCart(input?.items, current.products));
      const comments = domain(() => text(input.comments ?? '', 500));
      const delivery = domain(() => text(input.delivery ?? '', 120));
      if (delivery && !current.settings.deliveryMethods.includes(delivery)) fail(400, 'Entrega no configurada; consultá con EcoClean.');
      const message = domain(() => whatsappMessage(quote, { comments, delivery }));
      const requestId = randomUUID();
      const result = { requestId, quote, message,
        whatsappUrl: `https://wa.me/${current.settings.whatsappNumber}?text=${encodeURIComponent(message)}` };
      const stamp = now();
      // Persist normalized domain lines, never client price or stock assertions.
      const normalized = { items: quote.lines.map(({ productId, presentationId, quantity }) => ({ productId, presentationId, quantity })) };
      run('INSERT INTO orders(request_id,idempotency_key,input_hash,input,result,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
        requestId, idempotencyKey, inputHash, json(normalized), json(result), 'requested', stamp, stamp);
      return result;
    });
  }
  function orders(options) {
    const { limit, before } = page(options);
    const rows = all('SELECT id,request_id,result,status,created_at,updated_at FROM orders WHERE id < ? ORDER BY id DESC LIMIT ?', before, limit + 1);
    return { items: rows.slice(0, limit).map(orderRow), nextBefore: rows.length > limit ? rows[limit - 1].id : null };
  }
  function updateOrder(id, status) {
    numericId(id);
    return transaction(() => {
      const row = get('SELECT * FROM orders WHERE id=?', id);
      if (!row) fail(404, 'Pedido no encontrado.');
      const next = { requested: ['owner_confirmed', 'cancelled'], owner_confirmed: ['delivered', 'cancelled'], delivered: [], cancelled: [] };
      if (row.status !== status && !next[row.status].includes(status)) fail(409, 'Transición de pedido no permitida.');
      if (row.status !== status) {
        run('UPDATE orders SET status=?,updated_at=? WHERE id=?', status, now(), id);
        addAudit('order_status', { orderId: id, before: row.status, after: status });
      }
      return orderRow(get('SELECT * FROM orders WHERE id=?', id));
    });
  }
  function recordSale(input) {
    const orderId = numericId(input?.orderId);
    return transaction(() => {
      const existing = get('SELECT * FROM sales WHERE order_id=?', orderId);
      if (existing) return saleRow(existing);
      const order = get('SELECT * FROM orders WHERE id=?', orderId);
      if (!order) fail(404, 'Pedido no encontrado.');
      if (order.status !== 'delivered') fail(409, 'Registrá la confirmación y entrega antes de la venta.');
      const current = catalog();
      if (input.version !== current.version) fail(409, 'El catálogo cambió. Revisá el importe y el stock antes de registrar la venta.');
      const quote = domain(() => quoteCart(JSON.parse(order.input).items, current.products));
      if (quote.needsConfirmation) fail(409, 'La venta necesita precio y stock actuales confirmados.');
      const stamp = now();
      const result = run('INSERT INTO sales(order_id,quote,total_minor,created_at) VALUES(?,?,?,?)', orderId, json(quote), quote.totalMinor, stamp);
      const saleId = Number(result.lastInsertRowid);
      for (const line of quote.lines) {
        const product = current.products.find(p => p.id === line.productId);
        const variant = product.presentations.find(v => v.id === line.presentationId);
        variant.stock -= line.quantity;
        run('INSERT INTO stock_movements(sale_id,product_id,presentation_id,quantity,created_at) VALUES(?,?,?,?,?)',
          saleId, product.id, variant.id, -line.quantity, stamp);
      }
      saveCatalog(current.products, current.settings, current.version);
      addAudit('sale_recorded', { orderId, saleId, totalMinor: quote.totalMinor });
      return saleRow(get('SELECT * FROM sales WHERE id=?', saleId));
    });
  }
  function createSession(tokenHash, expiresAt) {
    if (!/^[a-f0-9]{64}$/.test(tokenHash) || !Number.isSafeInteger(expiresAt)) fail(400, 'Sesión inválida.');
    transaction(() => {
      const rows = all('SELECT slot,expires_at,revoked FROM sessions ORDER BY slot');
      const reusable = rows.find(row => row.revoked || row.expires_at <= Date.now());
      const slot = reusable?.slot ?? rows.length + 1;
      if (slot > 100) fail(429, 'Demasiadas sesiones activas.');
      run('INSERT INTO sessions(slot,token_hash,expires_at,revoked) VALUES(?,?,?,0) ON CONFLICT(slot) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,revoked=0', slot, tokenHash, expiresAt);
    });
  }
  function rateLimit(bucket, limit, time = Date.now()) {
    if (!['login', 'orders', 'events'].includes(bucket)) fail(400, 'Límite desconocido.');
    return transaction(() => {
      const window = Math.floor(time / 60000);
      run('INSERT INTO rate_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET window=excluded.window,count=CASE WHEN rate_limits.window=excluded.window THEN MIN(rate_limits.count+1,1000000) ELSE 1 END', bucket, window);
      return get('SELECT count FROM rate_limits WHERE bucket=?', bucket).count <= limit;
    });
  }
  function event(name, productId) {
    if (productId !== undefined) {
      if (!['product_view', 'cart_added'].includes(name) || !catalog().products.some(p => p.id === productId && p.active)) fail(400, 'Producto o evento no permitido.');
      run('INSERT INTO product_interest VALUES(?,?,1) ON CONFLICT(product_id,name) DO UPDATE SET count=MIN(count+1,9007199254740991)', productId, name);
      return;
    }
    if (!events.has(name)) fail(400, 'Evento no permitido.');
    run('INSERT INTO events VALUES(?,1) ON CONFLICT(name) DO UPDATE SET count=MIN(count+1,9007199254740991)', name);
  }
  function audit(options) {
    const { limit, before } = page(options);
    const rows = all('SELECT * FROM audit WHERE id<? ORDER BY id DESC LIMIT ?', before, limit + 1);
    return { items: rows.slice(0, limit).map(row => ({ id: row.id, operation: row.operation, details: JSON.parse(row.details), createdAt: row.created_at })), nextBefore: rows.length > limit ? rows[limit - 1].id : null };
  }
  function content(options = {}) {
    const { limit, before } = page(options);
    const rows = all(`SELECT id,data,version FROM editorial WHERE id<? ${options.public ? "AND json_extract(data,'$.status')='published'" : ''} ORDER BY id DESC LIMIT ?`, before, limit + 1);
    const today = new Date().toISOString().slice(0, 10);
    return { items: rows.slice(0, limit).map(row => ({ ...JSON.parse(row.data), version: row.version })).filter(item => !options.public || item.kind !== 'promotion' || ((!item.startsAt || item.startsAt <= today) && (!item.endsAt || item.endsAt >= today))), nextBefore: rows.length > limit ? rows[limit - 1].id : null };
  }
  function saveContent(input) {
    return transaction(() => domain(() => {
      const item = validateEditorial(input, catalog().products);
      const old = get('SELECT version FROM editorial WHERE slug=?', input.id);
      if (input.version !== (old?.version || 0)) fail(409, 'El contenido cambió. Recargá antes de guardar.');
      run('INSERT INTO editorial(slug,version,data) VALUES(?,1,?) ON CONFLICT(slug) DO UPDATE SET version=version+1,data=excluded.data', item.id, json(item));
      addAudit('content_saved', { id: item.id, status: item.status });
      return { ...item, version: (old?.version || 0) + 1 };
    }));
  }
  function metrics() {
    return { orders: get('SELECT COUNT(*) AS n FROM orders').n,
      sales: get('SELECT COUNT(*) AS n FROM sales').n,
      revenueMinor: get('SELECT COALESCE(SUM(total_minor),0) AS n FROM sales').n,
      orderStatuses: Object.fromEntries(all('SELECT status,COUNT(*) AS n FROM orders GROUP BY status').map(r => [r.status, r.n])),
      events: Object.fromEntries(all('SELECT name,count FROM events').map(r => [r.name, r.count])),
      products: all("SELECT product_id AS productId,SUM(CASE WHEN name='product_view' THEN count ELSE 0 END) AS views,SUM(CASE WHEN name='cart_added' THEN count ELSE 0 END) AS cartAdds FROM product_interest GROUP BY product_id ORDER BY views DESC,product_id LIMIT 100").map(row => ({ ...row })) };
  }
  function backup(options) {
    const { limit, before } = page(options);
    return transaction(() => {
      const result = { format: 'ecoclean-logical-v1', catalog: catalog(),
        events: Object.fromEntries(all('SELECT name,count FROM events').map(r => [r.name, r.count])), productInterest: all('SELECT * FROM product_interest ORDER BY product_id,name'), nextBefore: {} };
      for (const table of ['orders', 'sales', 'stock_movements', 'editorial', 'audit']) {
        // Table names are a closed internal set, never request input.
        const rows = all(`SELECT * FROM ${table} WHERE id < ? ORDER BY id DESC LIMIT ?`, before, limit + 1);
        const key = table === 'stock_movements' ? 'movements' : table;
        result[key] = rows.slice(0, limit).map(row => table === 'orders'
          ? { ...orderRow(row), idempotencyKey: row.idempotency_key, inputHash: row.input_hash, input: JSON.parse(row.input) }
          : table === 'sales' ? saleRow(row) : { ...row });
        result.nextBefore[key] = rows.length > limit ? rows[limit - 1].id : null;
      }
      return result;
    });
  }
  return { catalog, updateCatalog, createOrder, orders, updateOrder, recordSale, createSession, rateLimit, event, metrics, backup, content, saveContent, audit,
    hasSession: (tokenHash, time = Date.now()) => Boolean(get('SELECT 1 FROM sessions WHERE token_hash=? AND revoked=0 AND expires_at>?', tokenHash, time)),
    revokeSession: tokenHash => run('UPDATE sessions SET revoked=1 WHERE token_hash=?', tokenHash),
    close: () => { if (db.isOpen) db.close(); } };
}
