# Consistent backups and safe restore

Use the native SQLite backup API for a complete consistent copy, including WAL-visible data. Do not copy only a live `.sqlite` file and assume it contains every committed change. Administrative JSON/CSV downloads are bounded pages, not an automatically complete snapshot.

```sh
node server/recovery.mjs backup PRIVATE_DATABASE NEW_BACKUP_PATH
node server/recovery.mjs restore BACKUP_PATH NEW_RESTORED_DATABASE
```

The destination parent must exist and be private. Destinations must **not exist**: atomic hard-link publication refuses overwrite. On filesystems without hard-link support, the operation fails rather than falling back to a destructive copy. No command replaces a running database. Restore creates a new file, checks integrity and expected catalog/schema, revalidates editorial identity/revision/provenance/consent using the same rules as owner writes, then removes sessions/rate counters from that new file. It does not change the backup or source database. Invalid publication data is rejected before the destination is created; failed temporary copies are removed.

## Owner/operator procedure

1. Choose an approved private backup location and protect its access; it contains request comments and business data. POSIX mode0600 is applied where supported; Windows ACLs and encryption remain an operator responsibility.
2. Create a timestamped backup with the command above. Keep a separate protected copy; no cloud upload is performed automatically.
3. Restore periodically to a **new path**, inspect catalog/orders/metrics using an isolated local instance and run the native recovery test.
4. Only after explicit operational approval, stop writes, preserve the old file, change the server's database configuration to the verified restored path and restart. Do not delete the original as part of validation.
5. Sign in again with your separately held server key. Sessions from the backup are invalidated in the restored copy.

`tests/recovery.test.mjs` exercised a real file-backed SQLite backup/restore, identical business records, revoked restored sessions, unchanged source sessions, and an existing destination refusing overwrite. This is local recovery evidence, not proof of a deployed provider's recovery/SLA or a general importer for arbitrary databases. JSON-page restoration, destructive in-place restore and automated offsite rotation are not implemented.
