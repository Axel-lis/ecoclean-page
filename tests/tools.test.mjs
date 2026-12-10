import test from 'node:test';
import assert from 'node:assert/strict';
import { seedCatalog, quoteCart } from '../src/domain/commerce.mjs';
import { buildKit, quoteKit, calculateCosts, createPlan, exportPlan, createOwnerDraft } from '../src/domain/tools.mjs';

// Fictional facts isolated to this suite; not chemical guidance.
const fixture = () => [10000, null, 25000].map((priceMinor, i) => ({ ...structuredClone(seedCatalog[i]),
  id: `test-${i}`, slug: `test-${i}`, name: `Test ${i}`,
  presentations: [{ id: 'size', label: 'Test size', priceMinor, stock: null }],
  knowledge: { approved: true, source: 'Test fixture only', reviewedAt: '2026-12-10',
    applications: ['grasa'], compatible: ['cerámica'], incompatible: ['mármol'],
    instructions: ['Fictional test instruction.'], precautions: ['Fictional test precaution.'], faq: [] } }));

test('kits require approved matching records; missing total is not zero', () => {
  const input = { goals: ['grasa'], surfaces: ['cerámica'] };
  assert.deepEqual(buildKit(input, seedCatalog).selection, []);
  const catalog = fixture(), before = structuredClone(catalog);
  const kit = buildKit(input, catalog);
  assert.equal(kit.selection.length, 3);
  assert.equal(kit.quote.totalMinor, null);
  assert.equal(kit.quote.needsConfirmation, true);
  assert.equal(kit.budgetStatus, 'unknown');
  const edited = quoteKit([kit.selection[0]], catalog);
  assert.equal(edited.totalMinor, 10000);
  assert.deepEqual(edited, quoteCart([kit.selection[0]], catalog));
  assert.deepEqual(catalog, before);
  assert.throws(() => quoteKit([{ productId: 'test-0', presentationId: 'size', quantity: 1 }], seedCatalog));
  const unapproved = fixture(); unapproved[0].knowledge.approved = false;
  assert.throws(() => quoteKit([kit.selection[0]], unapproved), /aprobada/);
});

test('kit ownership, budget and authoritative editable prices', () => {
  const catalog = fixture();
  const kit = buildKit({ goals: ['grasa'], surfaces: ['cerámica'], alreadyOwned: ['test-0'], budgetMinor: 25000 }, catalog);
  assert.deepEqual(kit.selection.map(row => row.productId), ['test-2']);
  assert.equal(kit.quote.totalMinor, 25000);
  assert.equal(kit.budgetStatus, 'within');
  const empty = buildKit({ goals: ['grasa'], surfaces: ['cerámica'], budgetMinor: 1 }, catalog);
  assert.deepEqual(empty.selection, []);
  assert.equal(empty.quote, null);
  assert.equal(empty.budgetStatus, 'no-match');
  assert.equal(quoteKit([{ productId: 'test-0', presentationId: 'size', quantity: 2, priceMinor: 0 }], catalog).totalMinor, 20000);
  for (const input of [{ goals: ['mezclar'], surfaces: ['cerámica'] }, { goals: ['grasa'], surfaces: ['unobtanio'] },
    { goals: ['grasa'], surfaces: ['mármol'] }]) assert.deepEqual(buildKit(input, catalog).selection, []);
  assert.throws(() => buildKit({ goals: Array(21).fill('grasa'), surfaces: [] }, catalog));
  assert.throws(() => buildKit({ budgetMinor: -1 }, catalog));
});

test('calculator shows exact rational costs, formulas and user assumptions, not dilutions', () => {
  const result = calculateCosts({ priceMinor: 10001, units: 2, preparedLiters: 3, applications: 6 });
  assert.equal(result.totalMinor, 20002);
  assert.deepEqual(result.perLiter, { numeratorMinor: 20002000, denominator: 3000 });
  assert.deepEqual(result.perApplication, { numeratorMinor: 20002, denominator: 6 });
  assert.match(result.formulas.total, /priceMinor \* units/);
  assert.match(result.assumptionsLabel, /usuario/);
  assert.equal(calculateCosts({ priceMinor: 1, units: 1 }).perLiter, null);
  assert.deepEqual(calculateCosts({ priceMinor: 100, units: 1, preparedLiters: 1.001 }).perLiter, { numeratorMinor: 100000, denominator: 1001 });
  assert.equal(calculateCosts({ priceMinor: null, units: 1 }).totalMinor, null);
  for (const value of [-1, 0, Infinity, NaN, '10', 0.001, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => calculateCosts({ priceMinor: 100, units: value }));
    assert.throws(() => calculateCosts({ priceMinor: 100, units: 1, preparedLiters: value }));
  }
  for (const priceMinor of [-1, 0, 1.1, Infinity, NaN, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => calculateCosts({ priceMinor, units: 1 }));
  }
  assert.throws(() => calculateCosts({ priceMinor: 1, units: 1, preparedLiters: 0.0000001 }));
  assert.throws(() => calculateCosts({ priceMinor: 1, units: 1, applications: 1.5 }));
});

test('planner schedules only chosen tasks with bounded time and exports every frequency', () => {
  const tasks = [{ room: 'Cocina', task: 'Ordenar', frequency: 'daily', minutes: 10 },
    { room: 'Dormitorio', task: 'Ordenar', frequency: 'weekly', minutes: 15 },
    { room: 'Cocina', task: 'Ordenar', frequency: 'monthly', minutes: 20 }];
  const before = structuredClone(tasks);
  const plan = createPlan({ tasks, dailyMinutes: 15 });
  assert.equal(plan.tasks.length, 3);
  assert.equal(plan.tasks[0].scheduledDay, 1);
  assert.equal(plan.tasks[1].scheduledDay, null);
  assert.equal(plan.tasks[2].scheduledDay, null);
  assert.match(plan.warning, /tiempo/);
  const output = exportPlan(plan);
  for (const label of ['Diario', 'Semanal', 'Mensual', 'Cocina', 'Dormitorio', 'pendiente']) assert.ok(output.includes(label));
  assert.deepEqual(tasks, before);
  assert.equal(createPlan({ tasks: [], dailyMinutes: 20 }).tasks.length, 0);
  const reordered = createPlan({ tasks: [tasks[1], tasks[0]], dailyMinutes: 15 });
  assert.equal(reordered.tasks[0].scheduledDay, 1);
  assert.equal(reordered.tasks[1].scheduledDay, null, 'a daily recurrence cannot overbook an earlier weekly reservation');
  for (const invalid of [{ tasks: Array(51).fill(tasks[0]), dailyMinutes: 20 }, { tasks, dailyMinutes: 0 },
    { tasks: [{ ...tasks[0], frequency: 'hourly' }], dailyMinutes: 20 },
    { tasks: [{ ...tasks[0], task: 'Mezclar productos' }], dailyMinutes: 20 }]) assert.throws(() => createPlan(invalid));
});

test('planner includes verified instructions only; owner templates remain drafts with missing fields', () => {
  const catalog = fixture();
  const task = { room: 'Cocina', task: 'Limpiar', surface: 'cerámica', goal: 'grasa', productId: 'test-0', frequency: 'weekly', minutes: 10 };
  const plan = createPlan({ tasks: [task], dailyMinutes: 20 }, catalog);
  assert.deepEqual(plan.tasks[0].instructions, catalog[0].knowledge.instructions);
  assert.equal(plan.tasks[0].source, 'Test fixture only');
  const unapproved = fixture(); unapproved[0].knowledge.approved = false;
  assert.throws(() => createPlan({ tasks: [task], dailyMinutes: 20 }, unapproved));
  assert.throws(() => createPlan({ tasks: [{ ...task, surface: 'mármol' }], dailyMinutes: 20 }, catalog));
  for (const kind of ['product', 'social', 'education']) {
    const draft = createOwnerDraft({ productId: seedCatalog[0].id, kind }, seedCatalog);
    assert.equal(draft.status, 'draft');
    assert.equal(draft.requiresOwnerReview, true);
    assert.ok(draft.missingFields.includes('knowledge'));
    assert.ok(draft.missingFields.includes('presentations'));
    assert.match(draft.text, /Magic Powder/);
    assert.match(draft.text, /confirmar/);
    assert.equal(draft.text.includes('Fictional'), false);
  }
  const approved = createOwnerDraft({ productId: 'test-0', kind: 'education' }, catalog);
  assert.match(approved.text, /Fictional test instruction/);
  assert.match(approved.text, /Fictional test precaution/);
  assert.ok(approved.missingFields.includes('stock'));
  assert.throws(() => createOwnerDraft({ productId: 'invented', kind: 'social' }, catalog));
  assert.throws(() => createOwnerDraft({ productId: 'test-0', kind: 'publish' }, catalog));
});
