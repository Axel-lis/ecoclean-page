import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.mjs';

test('stale sale review cannot record a changed price or change business data', () => {
  const store = createStore();
  try {
    const initial = store.catalog();
    initial.products[0].presentations = [{ id: 'unit', label: 'Unit', priceMinor: 10000, stock: 2 }];
    store.updateCatalog(initial);
    store.createOrder({ items: [{ productId: 'magic-powder', presentationId: 'unit', quantity: 1 }] }, 'review_regression');
    const id = store.orders().items[0].id;
    store.updateOrder(id, 'owner_confirmed'); store.updateOrder(id, 'delivered');
    const reviewed = store.catalog();
    const changed = structuredClone(reviewed);
    changed.products[0].presentations[0].priceMinor = 20000;
    store.updateCatalog(changed);
    const before = JSON.stringify(store.backup());
    assert.throws(() => store.recordSale({ orderId: id, version: reviewed.version }), error => error.status === 409);
    assert.throws(() => store.recordSale({ orderId: id }), error => error.status === 409);
    assert.equal(JSON.stringify(store.backup()), before);
    const sale = store.recordSale({ orderId: id, version: store.catalog().version });
    assert.equal(sale.quote.totalMinor, 20000);
    assert.deepEqual(store.recordSale({ orderId: id, version: reviewed.version }), sale);
  } finally { store.close(); }
});
