# Source recovery

`npm run backup` reports a recovery point. An unchanged tree reuses the previous one. These snapshots exclude credentials, private evidence, generated caches and staging files, [browser records](../README.md#readme-backup) and production state. Recovery depends on every parent manifest and its files.

## Restore

Run `node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>`. After a change to backup, exclusions or retention, independently restore and compare hashes before retiring any source. Reinstall dependencies and configure credentials separately.

## Consolidation

At 30 completed snapshots, an unchanged tree can still reuse the latest snapshot. Creating another one requires consolidation. Obtain explicit approval before running `node scripts/backup.mjs --compact`. It copies and verifies the latest saved state as a full baseline, then removes earlier snapshot directories. Older recovery points are lost. A separate purge needs its own approval.

Finish restores first because they do not hold the writer lock. Allow space for a full baseline, preserve the chain on failure and verify ownership before removing a stale lock. After consolidation, run `npm run backup` to capture any unsaved source changes.

[Implementation](../scripts/backup.mjs) · [Recovery and retention tests](../tests/backup.test.mjs)
