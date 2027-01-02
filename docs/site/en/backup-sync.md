---
title: "Profile backups, GitHub sync and device transfers"
description: "Export a profile ZIP before changing devices. Check which records sync through GitHub and how to move unnamed trees, document versions and offline resources."
---

1. On the old device, open [Settings](https://lingfern.com/settings) → **Backup**. Check the active profile and choose **Download backup**. To recover alternative answers offline, select **Keep alternative answers and hints per question (older apps can’t import this ZIP)**. Give the ZIP a recognisable name and keep it private. It is unencrypted.
2. Export important trees and any unnamed drafts as JSON. Save large Word documents as DOCX. Use **Encrypted key backup** for keys. Reinstall resource packs and audio on the new device.
3. Import the ZIP in the backup area on the new device. Check the profile name and record counts. The preview counts available answers, materials you’ve used and bookmarks. Local and synced copies of the same item in the ZIP count only once. Restore to a separate profile and check history, bookmarks, drafts and revisions.
4. In Settings, choose **Connect GitHub**. If prompted, choose **Copy the current profile for this account** to sync a copy of your current or newly restored data. **Switch to the account profile** opens the account profile without merging your local data.
5. If already linked, check the repository name and sync status. For a new link, create a dedicated **private** repository with a README. Grant the GitHub App access only to that repository. Back in Settings, choose **Find authorised repositories**, select the repository, then choose **Verify repository**. Check the details before selecting **Confirm binding**. Automatic sync may start as soon as you choose a profile or confirm a binding.
6. If the repository belongs to another profile, switch to that profile or choose a different repository. When online with automatic sync enabled, choose **Sync now** and check **Last successful sync**.

![The current profile with controls to download or restore a backup](/docs-media/en/backup-sync.webp)

## Verifying a transfer {#check}

Open one submitted answer, one bookmark and one document on both devices and compare them. Profile ZIPs omit assistant chats and unnamed tree drafts. Automatic sync also omits part of the writing history.

To recover a particular edit, [check the document’s version history](doc:restore) on the original device.

Finish syncing on the first device before switching. Edits to different blanks, table cells, matching pairs or parts of a written response can merge independently. An ordering question syncs as a single answer.

If two devices change the same field, an underlined number on the **Answer card** marks an available alternative. Before submitting, open **Other synced answers** for that question and select **Use this answer** to replace just that field.

- The box in step 1 is unchecked by default. The standard ZIP saves your current draft and, when space allows, the hints you opened per question and your choice to use the browser language. Sync again after restoring to retrieve alternatives. Incomplete records or older apps may limit which alternatives appear.
- With the box checked, the ZIP also saves the alternatives you can see and the hints you’ve opened for each question in unfinished exercises. Both survive repacking. After restoring, you can choose an alternative offline without syncing again. This option leaves uploads unchanged.

Repacking a standard ZIP can remove the references that link drafts to earlier synced versions. If you check the box in step 1, the enhanced ZIP keeps those references when repacked. Keep the original if you later export a standard ZIP. If Lingfern can’t safely merge a restored draft, it keeps that draft on this device and leaves the synced copy unchanged. Compare both before submitting.

If two devices submit the same practice session, Lingfern excludes questions with conflicting answers from statistics. Some conflicts are undetectable if an original answer is missing.

A question can have both a saved answer and a confirmed skip. If the ZIP includes a valid skip summary, Lingfern leaves that question out of statistics until the conflict is resolved. In a standard ZIP, repacking can remove the optional summary from the comment on the `syncEvents.json` entry. The enhanced ZIP stores any available summary in `recovery.json`, so it survives repacking.

If some records were deleted and you can no longer submit a practice session, select its title in [History](doc:resume) to download the remaining answers.

If you delete a practice session or test on another device or choose **Restart** there, sync removes the original record here. Only the tab where you edited unsubmitted answers keeps them temporarily. Choose **Download current answer** before leaving that tab. The download does not restore or sync the record again. Device-bound checks do not offer this option.

For device-bound checks, sync can upload the results, question prompts and submitted answers once you finish. The full session and installed audio stay on the original device.

> [!TIP]
> The profile ZIP includes Today’s companion designs and images. Sync can upload them to your private repository along with exercise texts, questions, built-in answers, drafts, submitted answers, supported documents and saved chats. Large imported lessons may not transfer in full. Keep the original data and backup until you verify the transfer.
