<a id="readme-top"></a>

# Lingfern

**[Website ↗](https://lingfern.com)**

<img src="public/icon.svg" width="96" alt="Lingfern">

Lingfern combines English reading and listening practice with reference tools for vocabulary, usage, pronunciation, syntax and morphology. For learners aged 16 and up with A1–C2 goals, practice is generated on the device from texts and recordings. Install the resources you need to study offline without an account.

Writing offers local drafts, paginated Word editing and an optional AI assistant for feedback and suggested edits.

<a id="readme-languages"></a>

<details>
<summary>Languages</summary>

<table>
<tbody>
<tr><td><a href="README.md">English</a></td><td><a href="docs/README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="docs/README.zh-Hant.md">繁體中文</a></td><td><a href="docs/README.ja.md">日本語</a></td></tr>
<tr><td><a href="docs/README.ko.md">한국어</a></td><td><a href="docs/README.fr.md">Français</a></td></tr>
<tr><td><a href="docs/README.es.md">Español</a></td><td><a href="docs/README.de.md">Deutsch</a></td></tr>
<tr><td><a href="docs/README.pt.md">Português</a></td><td><a href="docs/README.it.md">Italiano</a></td></tr>
<tr><td><a href="docs/README.ru.md">Русский</a></td><td><a href="docs/README.ar.md">العربية</a></td></tr>
<tr><td><a href="docs/README.hi.md">हिन्दी</a></td><td><a href="docs/README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

<a id="readme-contents"></a>

<details>
<summary>Contents</summary>

1. [Get started](#readme-start)
2. [Practice and Test](#readme-practice)
3. [Reading and listening controls](#readme-workspace)
4. [History and progress](#readme-history)
5. [Library](#readme-library)
6. [Offline downloads and ZIP imports](#readme-offline)
7. [Profiles and backups](#readme-backup)
8. [GitHub automatic sync](#readme-sync)
9. [Writing, AI and MCP](#readme-ai)
10. [Language and appearance](#readme-preferences)
11. [Data and privacy](#readme-privacy)
12. [Run locally and contribute](#readme-development)
13. [Licence and credits](#readme-license)

</details>

<a id="readme-start"></a>

## Get started

1. Open [Lingfern](https://lingfern.com), follow the introduction and choose language, purpose, interests and separate reading/listening starting points. Optional choices can be skipped; finish with **Save and go to Today**.
2. Use [Today](https://lingfern.com/today) for **Reading**, **Listening** or **Combined**; choose **Practice** or **Test** in the preview. Combined runs reading then listening and keeps both sessions.
3. Use [Library](https://lingfern.com/library) for references/downloads and [Settings](https://lingfern.com/settings) for preferences, profiles and optional connections.

<a id="readme-practice"></a>

## Practice and Test

On Today, choose topics, materials and question types separately for Reading and Listening, or keep **Automatic**. To adjust either starting level, open Settings → [Change starting points and interests](https://lingfern.com/start). Choices are saved per profile. Depending on the material, tasks include multiple choice, completion/gaps, evidence selection, matching, tables, sequencing and open responses.

| Mode | Behaviour |
|---|---|
| Practice | Teaching examples, three hints (goal, clue, language), dictionary support and self-assessment where available. |
| Test | The same practice snapshot without assistance or AI; feedback after completion. Audio replay/seeking remain available. |

Objective questions have task-specific scores and explanations. Use built-in feedback or self-assessment for open answers. After submitting a practice session, you can also request **AI grading** online. **Skip question** keeps your draft. Use **Resume answering** to return to it before you submit.

<a id="readme-workspace"></a>

## Reading and listening controls

- Read the passage, select text for dictionary lookup or highlighting, and save material notes.
- Use the answer card to locate questions without opening input. Mobile reading has an expandable, resizable answer panel; on desktop, the passage scrolls with the page and the answer panel scrolls separately.
- Listening shows every group/question for the current recording in order. Pause, replay or seek while answering; navigating questions retains playback and drafts.
- Drafts save as you answer. Submit after the final question, resume unfinished sessions, or confirm **Restart** to replace a session. If saving fails, use the displayed retry/recovery action or draft export before leaving.

<a id="readme-history"></a>

## History and progress

Open [History](https://lingfern.com/progress) from Today to reopen sessions, review answers or resume work. You can delete a session or a standalone synced record after confirmation. Deleting a Combined session removes both linked parts. Confirm completion times if clock-correction controls appear.

In **Settings → [Today’s companion](https://lingfern.com/settings/growth)**, choose from 40 designs, customise one or import your own. Saved practice and lookups drive growth. [Work format and examples in Chinese](docs/growth.md)

Daily quotations link to their sources. Expand long passages or refresh the page for a different quotation.

<a id="readme-library"></a>

## Library

In [Library](https://lingfern.com/library), open **Reference** for these tools.

| Tool | What it offers |
|---|---|
| [Dictionary](https://lingfern.com/library/dictionary) | Look up words and their English definitions, including from selected reading text. |
| [English usage dictionary](https://lingfern.com/library/grammar) | Keyword search, alphabetical browsing and expandable explanations. |
| [IPA sound chart](https://lingfern.com/library/ipa) | Choose one of 13 languages in Simple. Detailed can highlight one language or compare two. Clear all selections to hear sounds on the IPA reference chart without opening the details panel. |
| [Structure tree](https://lingfern.com/library/trees) | Analyze English sentences and phrases in nine syntax formats, or explore word formation with a morphology tree. |

The usage dictionary shows explanations in the interface language, with English as a fallback. Examples, patterns and contrasts are in English.

Choose Cambridge, Oxford Learner’s Dictionaries, Wiktionary or Merriam-Webster for external lookup. Links open the provider's website; usage links use Cambridge Grammar.

Open [Bookmarks](https://lingfern.com/library/saved) from the dictionary. Use ★/☆ beside a definition to save or remove it. Use [History](https://lingfern.com/library/history) at the top of the Library to reopen dictionary, usage or IPA lookups and named structure trees.

<a id="readme-syntax-tree"></a>

### Structure tree

**Syntax tree** · Enter a sentence, bracketed tree, outline or dependency notation. Press **Enter** to draw or **Shift+Enter** to add a line. The editor also accepts one CCGbank AUTO derivation and keeps its categories and branches.

With **Move** on, drag a constituent onto its new parent. Each move of the same constituent leaves another trace with the same index. In a dependency tree this changes the head and preserves word order. Press Escape to exit. Right-click or long-press a node for its menu.

**Morphology tree** · Enter an English word such as `unlockable`, a segmentation or a sequence such as `happy → happiness`. Press **Enter**, select a reading and edit the node label. The speech bubble opens the assistant. Each mode has its own built-in skills. Local analysis works without an API key.

Open **Theory** to choose a preset, compare the two trees and adjust individual assumptions. Visibility settings keep hidden nodes in the analysis.

Unnamed drafts stay on this device. Chats for named snapshots can sync if you enable **Sync AI chat history**. **Save** adds a named snapshot to History. Export JSON to keep the tree editable, or choose SVG, PNG, WebP, JPEG or PDF for presentation. See the [structure tree guide in Chinese](docs/structure-tree.md) for coverage and analysis conventions.

<a id="readme-offline"></a>

## Offline downloads and ZIP imports

Under **Offline content**, search or browse **Reading**, **Listening** and **References**. Select the packs you need, then choose **Download**. To free space, select installed packs and choose **Remove**. Installed packs are available offline on this device.

For optional syntax models, expand **References → Syntax tree** in **Offline content**. UDPipe handles dependency trees. Constituency uses Stanza with UDPipe, then Charniak if available. Hol-CCG handles CCG. The built-in rules remain available offline and handle unsupported model output. Review generated trees before reusing them.

To install a compatible ZIP, use **Resource import → Import ZIP**. Keep the file for reinstalling or using it on another device.

Where supported, use your browser’s install/add-to-home-screen command to run Lingfern as a web app.

<a id="readme-backup"></a>

## Profiles and backups

Switch profiles in **Settings → Backup**. Export a ZIP using the suggested `lingfern-YYYY-MM-DD` name or your own name; the export name is saved inside the backup as the restored profile name. Renaming the downloaded ZIP does not replace that internal name.

Preview the profile and record counts before importing into a separate profile, which becomes active. Delete a local profile only after confirmation; other profiles and remote repository copies are retained. Deleting the last profile creates a replacement local profile.

The profile ZIP is **unencrypted**. It contains sessions, answers and drafts, bookmarks, lookup history, feedback, preferences, Today’s companion designs and images, and Writing documents including trash and saved versions. Keep it private. Reinstall resource packs and audio separately. API keys have their own encrypted export.

Writing JSON restores documents and portable extensions as copies. Both backup formats exclude assistant chats and unnamed tree drafts. Store the encrypted key file and its passphrase separately.

<a id="readme-sync"></a>

## GitHub automatic sync

1. Connect GitHub in Settings, then select an account profile or copy your local profile into it.
2. Create a dedicated **private** data repository with a README, grant the GitHub App access, then select and verify the repository in setup.
3. Sync exchanges learning summaries, bookmarks, lookup history, preferences, Today’s companion designs and images, and supported deletions. When enabled, it also uploads [Writing revisions](docs/writing.md#github-sync) within the size limit, including embedded images and Word files. Offline changes wait for reconnection.

**Sync AI chat history** is off by default. Enable it on each device for the same profile and repository. This includes earlier and new Writing conversations, chats for named trees, and companion conversations saved with a design after opt-in. A linked Writing document can upload with its chat. Clearing a chat removes it from synced history. The private repository’s Git history can retain the text.

A Writing revision over 220,000 UTF-8 bytes stays local. Export large documents separately. If a saved edit fails to enter the sync queue, use **Retry** in Writing.

The card shows syncing/synced/offline-pending/failure status and the last successful time; use **Sync now / Retry**, pause automatic sync, or disconnect the repository binding in setup. Conflicting data can be exported when the recovery control appears. Sync does not transfer full sessions, answers or installed audio: use a backup for full records.

**Disconnect GitHub identity** signs out every device, disables sync bindings, removes active shares and revokes MCP connections. Local records and repository files remain. Follow the displayed steps if GitHub-side revocation cannot be confirmed. Individual MCP shares/connections can also be revoked without disconnecting identity.

<a id="readme-ai"></a>

## Writing, AI and MCP

Edit and export local documents in [Writing](https://lingfern.com/writing). In the assistant, use `+` to browse skills, `/` to pick a skill and `@` to select a pack.

Ask in your own words. A clear edit can be applied directly and undone. Ask for alternatives to compare them first, then choose one in the conversation.

In **[Settings → API](https://lingfern.com/settings/api)**, add a key and select a model. The tree and companion assistants use the Writing model. Reading and Listening can each use a different model. [Writing and API guide](docs/writing.md)

Review changes before accepting them and keep the original file for [complex Word layouts](docs/writing-docx.md).

- For eligible saved responses, select the goal, material/excerpt, task, answer and feedback to include. Preview, copy, export Markdown/JSON or use system sharing where supported. Paste/import returned feedback, review it and save it separately; original answers and scores do not change.
- Connect a compatible **Streamable HTTP + OAuth** client at `https://lingfern.com/mcp`, then explicitly share a snapshot with that connection. Shares expire after **24 hours**, or earlier when the connection expires. Manage/revoke shares and clients in Settings. Authorised clients can search/read their shared snapshots and, with the separate permission, search public material summaries. See [client setup and tools (English)](docs/mcp-clients.md).

<a id="readme-preferences"></a>

## Language and appearance

Fourteen interface languages; light/dark/system themes; separate desktop/mobile text, icon or combined navigation; default online dictionary; adjustable starting points and interests; keyboard/touch access and reduced-motion support.

Color themes are in **Settings** → **Color theme**. Choose from **33 palettes**: **Default** plus 32 alternatives including **Fern**, each with light and dark colors. System/Light/Dark is saved separately. Saved colors apply across the site, Introduction and installed offline pages, including the logo and default Boston fern on Today.

English material stays English. A1–A2 reviewed guidance has translated support; B1–C2 guidance and About remain English.

**Check for updates → Update now** reloads with saved progress retained. [About](https://lingfern.com/settings/about) and material details provide project links, source credits and licences.

<a id="readme-privacy"></a>

## Data and privacy

Records live in this browser's site storage. Export a backup before clearing site data or changing devices. GitHub sync is optional and is not a full backup.

No advertising or default telemetry. When you use AI, the provider receives the context for your request. The Writing Assistant can include up to ten earlier messages from the same chat. Revocation cannot erase copies already received by another service. Results describe task performance, not a certified CEFR level or examination score.

<a id="readme-development"></a>

## Run locally and contribute

Use the Node.js version in [`.nvmrc`](.nvmrc), then run from the repository root:

```sh
npm ci
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:8787/today). GitHub/Cloudflare credentials are not required for local learning.

- [Development and checks](docs/development.md)
- [Community ZIP format](community-content.md)
- [MCP clients](docs/mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Include reproduction steps when reporting a problem; exclude private records and credentials.

<a id="readme-license"></a>

## Licence and credits

Lingfern-authored code: [Apache-2.0](LICENSE). Original documentation/non-code content: [CC BY 4.0](LICENSES/CC-BY-4.0.txt). Retain applicable attribution and the project link. Third-party materials keep their own terms; the logo has a separate [brand policy](BRAND.md).

- [Licensing](LICENSING.md)
- [Content/runtime credits](public/THIRD_PARTY_NOTICES.md)
- [Development dependency notices](Dependency_Notices.md)

[Back to top](#readme-top)
