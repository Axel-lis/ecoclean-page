import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.mjs';
import { createApplication } from '../server/application.mjs';

test('indexable catalog and product HTML preserve unknown facts and correct photographs', async () => {
  const store = createStore();
  try {
    const app = createApplication({ store, adminKey: 'a'.repeat(64), origin: 'http://localhost:3000' });
    const response = await app(new Request('http://localhost:3000/tienda'));
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Percarbonato de Sodio/);
    assert.match(html, /Precio a consultar/);
    assert.match(html, /lang="es"/);
    assert.match(html, /Decinos qué querés limpiar/);
    const product = await (await app(new Request('http://localhost:3000/productos/acido-citrico'))).text();
    assert.match(product, /Ficha técnica pendiente/);
    assert.doesNotMatch(product, /alumbre\.jpg/);
    assert.match(product, /rel="canonical" href="http:\/\/localhost:3000\/productos\/acido-citrico"/);
    assert.equal((await app(new Request('http://localhost:3000/productos/no-existe'))).status, 404);
    assert.equal((await app(new Request('http://localhost:3000/.env'))).status, 404);
    assert.equal((await app(new Request('http://localhost:3000/server/store.mjs'))).status, 404);
    const image = await app(new Request('http://localhost:3000/images/magicpowder.jpg'));
    assert.ok((await image.arrayBuffer()).byteLength < 250000, 'storefront photo must not ship the multi-megabyte original');
  } finally { store.close(); }
});

test('catalog text escaped, public scripts bounded to an allowlist, sitemap and noindex admin', async () => {
  const store = createStore();
  try {
    const c = store.catalog(); c.products[0].name = '<script>alert(1)</script>';
    store.updateCatalog(c);
    const app = createApplication({ store, adminKey: 'b'.repeat(64), origin: 'http://localhost:3000' });
    const response = await app(new Request('http://localhost:3000/productos/magic-powder'));
    const html = await response.text();
    assert.doesNotMatch(html, /<script>alert/);
    assert.match(html, /&lt;script&gt;/);
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    const sitemap = await (await app(new Request('http://localhost:3000/sitemap.xml'))).text();
    assert.match(sitemap, /productos\/magic-powder/);
    assert.match(await (await app(new Request('http://localhost:3000/admin'))).text(), /noindex/);
    assert.match((await app(new Request('http://localhost:3000/assets/store.mjs'))).headers.get('content-type'), /javascript/);
  } finally { store.close(); }
});
