import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../server/store.mjs';

function commercial(store, stock = 5) {
  const catalog = store.catalog();
  catalog.products[0].presentations = [{ id: 'bag', label: 'Bag', priceMinor: 12345, stock }];
  return store.updateCatalog(catalog);
}
const cart = [{ productId: 'magic-powder', presentationId: 'bag', quantity: 2, priceMinor: 1 }];
const code = status => error => error.status === status;

test('durable seed, optimistic revision, no deletion and public knowledge projection', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ecoclean-store-'));
  let store;
  try {
    const path = join(dir, 'store.sqlite');
    store = createStore(path);
    assert.equal(store.catalog().version, 1);
    assert.equal(store.catalog().products.length, 7);
    const initial = store.catalog();
    initial.products[0].knowledge.instructions = ['Unapproved'];
    initial.products[0].knowledge.source = 'Private draft';
    store.updateCatalog(initial);
    assert.deepEqual(store.catalog({ public: true }).products[0].knowledge, { approved: false });
    assert.throws(() => store.updateCatalog(initial), code(409));
    const shortened = store.catalog();
    shortened.products.pop();
    assert.throws(() => store.updateCatalog(shortened), code(400));
    store.close();
    store = createStore(path);
    assert.equal(store.catalog().version, 2);
    assert.equal(store.catalog().settings.whatsappNumber, '5492954474697');
    assert.deepEqual(store.catalog().settings.deliveryMethods, []);
  } finally {
    store?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('inquiries preserve unknown values, reprice, require idempotency and do not move stock', () => {
  const store = createStore();
  try {
    const unknown = store.createOrder({ items: [{ productId: 'magic-powder', quantity: 1 }] }, 'unknown-order');
    assert.equal(unknown.quote.totalMinor, null);
    assert.equal(unknown.quote.needsConfirmation, true);
    assert.throws(() => store.createOrder({ items: cart }), code(400));
    commercial(store);
    const result = store.createOrder({ items: cart }, 'priced-order');
    assert.equal(result.quote.totalMinor, 24690);
    assert.equal(store.catalog().products[0].presentations[0].stock, 5);
    assert.deepEqual(store.createOrder({ items: cart }, 'priced-order'), result);
    assert.throws(() => store.createOrder({ items: [] }, 'priced-order'), code(409));
    assert.equal(store.orders().items.length, 2);
    const firstPage = store.orders({ limit: 1 });
    assert.equal(firstPage.items.length, 1);
    assert.equal(firstPage.nextBefore, firstPage.items[0].id);
    const secondPage = store.orders({ limit: 1, before: firstPage.nextBefore });
    assert.equal(secondPage.items[0].requestId, unknown.requestId);
    assert.equal(secondPage.nextBefore, null);
    assert.equal(store.metrics().sales, 0);
  } finally { store.close(); }
});

test('manual lifecycle, atomic inventory checks, sale uniqueness and optimistic stock revision', () => {
  const store = createStore();
  try {
    commercial(store, 3);
    store.createOrder({ items: cart }, 'first-order');
    store.createOrder({ items: cart }, 'second-order');
    const [second, first] = store.orders().items;
    assert.throws(() => store.recordSale({ orderId: first.id }), code(409));
    assert.throws(() => store.updateOrder(first.id, 'delivered'), code(409));
    for (const order of [first, second]) {
      store.updateOrder(order.id, 'owner_confirmed');
      store.updateOrder(order.id, 'delivered');
    }
    const before = store.catalog();
    const sale = store.recordSale({ orderId: first.id, version: before.version });
    assert.equal(sale.quote.totalMinor, 24690);
    assert.deepEqual(store.recordSale({ orderId: first.id }), sale);
    assert.equal(store.catalog().version, before.version + 1);
    const snapshot = store.backup();
    assert.throws(() => store.recordSale({ orderId: second.id, version: store.catalog().version }), code(400));
    assert.deepEqual(store.backup(), snapshot);
    assert.equal(store.catalog().products[0].presentations[0].stock, 1);
    assert.equal(store.metrics().sales, 1);
    assert.equal(store.metrics().revenueMinor, 24690);
    assert.equal(store.backup().movements.length, 1);
    assert.throws(() => store.updateCatalog(before), code(409));
  } finally { store.close(); }
});

test('sale rejects unknown price or stock without changing data; histories are bounded', () => {
  const store = createStore();
  try {
    store.createOrder({ items: [{ productId: 'magic-powder', quantity: 1 }] }, 'unknown-sale');
    const order = store.orders().items[0];
    store.updateOrder(order.id, 'owner_confirmed');
    store.updateOrder(order.id, 'delivered');
    const before = store.backup();
    assert.throws(() => store.recordSale({ orderId: order.id, version: store.catalog().version }), code(409));
    assert.deepEqual(store.backup(), before);
    assert.throws(() => store.orders({ limit: 101 }), code(400));
    assert.throws(() => store.orders({ before: -1 }), code(400));
    assert.equal(store.orders({ limit: 1 }).items.length, 1);
  } finally { store.close(); }
});

test('sale requires both known price and known stock, independently', () => {
  for (const missing of ['priceMinor', 'stock']) {
    const store = createStore();
    try {
      const catalog = commercial(store);
      catalog.products[0].presentations[0][missing] = null;
      store.updateCatalog(catalog);
      const inquiry = store.createOrder({ items: cart }, `unknown-${missing}`);
      assert.equal(inquiry.quote.needsConfirmation, true);
      const order = store.orders().items[0];
      store.updateOrder(order.id, 'owner_confirmed');
      store.updateOrder(order.id, 'delivered');
      const before = store.backup();
      assert.throws(() => store.recordSale({ orderId: order.id, version: store.catalog().version }), code(409));
      assert.deepEqual(store.backup(), before);
      assert.equal(store.metrics().sales, 0);
    } finally { store.close(); }
  }
});

test('sessions expire, logout revokes and persistent rate windows stay bounded', () => {
  const store = createStore();
  try {
    store.createSession('a'.repeat(64), 1000);
    assert.equal(store.hasSession('a'.repeat(64), 999), true);
    assert.equal(store.hasSession('a'.repeat(64), 1000), false);
    store.revokeSession('a'.repeat(64));
    assert.equal(store.hasSession('a'.repeat(64), 999), false);
    assert.equal(store.rateLimit('login', 2, 0), true);
    assert.equal(store.rateLimit('login', 2, 1), true);
    assert.equal(store.rateLimit('login', 2, 2), false);
    assert.equal(store.rateLimit('login', 2, 60000), true);
    store.event('whatsapp_opened');
    assert.equal(store.metrics().events.whatsapp_opened, 1);
    assert.throws(() => store.event('message body'), code(400));
    assert.equal(JSON.stringify(store.backup()).includes('aaaaaaaa'), false);
  } finally { store.close(); }
});

test('independent connections preserve revisions, rate counters and sale inventory checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ecoclean-connections-'));
  let first, second;
  try {
    const path = join(dir, 'store.sqlite');
    first = createStore(path);
    second = createStore(path);
    const old = second.catalog();
    commercial(first, 3);
    assert.throws(() => second.updateCatalog(old), code(409));
    first.createOrder({ items: cart }, 'connection-first');
    second.createOrder({ items: cart }, 'connection-second');
    for (const order of first.orders().items) {
      second.updateOrder(order.id, 'owner_confirmed');
      first.updateOrder(order.id, 'delivered');
    }
    const [a, b] = first.orders().items;
    first.recordSale({ orderId: a.id, version: first.catalog().version });
    const before = first.backup();
    assert.throws(() => second.recordSale({ orderId: b.id, version: second.catalog().version }), code(400));
    assert.deepEqual(second.backup(), before);
    assert.equal(first.rateLimit('orders', 1), true);
    assert.equal(second.rateLimit('orders', 1), false);
  } finally {
    first?.close();
    second?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
