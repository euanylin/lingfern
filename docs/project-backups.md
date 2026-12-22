# Source recovery

`npm run backup` returns a recovery point. Check capacity with `npm run backup -- --status`. Keep the parent chain intact. [Browser profiles](../README.md#readme-backup), secrets, private evidence and production data need separate recovery plans.

Run the command before editing and again before delivery. Record the snapshot name it returns. An unchanged working tree can return the same name twice. Rebuild the site from the restored source after reinstalling dependencies. To move a learner’s data, use [the profile ZIP](../README.md#readme-backup), [Writing exports](writing.md#storage-and-exchange) and any separately saved resources or encrypted key file.

## Restore

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Verify the restored files against independent hashes before retiring any source. Reinstall dependencies and configure credentials separately.

## Retention

`npm run backup` keeps the newest 30 complete snapshots. An unchanged project reuses the latest snapshot. At capacity, a changed backup verifies the files needed to turn the second snapshot into a full baseline. After the new snapshot is saved, it publishes that baseline under its original name and retires only the oldest snapshot. Leave room for a full baseline. Never delete a parent directory by hand.

Backup, restore and consolidation share one lock. Verify ownership before removing a stale lock. Rerun the backup after an interrupted rotation. Disconnected histories require inspection. Incomplete snapshots and separately named backup folders are outside automatic rotation.

## Consolidation

Obtain explicit approval before `node scripts/backup.mjs --compact`. This permanently retires all older recovery points. A separate purge needs separate approval. Capture pending changes with `npm run backup` afterwards.

[Recovery tests](../tests/backup.test.mjs)
