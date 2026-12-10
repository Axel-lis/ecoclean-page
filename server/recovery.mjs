import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync, linkSync, rmSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateCatalog } from '../src/domain/commerce.mjs';
import { validateEditorial } from '../src/domain/editorial.mjs';

export async function copyDatabase(source, destination, { restore = false } = {}) {
  const directory = mkdtempSync(join(dirname(destination), '.ecoclean-recovery-'));
  let original, copied;
  try {
    original = new DatabaseSync(source, { readOnly: true });
    const temporary = join(directory, 'copy.sqlite');
    await backup(original, temporary);
    original.close(); original = null;
    copied = new DatabaseSync(temporary);
    copied.exec('PRAGMA trusted_schema=OFF');
    if (copied.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('Database integrity check failed.');
    const tables = copied.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name);
    if (!['catalog', 'orders', 'sales', 'stock_movements', 'sessions', 'events', 'rate_limits'].every(name => tables.includes(name))) throw new Error('Unsupported EcoClean backup schema.');
    const record = copied.prepare('SELECT products FROM catalog WHERE id=1').get();
    const products = validateCatalog(JSON.parse(record.products));
    if (tables.includes('editorial')) for (const row of copied.prepare('SELECT slug,version,data FROM editorial').iterate()) {
      const raw = JSON.parse(row.data);
      const item = validateEditorial(raw, products);
      if (Object.keys(raw).some(key => !Object.hasOwn(item, key))) throw new Error('Unsupported editorial fields in backup.');
      if (row.slug !== item.id || !Number.isSafeInteger(row.version) || row.version < 1) throw new Error('Invalid editorial identity or revision in backup.');
    }
    if (restore) copied.exec('DELETE FROM sessions; DELETE FROM rate_limits;');
    copied.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    copied.close(); copied = null;
    chmodSync(temporary, 0o600);
    // Hard-link publication is atomic and fails if the destination already exists.
    linkSync(temporary, destination);
  } finally {
    original?.close(); copied?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, source, destination] = process.argv.slice(2);
  if (!['backup', 'restore'].includes(mode) || !source || !destination || process.argv.length !== 5) {
    console.error('Usage: node server/recovery.mjs backup|restore SOURCE NEW_DESTINATION'); process.exitCode = 1;
  } else {
    try { await copyDatabase(source, destination, { restore: mode === 'restore' }); console.log('Verified database copy created. No existing destination was overwritten.'); }
    catch (error) { console.error(`Recovery failed: ${error.message}`); process.exitCode = 1; }
  }
}
