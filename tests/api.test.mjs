import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createStore } from '../server/store.mjs';
import { createApi } from '../server/api.mjs';

const origin = 'http://localhost:3000';
const adminKey = 'a1'.repeat(32);
function fixture(t, options = {}) {
  const store = createStore();
  t.after(() => store.close());
  const api = createApi({ store, adminKey, origin, ...options });
  const request = (path, method = 'GET', data, headers = {}) => api(new Request(origin + path, {
    method, headers: { ...(method === 'GET' ? {} : { Origin: origin, 'Content-Type': 'application/json' }), ...headers },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  }));
  return { store, api, request };
}
async function login(request) {
  const response = await request('/api/admin/login', 'POST', { key: adminKey });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}

test('public catalog, no unapproved guidance; authentication fails closed', async t => {
  const { request, store } = fixture(t);
  const publicResponse = await request('/api/catalog');
  assert.equal(publicResponse.status, 200);
  const publicCatalog = await publicResponse.json();
  assert.equal(publicCatalog.version, 1);
  assert.equal(publicCatalog.products.length, 7);
  assert.deepEqual(publicCatalog.products[0].knowledge, { approved: false });
  assert.equal((await request('/unknown')).status, 404);
  assert.equal((await request('/api/admin/unknown')).status, 404);
  assert.equal((await request('/api/admin/catalog')).status, 401);
  assert.equal((await request('/api/admin/login', 'POST', { key: 'wrong' })).status, 401);
  assert.throws(() => createApi({ store, origin }), /key|clave/i);
  assert.throws(() => createApi({ store, origin, adminKey: 'short' }), /key|clave/i);
});

test('exact Origin on mutations, opaque strict cookies, logout and session expiry', async t => {
  const { request, api, store } = fixture(t);
  for (const supplied of ['', 'http://evil.example', 'null']) {
    const response = await request('/api/admin/login', 'POST', { key: adminKey }, { Origin: supplied });
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: 'Origen no permitido.' });
  }
  assert.equal((await api(new Request(origin + '/api/events', { method: 'POST', body: '{}' }))).status, 403);
  const response = await request('/api/admin/login', 'POST', { key: adminKey });
  const cookieHeader = response.headers.get('set-cookie');
  assert.match(cookieHeader, /HttpOnly/);
  assert.match(cookieHeader, /SameSite=Strict/);
  assert.equal(cookieHeader.includes(adminKey), false);
  const cookie = cookieHeader.split(';')[0];
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, { Cookie: cookie })).status, 200);
  assert.equal((await request('/api/admin/logout', 'POST', {}, { Cookie: cookie })).status, 200);
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, { Cookie: cookie })).status, 401);
  const expiredToken = 'b'.repeat(64);
  store.createSession(createHash('sha256').update(expiredToken).digest('hex'), Date.now() - 1);
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, { Cookie: `ecoclean_session=${expiredToken}` })).status, 401);
  const secure = createApi({ store, adminKey, origin: 'https://shop.example' });
  const secureLogin = await secure(new Request('https://shop.example/api/admin/login', {
    method: 'POST', headers: { Origin: 'https://shop.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ key: adminKey }),
  }));
  assert.match(secureLogin.headers.get('set-cookie'), /; Secure/);
});

test('catalog revision, settings, server repricing and idempotent requests', async t => {
  const { request } = fixture(t);
  const cookie = await login(request);
  const headers = { Cookie: cookie };
  const catalog = await (await request('/api/admin/catalog', 'GET', undefined, headers)).json();
  catalog.products[0].presentations = [{ id: 'bag', label: 'Bag', priceMinor: 10000, stock: 5 }];
  catalog.settings.deliveryMethods = ['Retiro a coordinar'];
  assert.equal((await request('/api/admin/catalog', 'PUT', catalog, headers)).status, 200);
  assert.equal((await request('/api/admin/catalog', 'PUT', catalog, headers)).status, 409);
  const data = { items: [{ productId: 'magic-powder', presentationId: 'bag', quantity: 2, priceMinor: 1 }], delivery: 'Retiro a coordinar' };
  assert.equal((await request('/api/order-quotes', 'POST', data)).status, 400);
  const result = await request('/api/order-quotes', 'POST', data, { 'Idempotency-Key': 'test-inquiry' });
  assert.equal(result.status, 201);
  const body = await result.json();
  assert.equal(body.quote.totalMinor, 20000);
  assert.match(body.whatsappUrl, /^https:\/\/wa.me\/5492954474697\?text=/);
  assert.match(body.message, /no confirma una compra/);
  assert.deepEqual(await (await request('/api/order-quotes', 'POST', data, { 'Idempotency-Key': 'test-inquiry' })).json(), body);
  assert.equal((await (await request('/api/admin/orders', 'GET', undefined, headers)).json()).items.length, 1);
});

test('owner-only lifecycle, manual sale, metrics, safe CSV and session-free backup', async t => {
  const { request } = fixture(t);
  const headers = { Cookie: await login(request) };
  const catalog = await (await request('/api/admin/catalog', 'GET', undefined, headers)).json();
  catalog.products[0].name = '=SUM(1,2)';
  catalog.products[0].presentations = [{ id: 'bag', label: 'Bag', priceMinor: 10000, stock: 5 }];
  await request('/api/admin/catalog', 'PUT', catalog, headers);
  await request('/api/order-quotes', 'POST', { items: [{ productId: 'magic-powder', presentationId: 'bag', quantity: 2 }] }, { 'Idempotency-Key': 'sale-inquiry' });
  const order = (await (await request('/api/admin/orders', 'GET', undefined, headers)).json()).items[0];
  assert.equal((await request(`/api/admin/orders/${order.id}`, 'PATCH', { status: 'delivered' }, headers)).status, 409);
  assert.equal((await request(`/api/admin/orders/${order.id}`, 'PATCH', { status: 'owner_confirmed' })).status, 401);
  for (const status of ['owner_confirmed', 'delivered']) assert.equal((await request(`/api/admin/orders/${order.id}`, 'PATCH', { status }, headers)).status, 200);
  for (let n = 0; n < 2; n++) assert.equal((await request('/api/admin/sales', 'POST', { orderId: order.id, version: catalog.version + 1 }, headers)).status, 200);
  const metrics = await (await request('/api/admin/metrics', 'GET', undefined, headers)).json();
  assert.equal(metrics.sales, 1);
  assert.equal(metrics.revenueMinor, 20000);
  const csv = await request('/api/admin/export', 'GET', undefined, headers);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(await csv.text(), /'\=SUM/);
  const backup = await (await request('/api/admin/backup', 'GET', undefined, headers)).json();
  assert.equal(backup.sales.length, 1);
  assert.equal('sessions' in backup, false);
  assert.equal(JSON.stringify(backup).includes(adminKey), false);
});

test('bounded body, history and anonymous allowlisted aggregate events', async t => {
  const { request, api } = fixture(t);
  const headers = { Cookie: await login(request) };
  assert.equal((await request('/api/admin/orders?limit=101', 'GET', undefined, headers)).status, 400);
  assert.equal((await request('/api/events', 'POST', { name: 'whatsapp_opened', text: 'private' })).status, 400);
  assert.equal((await request('/api/events', 'POST', { name: 'raw conversation' })).status, 400);
  assert.equal((await request('/api/events', 'POST', { name: 'whatsapp_opened' })).status, 200);
  assert.equal((await request('/api/events', 'POST', { name: 'whatsapp_opened' }, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await api(new Request(origin + '/api/events', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: 'x'.repeat(262145) }))).status, 413);
  const invalid = await api(new Request(origin + '/api/events', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{' }));
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: 'JSON inválido.' });
});

test('public abuse limits survive a new API handler without recording identifying data', async t => {
  const { store, request } = fixture(t);
  for (let n = 0; n < 10; n++) assert.equal((await request('/api/admin/login', 'POST', { key: 'wrong' })).status, 401);
  const restarted = createApi({ store, adminKey, origin });
  const response = await restarted(new Request(origin + '/api/admin/login', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ key: adminKey }),
  }));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '60');
  assert.equal(store.metrics().sales, 0);
});
