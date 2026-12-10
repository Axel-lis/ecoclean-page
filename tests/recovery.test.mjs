import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../server/store.mjs';
import { copyDatabase } from '../server/recovery.mjs';

test('consistent native backup restores to a new database, invalidates sessions and never overwrites', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ecoclean-recovery-'));
  let store, restored;
  try {
    const source = join(dir, 'source.sqlite'), backup = join(dir, 'backup.sqlite'), target = join(dir, 'restored.sqlite');
    store = createStore(source);
    store.createOrder({ items: [{ productId: 'magic-powder', quantity: 1 }] }, 'recovery-order');
    store.createSession('a'.repeat(64), Date.now() + 100000);
    await copyDatabase(source, backup);
    const original = readFileSync(backup);
    await assert.rejects(copyDatabase(source, backup));
    assert.deepEqual(readFileSync(backup), original);
    await copyDatabase(backup, target, { restore: true });
    restored = createStore(target);
    assert.deepEqual(restored.backup(), store.backup());
    assert.equal(restored.hasSession('a'.repeat(64)), false);
    assert.equal(store.hasSession('a'.repeat(64)), true);
  } finally { store?.close(); restored?.close(); rmSync(dir, { recursive: true, force: true }); }
});
