# Writing workspace

[Writing](https://lingfern.com/writing) saves documents in the active browser profile. The document rail manages drafts, folders and trash. New documents, Markdown drafts and supported Word files share one paginated editor. Opening an existing draft leaves its source unchanged. The first saved edit stores the Word package alongside the Markdown text. If Writing cannot verify a conversion, it shows the saved text in a read-only preview with retry and download controls. Open the Assistant when you want feedback or a proposed edit. [Word compatibility](writing-docx.md)

## Editing and navigation

Use **Ctrl+A** or **Command+A** in the editor or its toolbar to select the document. In an input field the same shortcut selects the field value. In the document list it selects the visible documents. To copy an assistant reply, select text within that reply. Controls, counters and the empty assistant message stay outside the text selection.

- Use paragraph styles for headings and Document navigation to jump between them. Use Insert to add tables, images and other supported objects.
- Use the font and size arrows to browse without focusing the text fields. Tap a field to type. When the browser grants local font access, the font menu lists installed families and searches full and PostScript names. Without access, the menu keeps the document’s fonts and suggests common families whose text measurements differ from the browser’s default fonts. This local check can miss fonts, especially when the browser restricts measurements. You can search by English name or by local names such as 宋体 and 游明朝. You can also enter a font name and press Enter. Only the name is saved. If a font is missing, the device substitutes another font for display.
- The size field accepts 1–1638 pt in half-point steps, including named sizes in Chinese. The Word toolbar also offers size increase and decrease buttons.
- Use the chevron beside Version history to collapse or expand the editing toolbar. Writing remembers the choice locally. Scroll outside an open picker to dismiss it. Scroll inside the list to browse its options.
- Pinch on the document with a trackpad or touchscreen, or hold Ctrl or Command while using the mouse wheel. The footer offers zoom steps and a fit option. Zoom changes the view without resizing text in the document.
- Use Ctrl or Command with **S** to save pending edits locally. The save indicator changes only after storage commits. The footer counts words and grapheme clusters in the editor text, excluding paragraph breaks, markup and embedded image data. Word counts use the editor’s accepted text.
- Use Ctrl or Command with **F** to search. Writing leaves **Control+Command+F** on macOS and **F11** available to the browser for full screen. Enter and Shift+Enter in the search field cycle forward and backward. Enter in the replacement field replaces the current match. Escape closes the bar. Search supports case and whole-word filters.

## Saving and recovery

Edits are saved in the active browser profile after a short pause. Wait for the saved indicator before closing a tab. Use Ctrl or Command with **Z** to undo an edit, or Shift with the same shortcut to redo it. For earlier saved content, use **Version history**. A checkpoint can cover several edits.

If a save fails, leave the tab open. Free local storage and retry, or use **Save as** in the recovery controls to download the pending document. If another tab changes profiles, cancel the switch to recover your unsaved work first. When a different revision is already on disk, compare both documents before discarding changes. Clearing site data removes local documents and device keys.

When reloading the same tab at the same size, Writing can show a noninteractive copy of the controls while it reads local data. The temporary layout excludes the document title and body, search terms, chat messages and unsent instructions.

## Storage and exchange

Open a file from the **File** menu or drop it on the workspace. Choose **Save as** to export the active document. The export reads the stored document when you confirm, including any pending draft text in this tab. If the paginated editor cannot save pending changes, use the recovery controls shown in the editor.

| Format | Import and export |
| --- | --- |
| Markdown and plain text | Import and export editable text. Markdown carries supported draft formatting. |
| HTML | Import sanitizes the markup. Export carries supported formatting and embedded images. |
| Portable JSON | Stores one document with its title, folder, Markdown and any Word packages. Open a large portable document by itself. |
| DOCX and DOC | DOCX import retains the source package. Export to DOCX for native editing or DOC for a binary Word file. Convert DOC to DOCX or HTML before importing it. [Word compatibility](writing-docx.md) |
| OpenDocument (`.odt`) | Exchange basic headings, table headers and inline bold, italic, underline and strikethrough. Check complex page styles, revisions and merged table layouts in the receiving application. |
| RTF | Import extracts Unicode text, escaped text in common Windows code pages, typographic punctuation and supported embedded images. Export carries basic formatting. |
| PDF | Import extracts the text layer from up to 250 pages. Run OCR separately on scanned files. **Print / Save PDF** opens the browser's print dialog. |
| ZIP | Import Markdown, text and HTML archives. The document rail exports current drafts as Markdown. |

Save text inputs as UTF-8 or UTF-16 with a byte order mark for UTF-16. Invalid byte sequences stop the import. Convert other encodings before importing them.

Import a Writing ZIP by itself if it contains more than 50 documents. Writing ZIPs support up to 5,000 files, 24 MB compressed and 32 MB expanded.

| To keep | Choose | What happens on restore |
| --- | --- | --- |
| Current drafts as Markdown | The document rail’s ZIP export | Imports the text without trash, history or Word packages. |
| Writing documents, trash, saved versions and portable extensions | Writing JSON backup | Creates copies in the active profile and disables restored extensions. |
| Writing documents, trash and saved versions alongside learning records | [Profile ZIP](../README.md#readme-backup) | Creates a new profile. Extensions and API keys stay separate. The first local copy of a guest profile for a GitHub account also retains its Writing and named-tree chats locally. Copying across accounts excludes them. |

Keep these files private. Both backup formats can include the original and edited Word packages. They allow up to 5,000 documents and 20,000 saved versions. Writing JSON is limited to 64,000,000 bytes. The profile ZIP allows 32 MiB compressed and 64 MiB expanded. Keep separate exports of large documents.

For command-line conversion or browser DOC export through LibreOffice, use the [local macOS adapter](development.md#local-word-conversion).

## GitHub sync

In [Settings](https://lingfern.com/settings), bind the current profile to its dedicated private repository and enable sync. Eligible saves, imports and Writing JSON restores then queue for upload, including changes to the title, folder, Markdown, embedded images, available Word packages and trash status. Enabling sync does not upload the entire existing workspace or its local version history.

Each serialized revision, including parent IDs and encoded Word packages, must fit in 220,000 UTF-8 bytes. Larger bodies stay local. Use a document export or backup to transfer them. Moving an oversized document to trash can sync its deletion without uploading the body. Moving to trash or purging does not erase previous versions from Git history.

If the local save succeeds but queuing fails, choose **Retry** beside the warning in Writing. Once a revision is queued, use the sync controls in Settings to check the transfer or retry a failed connection. Check that your download is complete before clearing local data.

Local autosave is independent of upload. Automatic sync batches rapid edits into checkpoints; a manual sync can send a pending revision sooner. Writing, companion artwork and chat history leave space for learning records. When the repository reaches the reserve, pending documents, artwork and chats stay on this device while learning records can still sync if space remains. Back up your data before changing repositories. The app does not rewrite or prune published Git history.

Under **Document sync conflicts**, preview either copy, save a separate document, or choose which version to keep. Other versions remain in the document's local history. Writing JSON and full profile backups include distinct unresolved bodies as separate recovery documents without restoring account access or sync bindings.

## AI and extensions

Use **New chat** in the Assistant header to start a separate conversation. **Chat history** lists completed exchanges for the open document in this browser profile. Select a conversation to resume it after reloading. Chats started without an open document have a separate history. **Assistant settings → Clear conversation** removes the current chat. Permanently deleting a document removes its local chats too.

Chat history is local by default. With automatic sync enabled, select **Sync AI chat history** in GitHub settings and confirm the destination on each device. This choice applies to one profile and repository binding. It includes existing and future Writing chats, including chats without a document, named tree conversations and companion chats saved with a design after opt-in. If a conversation belongs to a document without a synced version, the first eligible document revision also uploads. Open the same document, named snapshot or design to see its conversations.

A thread stays local if it needs more than 6,000 message fragments (up to 32,000 UTF-16 code units per fragment), or if its first linked document or tree snapshot cannot fit in sync. Settings shows a warning in these cases. Long messages travel in parts and the last complete revision remains visible until all new parts arrive.

Only completed messages and visible change summaries travel. Unsent text, attachments, credentials, undo state and pending edit commands stay out of chat sync. Check message text for sensitive material before enabling it. Choose a saved chat deliberately before sending a follow-up to another provider.

Turning off chat sync stops transfers on this device. Previously received copies remain readable. Clearing a conversation or permanently removing its document sends a deletion marker when chat sync is enabled. Git history may retain earlier text. Neither profile ZIPs nor Writing JSON backups include chats.

When you send a request, the Worker forwards it and the chosen credential to the provider. The request includes the active document or its selected passage, your instruction, attachments and any tool result you attached. The Assistant sends up to ten preceding messages from this chat, limited to 16,000 UTF-16 code units per message. Regenerating uses the preceding instruction and text scope. Attachments and tool results are sent only with the request to which you added them.

Review the proposed changes before accepting them. The Assistant checks the document revision at acceptance. If the document changed, generate a new proposal against the current text. The Assistant's undo action applies to the last accepted proposal and checks the saved revision again. Replacing the active key or switching credentials cancels an in-flight request and starts a fresh chat. Review any unsent material before sending it to a different recipient.

Open **Settings → API** to manage providers and models for Writing, Reading and Listening. Choose OpenAI, Anthropic, Google or a custom OpenAI-compatible endpoint. Save a key and use **Fetch available models** to test the connection. For a custom OpenAI-compatible provider, include the API prefix in the HTTPS base URL. Check the endpoint and masked key above the catalogue. A successful catalogue request does not guarantee permission to generate text. Select one or more available models or enter a model ID manually. Saved models remain checked. Batch actions appear when models can be added. A profile can keep up to 24 models. Set a global default and choose a different model for any of the three features when needed. Only models with a matching credential are selectable.

Writing, the [tree assistant](structure-tree.md) and [Today’s companion](growth.md) share the Writing model and reasoning effort in the current browser profile. A change in any of the three applies to all three. Each keeps its own conversation.

When the provider lists **Reasoning effort** levels, open the model picker and drag the slider or use the arrow keys. Releasing the slider saves the nearest level. The level appears beside the model name when there is space. Select the name in the panel to change models. For other models, the picker opens the list directly. Open **Assistant settings → Models** to refresh the catalogue for an existing key. The assistant uses the provider default until you choose a level. The selection survives a reload on this device. Changing the model or key, or refreshing a catalogue that no longer lists the chosen level, resets the selection. A model that only advertises a thinking capability without listing its levels uses the provider default. Discovery uses the model catalogue and sends no test prompt.

Keys are encrypted in the current browser and excluded from GitHub sync and ordinary backups. Use [Settings → API](https://lingfern.com/settings/api) → **Encrypted key backup** to export a separate file. Check your downloads and keep the passphrase separately. Lingfern cannot recover it. Import merges keys into the active profile and replaces entries with matching IDs. A failed batch leaves the previous keys intact.

If a key is missing or unreadable, restore its encrypted backup or add a key and select a model again. Working keys remain available. You can reset a feature to **Use default model** even when its assigned key is missing.

### Reading and Listening feedback

After submitting a practice session, open **AI grading** to grade remaining open responses or select **Grade this question** beside an answer. This requires a network connection and a configured model. The selected provider receives the submitted answer, relevant source text or transcript, question, grading criteria, reference answer and explanation. The result shows points and reasons by criterion. You can retry a single question or cancel a request. Saved feedback stays in local history and the profile ZIP. Built-in feedback and self-assessment remain available offline. Test mode excludes AI grading.

### Choosing skills in the composer

Select **+** between the attachment and model controls to browse packs and individual skills without changing your draft. Type `/` at the start of a message or after a space to find a skill or an enabled rule. Type `@` to choose a pack. A skill from a pack shows its source beside its name. Filter by name or translated title, then click a result or use the arrow keys and **Enter** or **Tab**. **Escape** closes the menu and preserves the typed text. Choosing a result leaves the surrounding message intact. Add a request and send it when ready.

Use `@writing` for the English writing pack or `@apling` for the research pack. Each includes only its installed skills. Each selection appears as a removable label above the message. Selections stay active for follow-up requests in the conversation. Clear them to return to automatic matching. A large pack can leave less room for documents and references. The current message, including instructions and context, must fit within 100,000 UTF-16 code units. The conversation sent in one request must fit within 160,000.

### English writing skills

The Assistant includes six skills that work with the model selected in the composer. For automatic selection, describe the task directly, such as “Check my grammar” or “Help me outline an argument.” The composer shows a match or a count for multiple matches.

| Skill | What to ask for |
| --- | --- |
| Proofreading | Find errors in grammar, spelling, punctuation, collocation, syntax and precision. Ask why the corrections work. |
| Writing suggestions | Request specific improvements to structure, coherence, evidence, register or naturalness. |
| Text revision | Ask to polish, rephrase, expand, shorten or change the register while preserving your meaning and voice. |
| Writing guidance | Ask for brainstorming questions, an outline, paragraph goals or help developing an argument. |
| Writing assessment | Request sample-based feedback using the [CEFR written-production descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). The feedback considers accuracy, range, coherence and communicative effectiveness. Any level estimate applies only to the sample. |
| Learning feedback | Ask for recurring patterns, brief explanations, example revisions and targeted exercises. |

Select text in the editor to focus feedback or edits on an excerpt. The composer shows the number of selected source lines and sends only that excerpt as document text. With no selection, the Assistant uses the current document if one is open. The diff shows what the proposal would change. Accept or reject it, and use the Assistant’s **Undo** to revert an accepted proposal while its saved revision is still current. Feedback distinguishes language errors from optional stylistic choices and focuses on what you can try yourself.

Regenerate uses the previous document and selection. If you switch documents or change its text, send a new request. For Word, the Assistant checks that it can write the proposed changes back to the existing package before accepting them. Changes that require restructuring the package remain available in the diff for review.

### Applied linguistics research skills

For a focused citation review, type `/citation-auditor` and confirm the selection. You can also describe the task directly, such as “Check whether these citations support the claims” or “Draft a point-by-point reply using these reviewer comments.” Research requests use the research skills by default. The composer shows the skills selected for the message.

The pack includes the `apling` task router and twelve specialist skills for research questions, literature synthesis, paper planning, drafting a section, structural editing, academic language editing, citation auditing, methodology review, manuscript review, submission checks, reviewer responses and journal adaptation. Choose `apling` when one request spans several tasks. Select the passage you want to review and attach the relevant sources, results, reviewer comments or journal requirements.

Reports and standalone drafts appear in the conversation. Request a revision explicitly to receive an edit proposal for the selected document scope. Review its diff before accepting it. Citation matching, source identity and support for a claim are evaluated separately using the materials supplied. Checks that require missing evidence stay unresolved.

To compare paired abstracts, include both versions and the data note. Ask which units, groups, time points or conclusions differ. For submission checks, name the target journal and article category. Writing can include dated, partial records for *Applied Linguistics*, *Language Testing*, *System*, *现代外语* and *外语教育研究前沿*. Check unresolved items against the journal’s current instructions.

The browser uses guidance from the pack with your selected Writing model. For local Python validation, sealed proposal runs, journal corpus construction, tracked Word exports or Zotero checks, use the standalone pack in Codex. [Applied Linguistics Research Skill Pack](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Managing extensions

Open **Assistant settings → Extensions** to see installed extensions and built-in packs. Expand a pack to see its skills. Use the trash icon to remove one skill or an entire built-in pack from the current profile. **Restore** makes it available again without a download. Removed skills disappear from the composer and are excluded from automatic matches and retries. These preferences stay on this device.

Use **New** to create an extension, **Import** to select a local file or **GitHub** to enter a public repository, commit SHA and path. Review the instructions and reference files before enabling an extension. You can edit, disable or remove individual imports. Removing an import requires confirmation. Keep the source file to reinstall it.

### Imported extensions

Import Agent Skills directories packaged as ZIP, individual `SKILL.md` and rules such as `AGENTS.md`, `CLAUDE.md` or Cursor `.mdc`, or an explicitly pinned path from a public GitHub repository. Skills read metadata and textual references. Use `/` for one enabled skill or rule. A ZIP with multiple enabled skills also appears under `@` with its file name and enabled skill count. Disabled entries are excluded. Automatic matching for imported skills is optional. Imported scripts remain inert references. Plugin JSON can declare writing commands as `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Commands append to the unsent draft.

To let an external client read a shared practice snapshot, follow the [MCP client guide](mcp-clients.md). To connect Writing to a remote service, create an MCP entry with `{"url":"https://approved.example/mcp"}` or import a configuration with one Streamable HTTP endpoint. A Worker administrator must [allow that endpoint](../worker/identity-setup.md#writing-mcp-connections). Imported authorization headers, environment values and commands are discarded. Enter an access token in the connection controls if the service requires one.

Choose **Connect** to list tools, resources and prompts. Discovery reads up to 20 pages and shows up to 500 entries per category. Select an operation, review its arguments and run it explicitly. Attach its result to the next AI request when you want the model to use it. The adapter supports user-initiated operations over Streamable HTTP with an optional bearer token.

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Agent Skills specification](https://agentskills.io/specification) · [MCP transports](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Pandoc manual](https://pandoc.org/MANUAL.html)
