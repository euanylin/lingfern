---
title: "Profile backups, GitHub sync and device transfers"
description: "Export a profile ZIP before changing devices. Check which records sync through GitHub and how to move unnamed trees, document versions and offline resources."
---

1. On the old device, open [Settings](https://lingfern.com/settings) → **Backup**. Check the active profile and choose **Download backup**. Give the ZIP a recognisable name and keep it private. It is unencrypted.
2. Export unnamed trees as JSON and large Word documents as DOCX. Use **Encrypted key backup** for keys. Reinstall resource packs and audio on the new device.
3. In the backup area on the new device, import the ZIP. Check the profile name and record counts before restoring to a separate profile. Inspect history, bookmarks, drafts and revisions.
4. For ongoing sync, connect GitHub and confirm the account profile. Link and verify a dedicated private repository. Choose **Sync now** and check the time of the last successful sync.

![The current profile with controls to download or restore a backup](/docs-media/en/backup-sync.webp)

## Verifying a transfer {#check}

Open one submitted answer, one bookmark and one document on both devices and compare them. Profile ZIPs omit assistant chats and unnamed tree drafts. Automatic sync also omits part of the writing history.

To recover a particular edit, [check the document’s version history](doc:restore) on the original device.

> [!TIP]
> Sync can upload questions, original answers, supported documents and saved chats to the private repository. Keep the old data and backup until you have verified the transfer.
