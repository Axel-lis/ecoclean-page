import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { createStore } from '../server/store.mjs';

async function race(path, operation, inputs) {
  const source = `
    const { parentPort, workerData } = require('node:worker_threads');
    (async () => {
      const { createStore } = await import(workerData.module);
      const store = createStore(workerData.path);
      parentPort.postMessage('ready');
      parentPort.once('message', () => {
        try { parentPort.postMessage({ ok: true, value: store[workerData.operation](workerData.input) }); }
        catch (error) { parentPort.postMessage({ ok: false, status: error.status }); }
        finally { store.close(); }
      });
    })();`;
  const workers = inputs.map(input => new Worker(source, { eval: true, workerData: { module: new URL('../server/store.mjs', import.meta.url).href, path, operation, input } }));
  try {
    await Promise.all(workers.map(worker => new Promise((resolve, reject) => { worker.once('message', resolve); worker.once('error', reject); })));
    const results = workers.map(worker => new Promise((resolve, reject) => { worker.once('message', resolve); worker.once('error', reject); }));
    workers.forEach(worker => worker.postMessage('go'));
    return await Promise.all(results);
  } finally { await Promise.all(workers.map(worker => worker.terminate())); }
}

test('simultaneous writers cannot oversell or overwrite the same catalog revision', { timeout: 10000 }, async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ecoclean-race-'));
  let store;
  try {
    const path = join(directory, 'store.sqlite'); store = createStore(path);
    const catalog = store.catalog();
    catalog.products[0].presentations = [{ id: 'test-unit', label: 'Isolated fixture', priceMinor: 10000, stock: 1 }];
    store.updateCatalog(catalog);
    for (const key of ['concurrent-first', 'concurrent-second']) store.createOrder({ items: [{ productId: 'magic-powder', presentationId: 'test-unit', quantity: 1 }] }, key);
    for (const order of store.orders().items) { store.updateOrder(order.id, 'owner_confirmed'); store.updateOrder(order.id, 'delivered'); }
    const version = store.catalog().version;
    const sales = await race(path, 'recordSale', store.orders().items.map(order => ({ orderId: order.id, version })));
    assert.equal(sales.filter(result => result.ok).length, 1);
    assert.equal(sales.find(result => !result.ok).status, 409);
    assert.equal(store.metrics().sales, 1);
    assert.equal(store.catalog().products[0].presentations[0].stock, 0);
    const current = store.catalog();
    const updates = await race(path, 'updateCatalog', [current, current]);
    assert.equal(updates.filter(result => result.ok).length, 1);
    assert.equal(updates.find(result => !result.ok).status, 409);
  } finally { store?.close(); rmSync(directory, { recursive: true, force: true }); }
});
