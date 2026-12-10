import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.mjs';

test('product interest is aggregate, allowlisted and never creates sales or revenue', () => {
  const store = createStore();
  try {
    store.event('product_view', 'magic-powder');
    store.event('cart_added', 'magic-powder');
    store.event('cart_added', 'magic-powder');
    assert.deepEqual(store.metrics().products, [{ productId: 'magic-powder', views: 1, cartAdds: 2 }]);
    assert.equal(store.metrics().sales, 0);
    assert.equal(store.metrics().revenueMinor, 0);
    assert.throws(() => store.event('cart_added', 'inventado'));
    assert.throws(() => store.event('conversation', 'magic-powder'));
    assert.doesNotMatch(JSON.stringify(store.metrics()), /session|conversation|address|fingerprint/i);
  } finally { store.close(); }
});
