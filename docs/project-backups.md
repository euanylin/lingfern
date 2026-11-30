# Project backups

[Lingfern](https://lingfern.com)

Run `npm run backup` before changes and before delivery unless the maintainer explicitly excludes backups for the task. Use `node scripts/backup.mjs` when dependencies are unavailable. A verified full baseline starts the chain. Incremental snapshots contain changed and new files plus deletion records. With unchanged input, the command returns the existing point. Treat snapshots as immutable and count only directories with a complete manifest.

After an explicitly authorized purge without replacement, leave the directory empty until the next authorized backup.

The script excludes secrets and local credential stores, `private/`, Git history, dependencies, build and test output, Wrangler and browser-tool state, logs and nested backups. It includes original public assets and resource ZIPs required for restoration. Browser IndexedDB, production services and off-site disaster recovery require separate recovery plans.

## Restore

Choose a snapshot from the complete manifests, then restore into a directory that does not yet exist:

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> /tmp/lingfern-restored
```

Restoration materializes the selected snapshot, applying its deletion records and checking source and destination SHA-256. Use the restored copy to reinstall dependencies and run applicable checks. Configure credentials separately.

## Verification scope

Built-in source and copy hash checks cover routine documentation, UI and focused code updates. Independently restore into a fresh destination and compare hashes when backup, restore, retention or protected-file exclusions change, when retiring old points, or when required by the affected release or data-recovery procedure. Remove the successful scratch restore after verification.

## Retention limit

Keep at most **30 complete recovery points**, including the full baseline. Before a changed backup would create point 31, consolidate the chain and then take the new incremental snapshot. Consolidation keeps one full baseline for the latest previous state.

The maintainer authorizes this threshold-based maintenance as a standing rule. Never delete individual incremental links to meet the count. If consolidation fails or free space is insufficient, preserve the old chain and report the failed cleanup; safety takes precedence over the limit. Incomplete directories are not recovery points and may be removed only after a verified replacement exists and no backup is running.

## Verified consolidation

At the retention threshold, or at another explicit maintainer request, run:

```sh
node scripts/backup.mjs --compact
```

This resolves the latest complete snapshot, copies its required files into a new full baseline and verifies every source/copy hash and the standalone manifest before deleting captured older timestamp directories. It removes old recovery points; it does not remove current project files. Validation/copy failure preserves the old chain. Allow free space for one extra full baseline during consolidation. The ordinary backup script does not enforce retention automatically; the agent must check this rule before creating a new recovery point.

Backup and consolidation share an exclusive `backup/.lock`. Restore reads the chain without taking that lock, so complete the restore before starting consolidation. Verify that no backup or consolidation is running before removing a stale lock. Preserve every chain link referenced by a retained snapshot.
