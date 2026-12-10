import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.mjs';
import { createApplication } from '../server/application.mjs';

test('editorial drafts stay private, publication needs provenance, stale edits rejected', async () => {
  const store = createStore();
  try {
    const draft = { id: 'guia-de-prueba', kind: 'article', title: 'Guía de prueba', body: 'Contenido editorial aislado.', status: 'draft', source: '', reviewedAt: null, productIds: ['magic-powder'], consent: false, startsAt: null, endsAt: null, version: 0 };
    const saved = store.saveContent(draft);
    assert.equal(store.content({ public: true }).items.length, 0);
    assert.throws(() => store.saveContent({ ...saved, status: 'published' }));
    assert.throws(() => store.saveContent(draft), error => error.status === 409);
    const published = store.saveContent({ ...saved, status: 'published', source: 'Revisión de prueba', reviewedAt: '2026-12-10' });
    assert.equal(store.content({ public: true }).items.length, 1);
    const app = createApplication({ store, adminKey: 'a'.repeat(64), origin: 'http://localhost:3000' });
    const html = await (await app(new Request('http://localhost:3000/guias/guia-de-prueba'))).text();
    assert.match(html, /Contenido editorial aislado/);
    assert.match(html, /Magic Powder/);
    assert.throws(() => store.saveContent({ ...published, kind: 'testimonial' }));
    assert.throws(() => store.saveContent({ ...published, productIds: ['inventado'] }));
    assert.ok(store.audit().items.length >= 2);
  } finally { store.close(); }
});
