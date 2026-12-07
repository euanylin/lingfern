# Writing workspace

[Writing](https://lingfern.com/writing) separates the editable draft from the imported Word package. A text export cannot recover lost layout or review data. [Word compatibility](writing-docx.md)

## Editing and navigation

Use **Ctrl+A** or **Command+A** in the editor or its toolbar to select the document. In an input field the same shortcut selects the field value. In the document list it selects the visible documents. To copy an assistant reply, select text within that reply. Controls, counters and the empty assistant message stay outside the text selection.

- In a draft, choose a heading level from 1 to 6, then use Document outline to jump between headings. The paragraph picker also offers a code block. The Table menu offers three presets and accepts a custom grid of 1–100 rows and 1–63 columns. Place the caret inside a cell to add or remove rows and columns. Markdown tables use a header row and a rectangular grid.
- Use the font and size arrows to browse without focusing the text fields. Tap a field to type. When the browser grants local font access, the font menu lists installed families and searches full and PostScript names. On other browsers it shows fonts used in the document and common families the browser can render. You can also type a family name. Only the name is saved. The size field accepts 1–1638 pt in half-point steps, including named sizes in Chinese. The Word toolbar also offers size increase and decrease buttons.
- Use the chevron beside Version history to collapse or expand the editing toolbar. Writing remembers the choice locally. Scroll outside an open picker to dismiss it. Scroll inside the list to browse its options.
- Pinch on the document with a trackpad or touchscreen, or hold Ctrl or Command while using the mouse wheel. The footer offers zoom steps and a fit option. Zoom changes the view without resizing text in the document.
- Use Ctrl or Command with **K** to edit a draft link and **S** to save pending edits locally. The save indicator changes only after storage commits. The footer counts words and grapheme clusters in the editor text, excluding paragraph breaks, markup and embedded image data. Word counts use the editor’s accepted text.
- Use Ctrl or Command with **F** to search. Writing leaves **Control+Command+F** on macOS and **F11** available to the browser for full screen. Enter and Shift+Enter in the search field cycle forward and backward. Enter in the replacement field replaces the current match. Escape closes the bar. Both editors support case and whole-word filters. Draft search matches literal text across inline formatting within a paragraph. A replacement takes the first character’s formatting. Above 2,000 results, draft search highlights only the active result and still counts all matches.
- ODT exchange retains basic heading levels, table headers and inline bold, italic, underline and strikethrough in documents exported by Writing. Complex page styles, tracked changes and merged table layouts require separate verification. Keep the original file.

## Saving and recovery

Edits are saved in the active browser profile after a short pause. Wait for the saved indicator before closing a tab. Use Ctrl or Command with **Z** to undo an edit, or Shift with the same shortcut to redo it. For earlier saved content, use **Version history**. A checkpoint can cover several edits.

If a save fails, leave the tab open. Free local storage and retry, or export the working text. If another tab changed or removed the source, use the copy action to preserve the pending draft as a separate document. Check both documents before deleting either. Clearing site data removes local documents and device keys.

When reloading the same tab at the same size, Writing can show a noninteractive copy of the controls while it reads local data. The temporary layout excludes the document title and body, search terms, chat messages and unsent instructions. Save important chat output separately before reloading.

## Storage and exchange

The File menu imports Markdown, plain text, sanitized HTML, portable JSON, RTF, Word (`.docx`), OpenDocument (`.odt`), text-layer PDF and ZIP archives of Markdown, plain text and HTML. **Save as** offers Markdown, text, HTML, JSON, RTF, Word (`.docx` and `.doc`), OpenDocument and PDF. Use **Print / Save PDF** for the browser print dialog.

Save text inputs as UTF-8 or UTF-16 with a byte order mark for UTF-16. Invalid byte sequences stop the import. Convert other encodings before importing them.

| To keep | Choose | What happens on restore |
| --- | --- | --- |
| Current drafts as Markdown | The document rail’s ZIP export | Imports the text without trash, history or Word packages. |
| Writing documents, trash, saved versions and portable extensions | Writing JSON backup | Creates copies in the active profile and disables restored extensions. |
| Writing documents, trash and saved versions alongside learning records | [Profile ZIP](../README.md#readme-backup) | Creates a new profile. Extensions and API keys stay separate. Copying a profile for a GitHub account uses the same data. |

Keep these files private. Both backup formats can include the original and edited Word packages. They allow up to 5,000 documents and 20,000 saved versions. Writing JSON is limited to 64,000,000 bytes. The profile ZIP allows 32 MiB compressed and 64 MiB expanded. Keep separate exports of large documents.

- Word 97–2003 (.doc) export runs locally in the browser and produces a binary Word document. Keep the DOCX for editable charts, revisions and complex layouts. Convert DOC to DOCX or HTML before import.
- The optional macOS adapter uses Pandoc, LibreOffice headless and Poppler. Its preview routes DOC exports of up to 4,000,000 source DOCX bytes to LibreOffice on the same computer. The public site does not expose the local converter. It runs outside the PWA with network access denied and a temporary LibreOffice profile. It creates a distinct output with exclusive creation. The core site has no dependency on this adapter. Scanned PDFs need OCR before import.

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

For DOC export through LibreOffice on macOS, put `soffice` on PATH, stop the regular preview and run the commands below in separate terminals. Keep the URL at `http://127.0.0.1:8787/writing` to reuse the same local documents.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## GitHub sync

In [Settings](https://lingfern.com/settings), bind the current profile to its dedicated private repository and enable sync. Eligible saves, imports and Writing JSON restores then queue for upload, including changes to the title, folder, Markdown, embedded images, available Word packages and trash status. Enabling sync does not upload the entire existing workspace or its local version history.

Each serialized revision, including parent IDs, must fit in 220,000 UTF-8 bytes. Larger revisions stay local. A successful local save does not confirm an upload. A conflicting remote revision leaves an unsynced draft intact. Moving a document to trash does not erase previous versions from Git history.

## AI and extensions

When you send a request, the Worker forwards it and the chosen credential to the provider. Review the document scope, selected instructions, attachments and attached tool results. The Assistant also sends up to ten preceding messages from this chat, limited to 16,000 UTF-16 code units per message. Replacing the active key or switching credentials cancels an in-flight request and clears the conversation, including pending proposals. Review unsent text and attachments before sending them to a different recipient. Clear the conversation to start fresh. Review the proposed changes before accepting them. If the provider reports a truncated response, retry with less material.

Open **Settings → API** to manage providers and models for Writing, Reading and Listening. Choose OpenAI, Anthropic, Google or a custom OpenAI-compatible endpoint. Save a key and use **Fetch available models** to test the connection. For a custom OpenAI-compatible provider, include the API prefix in the HTTPS base URL. Check the endpoint and masked key above the catalogue. A successful catalogue request does not guarantee permission to generate text. Select one or more available models or enter a model ID manually. Saved models remain checked. Batch actions appear when models can be added. A profile can keep up to 24 models. Set a global default and choose a different model for any of the three features when needed. The Writing Assistant can change its own model from the same catalogue. Only models with a matching credential are selectable.

**Reasoning effort** appears below the document scope when the provider lists selectable levels for the chosen model. Open **Assistant settings → Model settings** to refresh the catalogue for an existing key. The assistant uses the provider default until you choose a level. The selection survives a reload on this device. Changing the model or key, or refreshing a catalogue that no longer lists the chosen level, resets the selection. A model that only advertises a thinking capability without listing its levels uses the provider default. Discovery uses the model catalogue and sends no test prompt.

Keys are encrypted in the current browser and excluded from GitHub sync and ordinary backups. **Settings → API → Encrypted key backup** imports or exports a separate local file protected by a passphrase that Lingfern cannot recover. Import merges keys into the active profile. A failed batch leaves the previous keys intact.

### Reading and Listening feedback

After submitting a practice with open answers, choose **AI grading** to grade all remaining answers or select **Grade this question** beside an answer. Lingfern sends the answer, relevant source text or transcript, prompt, reference answer and rubric to the selected provider. The result shows points and reasons by criterion. You can retry a single question or cancel a request. Local learning history and a profile backup retain saved AI feedback. Built-in feedback and self-assessment remain available offline, and formal check scores are independent of AI feedback.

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

Choose the scope in the Assistant before sending. Select text for a fragment, place the caret in a paragraph and choose **Current paragraph**, or choose the current document for the full draft. Ask for feedback in chat or an edit proposal for that scope. The diff shows what the proposal would change. Accept or reject it, and use the Assistant’s **Undo** to revert an accepted proposal while its saved revision is still current. Feedback distinguishes language errors from optional stylistic choices and focuses on what you can try yourself.

### Applied linguistics research skills

For a focused citation review, type `/citation-auditor` and confirm the selection. You can also describe the task directly, such as “Check whether these citations support the claims” or “Draft a point-by-point reply using these reviewer comments.” Research requests use the research skills by default. The composer shows the skills selected for the message.

The pack includes the `apling` task router and twelve specialist skills for research questions, literature synthesis, paper planning, drafting a section, structural editing, academic language editing, citation auditing, methodology review, manuscript review, submission checks, reviewer responses and journal adaptation. Choose `apling` when one request spans several tasks. Use the document scope and attach only the relevant sources, results, reviewer comments or journal requirements.

Reports and standalone drafts appear in the conversation. Request a revision explicitly to receive an edit proposal for the selected document scope. Review its diff before accepting it. Citation matching, source identity and support for a claim are evaluated separately using the materials supplied. Checks that require missing evidence stay unresolved.

The browser uses guidance from the pack with your selected Writing model. For local Python validation, sealed proposal runs, journal corpus construction, tracked Word exports or Zotero checks, use the standalone pack in Codex. [Applied Linguistics Research Skill Pack](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Managing extensions

Open **Assistant settings → Extensions** to see installed extensions and built-in packs. Expand a pack to see its skills. Use the trash icon to remove one skill or an entire built-in pack from the current profile. **Restore** makes it available again without a download. Removed skills disappear from the composer and are excluded from automatic matches and retries. These preferences stay on this device.

Use **New** to create an extension, **Import** to select a local file or **GitHub** to enter a public repository, commit SHA and path. Review the instructions and reference files before enabling an extension. You can edit, disable or remove individual imports. Removing an import requires confirmation. Keep the source file to reinstall it.

### Imported extensions

Import Agent Skills directories packaged as ZIP, individual `SKILL.md` and rules such as `AGENTS.md`, `CLAUDE.md` or Cursor `.mdc`, or an explicitly pinned path from a public GitHub repository. Skills read metadata and textual references. Use `/` for one enabled skill or rule. A ZIP with multiple enabled skills also appears under `@` with its file name and enabled skill count. Disabled entries are excluded. Automatic matching for imported skills is optional. Imported scripts remain inert references. Plugin JSON can declare writing commands as `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Commands append to the unsent draft.

To let an external client read a shared practice snapshot, follow the [MCP client guide](mcp-clients.md). To call a remote MCP server from Writing, configure `WRITING_MCP_ENDPOINTS` on the Worker as a comma-separated list of approved HTTPS endpoints. The allowlist defaults to empty. After approving an endpoint, create an MCP entry with `{"url":"https://approved.example/mcp"}` or import a configuration with one HTTP server. Imported authorization headers, environment values and command overrides are discarded. Add an access token in the connection UI if the server requires one. The client initializes Streamable HTTP, discovers tools, resources and prompts, and runs a user-selected operation with visible arguments. Tool results can be attached to the next AI request. Arbitrary endpoint forwarding, client-launched subprocesses, OAuth discovery, server-initiated sampling and autonomous tool execution are outside this adapter's supported protocol subset.

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Agent Skills specification](https://agentskills.io/specification) · [MCP transports](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Pandoc manual](https://pandoc.org/MANUAL.html)
