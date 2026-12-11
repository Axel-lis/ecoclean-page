import test from 'node:test';
import assert from 'node:assert/strict';
import { seedCatalog, validateCatalog, quoteCart, whatsappMessage, text as validateText } from '../src/domain/commerce.mjs';

test('text validation preserves control-character, whitespace, Unicode and length rules', () => {
  for (let code = 0; code < 32; code++) {
    const value = `before${String.fromCharCode(code)}after`;
    if ([9, 10, 13].includes(code)) assert.equal(validateText(value), value);
    else assert.throws(() => validateText(value), { message: 'Texto inválido.' });
  }
  assert.equal(validateText(' \tEcoClean · limpieza 🌿\r\n '), 'EcoClean · limpieza 🌿');
  assert.equal(validateText('before\u007fafter'), 'before\u007fafter');
  assert.equal(validateText('abc', 3), 'abc');
  assert.throws(() => validateText(' abc ', 3), { message: 'Texto inválido.' });
  for (const value of [null, undefined, 42, {}, ['text']]) assert.throws(() => validateText(value), { message: 'Texto inválido.' });
});

test('seven real products retain unknown prices and no false citric acid photo', () => {
  assert.equal(seedCatalog.length, 7);
  assert.equal(seedCatalog.find(p => p.id === 'acido-citrico').image, null);
  assert.ok(seedCatalog.every(p => p.presentations.length === 0 && !p.knowledge.approved));
  assert.deepEqual(validateCatalog(seedCatalog), seedCatalog);
});

test('catalog rejects invalid money, stock and approval without provenance', () => {
  for (const patch of [
    { presentations: [{ id: 'uno', label: '1 kg', priceMinor: 1.5, stock: null }] },
    { presentations: [{ id: 'uno', label: '1 kg', priceMinor: 100, stock: -1 }] },
    { knowledge: { ...seedCatalog[0].knowledge, approved: true } },
  ]) assert.throws(() => validateCatalog([{ ...seedCatalog[0], ...patch }]));
  assert.throws(() => validateCatalog([seedCatalog[0], seedCatalog[0]]));
});

test('cart calculates integer minor units from catalog, ignoring client prices', () => {
  const catalog = [{ ...seedCatalog[0], presentations: [{ id: 'bolsa', label: 'Bolsa', priceMinor: 125050, stock: 3 }] }];
  const quote = quoteCart([{ productId: catalog[0].id, presentationId: 'bolsa', quantity: 2, priceMinor: 1 }], catalog);
  assert.equal(quote.totalMinor, 250100);
  assert.equal(quote.lines[0].subtotalMinor, 250100);
  assert.throws(() => quoteCart([{ productId: catalog[0].id, presentationId: 'bolsa', quantity: 4 }], catalog));
  for (const quantity of [0, -1, 1.5, '2', 1000]) assert.throws(() => quoteCart([{ productId: catalog[0].id, quantity }], catalog));
});

test('unknown facts produce an inquiry, never zero total, stock assertion or sale', () => {
  const quote = quoteCart([{ productId: seedCatalog[0].id, quantity: 1 }], seedCatalog);
  assert.equal(quote.totalMinor, null);
  assert.equal(quote.needsConfirmation, true);
  const text = whatsappMessage(quote, { comments: 'Retiro a consultar' });
  assert.match(text, /precio y disponibilidad a confirmar/i);
  assert.match(text, /solicitud.*no confirma/i);
  assert.doesNotMatch(text, /Total:.*0,00/);
  assert.throws(() => quoteCart([{ productId: 'inventado', quantity: 1 }], seedCatalog));
  assert.throws(() => quoteCart([{ productId: seedCatalog[0].id, presentationId: 'inventada', quantity: 1 }], seedCatalog));
});

test('duplicate cart rows merge before checking stock', () => {
  const catalog = [{ ...seedCatalog[0], presentations: [{ id: 'bolsa', label: 'Bolsa', priceMinor: 100, stock: 2 }] }];
  assert.throws(() => quoteCart(Array(3).fill({ productId: catalog[0].id, presentationId: 'bolsa', quantity: 1 }), catalog));
  assert.equal(quoteCart(Array(2).fill({ productId: catalog[0].id, presentationId: 'bolsa', quantity: 1 }), catalog).lines.length, 1);
});
