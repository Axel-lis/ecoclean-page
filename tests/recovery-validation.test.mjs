import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../server/store.mjs';
import { copyDatabase } from '../server/recovery.mjs';

test('restore rejects unconsented published editorial without changing source or creating destination', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ecoclean-validation-'));
  try {
    const source = join(dir, 'source.sqlite'), destination = join(dir, 'restored.sqlite');
    const store = createStore(source);
    const draft = { id: 'consent-regression', version: 0, kind: 'testimonial', title: 'Isolated test', body: 'Isolated test content', status: 'draft', source: '', reviewedAt: null, startsAt: null, endsAt: null, productIds: [], consent: false };
    store.saveContent(draft); store.close();
    const db = new DatabaseSync(source);
    db.prepare('UPDATE editorial SET data=?').run(JSON.stringify({ ...draft, status: 'published' })); db.close();
    const before = readFileSync(source);
    await assert.rejects(copyDatabase(source, destination, { restore: true }));
    assert.equal(existsSync(destination), false);
    assert.deepEqual(readFileSync(source), before);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
