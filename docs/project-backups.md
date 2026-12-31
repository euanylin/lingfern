# Source recovery

`npm run backup` saves the local project. Check available slots with `npm run backup -- --status` and keep the full parent chain. [Browser profiles](../README.md#readme-backup), secrets, private evidence and production data need separate backups.

Run the backup before editing and again before delivery. Record the snapshot name each time. To move learning data, use the [profile ZIP](../README.md#readme-backup), [Writing exports](writing.md#storage-and-exchange) and any separately saved resources or encrypted key file.

## Restore

Set `SNAPSHOT` to the UTC directory name at the end of the printed backup path. Set `DESTINATION` to the path of a new directory under an existing parent.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Use a new destination. Restore checks the source files against their manifest hashes before creating the directory and verifies the copies. Compare the restored files with independent hashes before retiring any source. Reinstall dependencies, configure credentials separately and rebuild.

## Retention

`npm run backup` keeps up to 30 complete snapshots. Unchanged files are reused only after verification. If an inherited copy is missing or damaged, the next snapshot takes that file from the working tree and leaves the old copy alone. At capacity, rotation must first verify the files for the second snapshot. Once the new snapshot is saved, the second becomes a full baseline under its existing name and only the oldest is retired. Leave room for a full copy. Never delete a parent directory by hand.

Backup, restore and consolidation share a lock. Check who owns a stale lock before removing it. Retry the backup after an interrupted rotation. Inspect disconnected histories separately. Automatic rotation skips incomplete snapshots and folders with other names.

## Consolidation

Get explicit approval before running `node scripts/backup.mjs --compact`. If another chain depends on any of these snapshots, consolidation stops before making changes. It verifies the latest complete snapshot, saves a standalone copy and permanently removes the snapshots in that chain. It leaves independent chains and incomplete directories intact. Any separate purge needs its own approval. Run `npm run backup` afterwards to capture pending edits.

[Recovery tests](../tests/backup.test.mjs)
