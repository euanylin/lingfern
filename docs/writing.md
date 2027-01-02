# Writing workspace

[Writing](https://lingfern.com/writing) saves documents in the active browser profile. The document rail manages drafts, folders and trash. New documents, Markdown drafts and supported Word files share one paginated editor. Opening an existing draft leaves its source unchanged. The first saved edit stores the Word package alongside the Markdown text. If a Word file cannot be edited safely, Writing keeps the source and offers available recovery options. Open the Assistant when you want feedback or a proposed edit. [Word compatibility](writing-docx.md)

## Editing and navigation

On a narrow screen, scroll the Word command row and the formatting row horizontally to reach controls at the other end. Both rows can move independently of the document.

In the document list and trash, search by title, folder, body text or Markdown source. You can enter punctuation as it appears in the text, for example `double-blind` or `3.14`. You can also paste text or equations that span several lines.

Use **Ctrl+A** or **Command+A** in the editor or its toolbar to select the document. In an input field the same shortcut selects the field value. In the document list it selects the visible documents. To copy an assistant reply, select text within that reply. Controls, counters and the empty assistant message stay outside the text selection.

- Use paragraph styles for headings and Document navigation to jump between them. Use Insert to add tables, images and other supported objects.
- Use the font and size arrows to browse without focusing the text fields. With a mouse, click the field to type. On a touchscreen, tap the field, choose **Custom…** at the top of the list and replace the current value. When the browser grants local font access, the font menu lists installed families and searches full and PostScript names. Without access, the menu keeps the document’s fonts and suggests common families whose text measurements differ from the browser’s default fonts. This local check can miss fonts, especially when the browser restricts measurements. You can search by English name or by local names such as 宋体 and 游明朝. You can also enter a font name and press Enter. Only the name is saved. If a font is missing, the device substitutes another font for display.
- The size field accepts 1–1638 pt in half-point steps, including named sizes in Chinese. The Word toolbar also offers size increase and decrease buttons.
- Use the arrow beside **Version history** to collapse or expand the editing toolbar. Writing remembers this setting on your device. Scroll inside an open list to browse its options or outside the list to close it.
- Pinch on the document with a trackpad or touchscreen, or hold Ctrl or Command while using the mouse wheel. The footer offers zoom steps and a fit option. Zoom changes the view without resizing text in the document.
- Use Ctrl or Command with **S** to save pending edits locally. The save indicator changes only after storage commits. The footer counts words and grapheme clusters in the editor text, excluding paragraph breaks, markup and embedded image data. Word counts use the editor’s accepted text.
- Use Ctrl or Command with **F** to search. Writing leaves **Control+Command+F** on macOS and **F11** available to the browser for full screen. Enter and Shift+Enter in the search field cycle forward and backward. Enter in the replacement field replaces the current match. Escape closes the bar. Search supports case and whole-word filters.

## Saving and recovery

Edits are saved in the active browser profile after a short pause. Wait for the saved indicator before closing a tab. Use Ctrl or Command with **Z** to undo an edit, or Shift with the same shortcut to redo it. For earlier saved content, use **Version history**. A checkpoint can cover several edits.

If a save fails, leave the tab open. Make space on your device without clearing site data, then retry. Use the recovery option shown with the error. **Save as** saves a Word file and **Download** saves a Markdown copy. If another tab changes profiles, cancel the switch to recover your unsaved work first. When a different revision is already on disk, compare both documents before discarding changes. Clearing site data removes local documents and device keys.

When reloading the same tab at the same size, Writing can show a noninteractive copy of the controls while it reads local data. The temporary layout excludes the document title and body, search terms, chat messages and unsent instructions.

## Storage and exchange

Open a file from the **Files** menu or drop it on the workspace. Choose **Save as** to export the active document. The export reads the stored document when you confirm, including any pending draft text in this tab. If the paginated editor cannot save pending changes, use the recovery controls shown in the editor. Drop one or more images onto editable text. Writing inserts them in order before opening any document dropped with them. A read-only page can import other documents from the same drop, but cannot insert images.

Long document titles are shortened in the suggested download name and given a short identifier. The title in Writing stays the same. Exports prefix names reserved by Windows with an underscore, for example `CON` becomes `_CON`. ZIP imports use the names in the archive.

| Format | Import and export |
| --- | --- |
| Markdown and plain text | Both import as editable text. Markdown retains supported formatting. TXT exports LaTeX formulas as `$…$` or `$$…$$` and uses image alt text when available. |
| HTML | Import sanitizes the markup. Export carries supported formatting and embedded images. |
| Portable JSON | Stores one document with its title, folder, Markdown and any Word packages. Open a large portable document by itself. |
| DOCX and DOC | Open a DOCX directly or import a binary Word DOC as a local DOCX copy. Keep the original DOC for reference. Choose DOCX for further editing or DOC for older versions of Word. [Word compatibility](writing-docx.md) |
| OpenDocument (`.odt`) | Import and export support basic headings, table headers, bold, italic, underline and strikethrough. Check complex page styles, tracked changes and merged cells in the original application. |
| RTF | Import extracts Unicode text, escaped text in common Windows code pages, typographic punctuation and supported embedded images. Export carries basic formatting. |
| PDF | When you import a PDF or attach it to the assistant, Lingfern reads its text layer page by page. There is no fixed limit on file size, page count or total text extracted. Run OCR on scanned pages first. **Print / Save as PDF** opens the browser’s print dialog. |
| ZIP | Import Markdown, text and HTML archives. The document rail exports current drafts as Markdown. |

ZIP files normally go into the open document’s folder. If a path in the ZIP already starts with that folder, the whole archive keeps its original paths. If only the exported spelling of the folder matches and both locations fit, use the path examples to choose a destination for the whole ZIP. Cancel skips the entire import batch.

RTF and ODT exports may resize images to fit 768 kB per picture. Keep the DOCX for the originals. To reopen a copy here, keep it within 24 MB. An ODT file can contain up to 350 entries and expand to 32 MB.

ODT import expands repeated rows and cells and leaves placeholders for cells covered by a merge. If a table grows too large when expanded or aligned, split it into smaller tables or files. Numbered lists can continue across paragraphs or restart at a specified number. A blank paragraph may separate lists, and outer numbers in nested lists may become editable text. RTF exports list markers as text. ODT does the same for lists that start below zero.

PDFs do not count toward the import size limit. Large PDFs need enough memory and local storage. If the text exceeds the request size or the model’s context window, open the PDF in Writing and select the passage you want to send.

Save text inputs as UTF-8 or UTF-16 with a byte order mark for UTF-16. Invalid byte sequences stop the import. Convert other encodings before importing them.

Other files can total up to 24 MB per import. This limit does not apply to a portable JSON file opened on its own. When you select several files, they can add up to 50 documents in total. Import a ZIP containing more than 50 documents on its own. A ZIP can have up to 5,000 entries, including any explicit folder entries. The size limits are 24 MB compressed and 32 MB expanded.

| To keep | Choose | What happens on restore |
| --- | --- | --- |
| Current drafts as Markdown | **Document actions** → **Download documents as ZIP** | Imports the text without trash, history or Word packages. |
| Writing documents, trash, saved versions and portable extensions | **Document actions** → **Download workspace backup** (JSON) | Creates copies in the active profile with restored extensions disabled. |
| Writing documents, trash and saved versions alongside learning records | [Profile ZIP](../README.md#readme-backup) · **Download backup** | Creates a new profile. Extensions, chats and API keys are excluded. |

Keep these files private. Both backup formats can include the original and edited Word packages. They allow up to 5,000 documents and 20,000 saved versions. Writing JSON is limited to 64,000,000 bytes. The profile ZIP allows 32 MiB compressed and 64 MiB expanded. Keep separate exports of large documents.

Before changing devices, save the draft and check its status. Use the profile ZIP to move learning records with your documents, or Writing JSON to add copies to an existing profile. Keep Lingfern’s data in the original browser until you have opened a document and checked **Version history** on the new device. To recover eligible saved conversations, use the same synced account profile. Copying a guest profile locally into a GitHub account for the first time can also preserve Writing and named-tree chats on that device. Cross-account copies exclude them.

For command-line conversion or browser DOC export through LibreOffice, use the [local macOS adapter](development.md#local-word-conversion).

## GitHub sync

In [Settings](https://lingfern.com/settings), bind the current profile to its dedicated private repository and enable sync. Eligible saves, imports and Writing JSON restores then queue for upload, including changes to the title, folder, Markdown, embedded images, available Word packages and trash status. Enabling sync does not upload the entire existing workspace or its local version history.

Each serialized revision, including parent IDs and encoded Word packages, must fit in 220,000 UTF-8 bytes. Larger bodies stay local. Use a document export or backup to transfer them. Moving an oversized document to trash can sync its deletion without uploading the body. Moving to trash or purging does not erase previous versions from Git history.

If a revision saves locally but can’t enter the sync queue, choose **Retry** beside the warning in Writing or **Sync now** in Settings. Even after a reload, the next sync retries that revision if it’s still current and the original sync authorization remains active. Check the document on the other device before clearing local data.

Local autosave is independent of upload. Automatic sync batches rapid edits into checkpoints; a manual sync can send a pending revision sooner. When the repository reaches its reserved capacity, pending documents, artwork, original answers and chats stay on this device. Learning summaries can still sync if space remains. Back up your data before changing repositories. The app does not rewrite or prune published Git history.

Under **Document sync conflicts**, preview either copy, save a separate document, or choose which version to keep. Other versions remain in the document's local history. Writing JSON and full profile backups keep conflicting drafts in separate documents. They also include drafts downloaded but not yet applied on this device. Restoring a backup does not restore account access or sync connections.

If a deletion synced without its text, resolving the conflict can recover the matching local revision. Keeping it sends only the deletion marker. A separate copy is a new document and follows the usual sync settings and size limit.

## AI and extensions

For model assignments, open [Settings → AI assistant](https://lingfern.com/settings/assistant). The Writing choice also controls the assistants in structure trees and companion creation. A separate Reading or Listening assignment takes precedence for that skill. To check which model will receive a request, open the picker in the relevant workspace.

Ask “Why does this sound formal?” for an explanation or “Make this paragraph sound more natural” for an edit. To compare options before changing the draft, ask “Give me two alternatives.” You can then say “Use the second one” or decline both. Ask for examples or reasons if you want more detail.

The assistant can apply a clear, reversible edit to the open document once it passes validation. Ask for a review or suggestions only if you want to see the options first. Each proposal shows what would change. Choose an alternative or accept several compatible changes together. If no document is open, you can request a new one. Check the result in the editor after each change, as the model may misunderstand your request.

On a blank page you can request a draft and its formatting together. For example, ask for a short story in 9 pt Times New Roman with emphasis on selected phrases. If the assistant creates a separate file, Writing opens it and saves your request and the reply in the new document’s chat history. Earlier conversations stay with their original document. **Applied** appears after the editor opens the saved revision. **Undo** restores the previous version or moves a newly generated file to the trash.

**Chat history** in the Assistant header lists completed exchanges for the open document in this browser profile. After reloading, choose a chat to resume it. Chats without a document have a separate history. If another tab changes or deletes the chat, new replies in this tab won’t be saved. Copy what you need, then reopen the saved chat or choose **New chat** to keep your unsent text and start fresh. Reattach any files you need. **Assistant settings → Clear conversation** removes the current chat. Permanently deleting a document removes its local chats too.

Saved AI chats sync with learning records when automatic sync is on. This includes earlier and new Writing chats, including those without a document, named tree conversations and companion chats saved with a design. If a conversation belongs to a document without a synced version, the first eligible document revision also uploads. Open the same document, named snapshot or design to see its conversations.

If you continue the same chat offline on two devices, the messages won’t merge. Only the last complete copy in sync order appears. Sync both devices before switching, or start separate chats.

A thread stays local if it needs more than 6,000 message fragments (up to 32,000 UTF-16 code units per fragment), or if its first linked document or tree snapshot cannot fit in sync. Settings shows a warning in these cases. Long messages travel in parts and the last complete revision remains visible until all new parts arrive.

Only completed messages and visible change summaries travel. Unsent text, attachments, credentials, undo state and pending edit commands stay out of chat sync. Check message text for sensitive material before syncing. Choose a saved chat deliberately before sending a follow-up to another provider.

Turning off automatic sync stops transfers on this device. Previously received copies remain readable. Clearing a conversation or permanently removing its document sends a deletion marker when automatic sync is enabled. Sync skips the cleared text in future uploads. Transfers already in progress may finish, and Git history may retain earlier text. Neither profile ZIPs nor Writing JSON backups include chats.

For API models, the Worker sends credentials in a request header to the selected provider. An external agent uses its own account. Both receive your request, relevant skill instructions, attachments and any tool results you include. For an open document, the model also receives its title and the selected text or current body. The Assistant may include selection formatting, a known cursor position, pending alternatives or a summary of the last relevant change. It sends up to ten preceding messages from this chat, each limited to 16,000 UTF-16 code units. Regenerating reuses the instruction and text scope. Attachments and tool results apply only to the request that includes them. For long documents, the model gets opening and closing excerpts and can request one more excerpt within scope. To patch the text, it must quote a unique passage from the excerpts. For a detailed review, select the passage yourself.

Writing and the tree assistant can load a small set of additional installed skills on demand. Providers that accept native tools receive structured action definitions. If a provider rejects tool support, the Worker can retry with the same model and a structured text response. Both routes use the same local checks. Invalid arguments may trigger one correction request. These follow-ups can count toward provider usage. A network failure, cancellation or permissions error stops the operation. Imported text, attachments, skills and tool results cannot grant access to another file or run an external tool.

When the Assistant recognises a request such as “Only read the attachment” or “Do not send the open document”, it leaves the open document and previous messages out of that request. If the Assistant detects a conflict between your instructions and the attachments, it keeps the draft local. Remove any files you don’t want to share before sending.

Chat attachments are read-only. To edit a file, open it in Writing. You can attach up to 5 files per message.

- PDFs need a text layer. There is no fixed limit on file size or extracted text length. The request size and the model’s context window still limit what you can send.
- Each other file can be up to 24 MB. Its extracted text, including any formatting summary, can contain up to 200,000 UTF-16 code units.
- Per message, Base64-encoded images, extracted text and formatting summaries can total up to 4,000,000 UTF-16 code units. PDF text does not count toward this limit.

Word attachments supply only visible body text and, for formatting requests, a brief summary of body formatting.

For links in read-only Word and ODT attachments, only the visible link text goes to the model. Hidden destinations are omitted. For the open Word document, the model receives placeholders for link destinations. Writing restores the original destinations locally when you accept edits. Web addresses written directly in the body remain visible to the model.

When you attach a single-document JSON export from Writing, the Assistant receives only the current body text. Folder information, embedded images and Word packages stay on your device. A Writing JSON backup shares only current titles and text. It excludes the trash, unedited recovery copies of drafts deleted on another device, earlier revisions, extensions and Word packages. Attach an image separately for the model to see it. If the Assistant rejects a damaged file, export it again from Writing.

For spreadsheets, the Assistant skips hidden sheets, rows and columns. If a formula has no saved result, the formula itself may be included. For presentations, it skips hidden slides and shapes. Check the file for sensitive information before attaching it.

Select a passage before sending to limit edits to it. Clear the selection in the composer to return to the whole document. A formatting proposal stays tied to the submitted selection even if you move the cursor. Character changes apply to the selected text. Paragraph settings such as line spacing affect the paragraphs it touches.

Expand **Applied** to inspect the latest change. The Assistant shows the affected paragraphs and format values for a layout edit, or the original and revised text for a wording change. **Undo** is available while that revision is current. If a request fails, **Edit request** returns to the composer. **Retry** sends the request again. If you change or clear the selection, check the text you want to share and send a new request.

Writing can send the Word paragraph structure, table positions and the formatting of individual text spans within that scope. You can ask the Assistant to center a title and set the body to 1.5 line spacing while keeping the existing emphasis. With the full document open, a single section also supports paper size, orientation and margins. When the model repeats the current formatting or returns the original text for a layout request, Writing can ask it once for a corrected proposal.

By default, Word requests include visible body text. Note numbers may remain, but hidden text and note contents are excluded. To include a header, footer, footnote, endnote or comment, clear the selection and name the part in each request. For example, type “Read the footnotes in the open document”. “Read the first footnote” sends only the first footnote referenced in the body, or none if the reference is unclear. Layout details can include only the plain text Writing can safely locate there, without author metadata or the Word package. For long documents, the Assistant may receive a summary and the formatting of complete paragraphs in the excerpts, with their original numbers. Multiple replacements in a paragraph must quote distinct, non-overlapping passages. If any match is ambiguous, Writing rejects the batch. Select a shorter passage or provide more context.

Writing checks the document revision before applying an edit. If the text changed while the request was running, send a new request against the updated draft. **Undo** restores the state before the last assistant edit if its saved revision is still current. Opening a saved conversation restores its text. It does not replay commands. Replacing the active key or switching credentials cancels an in-flight request and starts a fresh chat. Review any unsent material before sending it to a different recipient.

### Choose a model source

In **[Settings → AI assistant](https://lingfern.com/settings/assistant)**, choose an API model or [connect an external agent](#use-an-external-agent-over-mcp). Both work in Writing, structure trees, Today’s companion and practice grading.

For OpenAI and compatible providers, choose Chat Completions or Responses from the **API** menu to match your provider. The protocol applies to all models using this key. To use both protocols, save a separate entry for each. If no protocol is set, Lingfern uses Chat Completions.

| Service | Connection |
|---|---|
| OpenAI | Bearer authentication. Responses uses `store: false`. The provider's data policy still applies. |
| Anthropic | Messages with `x-api-key`. The output limit comes from model metadata when available. |
| Google | Gemini GenerateContent with `x-goog-api-key`. Choose a model that supports generation. |
| Custom | Enter the public HTTPS prefix, for example `https://gateway.example/v1`. Lingfern adds `/models`, `/chat/completions` or `/responses`. Omit these suffixes, credentials, queries and fragments. Choose Bearer, `api-key` or `x-api-key` for both discovery and generation. Arbitrary headers and URL-based keys are unsupported. |

For [DeepSeek](https://api-docs.deepseek.com/), choose **Custom (OpenAI compatible)**, enter `https://api.deepseek.com`, use Bearer with Chat Completions and select a model from the returned catalogue. Manual IDs and services that return only names have no inferred reasoning levels or Fast mode.

Open a saved key to check its model list in the background. Reopening the same key keeps its last list visible during the check. **Fetch available models** requests up to 200 model IDs. Anthropic and Google catalogues can span up to 20 pages. Tick the models you want and choose **Add selected models**. For an unlisted model, enter its ID and choose **Add model**. The profile holds up to 24 API models. Choose a default and optional overrides for Writing, Reading and Listening. Review the destination before confirming reuse of a key at a changed URL.

Expand **Test generation** under **Models by feature** or in the assistant’s model settings. Select a saved API model or an active external model and choose the test. Each run can consume quota. The checks use synthetic input without documents, attachments or chat history.

- **Text reply** checks a random string through the Writing route.
- **Tool arguments only** checks one proposed call with an exact argument. The test supports native calls and JSON plans. It does not contact a tool server.
- **Sample grading without saving** sends an answered reading question to the grading route. It verifies the item ID, two criteria and full credit. It leaves practice records untouched.

A pass applies only to the selected test. Image support, access to a particular MCP server and model quality on other tasks still depend on the provider and configuration.

### Use an external agent over MCP

Use [website pairing](mcp-clients.md#pair-from-the-website) to get answers from an agent. To let a client retrieve a saved practice response later, [share a snapshot](mcp-clients.md#connect-and-share) with that client. To run an approved remote tool from the editor, use [External tools](#imported-extensions). These connections have separate permissions.

1. In the sidebar, open **Assistant settings → MCP server**. **External agent** and **External tools** appear together. Use **Back** or **Esc** to return to your unsent draft. You can also open **Settings → AI assistant → MCP server → External agent**. Select **Copy setup prompt** and send it privately to your agent within five minutes. Keep this tab and the agent session open. The [setup instructions](lingfern-agent.en.md) include a direct HTTP path for hosted agents. You do not need to install Lingfern or enter an API key.
2. After pairing, Lingfern automatically selects the agent and an available model. Check the connection code in the original tab before sending a request. You can switch agents or models in the sidebar. Each agent must be able to send HTTP requests, register its actual models and wait for [website tasks](mcp-clients.md#answer-website-tasks). An agent with only a native MCP connector can use [OAuth](mcp-clients.md#use-a-native-mcp-connector). If you start pairing in the assistant sidebar, you return to your draft when the client registers its models. You decide when to send it. If Lingfern cannot identify the intended agent, select it by its connection code. OAuth gives the agent no pairing code. Check the authorized client and model in Lingfern before sending a request.
3. Ask a question or request an edit. For example, “Explain this sentence” leaves the draft intact. “Change the selected sentence to the past tense” requests a scoped edit. The selected client receives the context and attachments for this request. Lingfern shows when the client claims the task, then waits for the final text or action. The same local checks, tool confirmations and undo controls apply. Private reasoning stays with the client.
4. **Disconnect** ends the one-time pairing. To pair again, select **Connect** and copy a fresh prompt. A pairing lasts up to an hour and each job up to five minutes. For a native OAuth connection, **Disconnect** pauses discovery in this tab. Revoke access in **Sharing and client permissions** on the main **Settings** page.

### Model choices

One pairing covers the sidebar and grading for both Reading and Listening. Lingfern keeps your selected model if available. Otherwise it uses the agent's default model or the first one listed. To replace separate choices, select **Use for the sidebar and Reading and Listening grading**. This sets the global default and clears the Writing, Reading and Listening overrides. It leaves saved API credentials and models intact. The agent must stay available in the same tab.

Writing, the [tree assistant](structure-tree.md) and [Today’s companion](growth.md) share the Writing model and reasoning effort in the current browser profile. A change in any of the three applies to all three. Each keeps its own conversation.

API models and external agents use the same picker. Select the model name to switch models. The **Reasoning effort** slider has one stop per level reported for the selected model. Drag the slider or use the arrow keys. If no default is reported, no stop is selected until you choose one. The reset button removes the override. A model that reports no levels has no slider. Releasing the slider saves the nearest level. The level appears beside the model name when there is space. Lingfern uses the default until you choose a level. Lingfern checks the choice again when models, credentials or catalogues change. It never sends a level the selected model no longer advertises. Open **Assistant settings → Models** to refresh the catalogue for an existing API key. Discovery sends no test prompt.

When model names match, check the key label, service or number before sending. If another tab replaces a key, reopen the key editor and check the destination again.

The lightning button for **Fast mode** appears only when the selected model reports support. If neither control is available, the picker opens the model list directly. Fast mode starts off. Switching recipients or reopening the page resets it. Enabling it can use extra quota or incur additional charges. A service can restrict speeds by account. Manual model IDs without capabilities use the default speed.

API keys are encrypted in this browser. Automatic sync, profile ZIPs and Writing backups exclude them. In [Settings → AI assistant](https://lingfern.com/settings/assistant) or the sidebar’s model settings, open **Encrypted key backup** and enter a strong, unique passphrase. Keep it separately. Lingfern cannot recover it.

- **Export encrypted keys** downloads `lingfern-api-keys.json` on this device.
- **Back up to GitHub** shows the private repository linked to the current profile. Check the destination and confirm. Lingfern uploads only the encrypted file and verifies the stored contents. This updates the same file at the repository root. Previous versions may remain in Git history. Each backup requires a separate confirmation.
- To restore a GitHub backup, download the JSON file from the repository. Enter its original passphrase and choose **Import encrypted keys**. Local exports work the same way. Import merges keys into the active profile and replaces entries with matching IDs. If new IDs would bring the total above 100 keys, the entire import is cancelled. A failed import leaves the previous keys intact.

To pause a provider, select **Edit key**, clear **Enable** and save. This stops ongoing requests in open tabs on this device, hides the key from discovery and testing, and keeps the assigned models in place. Re-enable the key to use them again. Already submitted data cannot be recalled. Encrypted key exports preserve the disabled state.

If a key is missing or unreadable, restore its encrypted backup or add a key and select a model again. Working keys remain available. You can reset a feature to **Use default model** even when its assigned key is missing.

### Reading and Listening feedback

After submitting a practice session, open **AI grading** to grade remaining open responses or select **Grade this answer** beside an answer. This requires a network connection and a configured model. The selected API provider or external agent receives the submitted answer, relevant source text or transcript, question, grading criteria, reference answer and explanation. The result shows points and a short reason for each criterion. The model can flag insufficient evidence. If the question, source, criteria and answer together exceed the grading limit, Lingfern marks that question as skipped and grades the others. The original answer and any previous score remain available. Lingfern checks the returned question IDs, criterion counts and permitted scores before saving a batch. Invalid native tool arguments can trigger one retry. An invalid batch leaves saved feedback intact. You can retry a single question or cancel a request. Saved feedback stays in local history and the profile ZIP. Built-in feedback and self-assessment remain available offline. Test mode excludes AI grading.

For a comment on one question, expand **Ask AI**, select a request, review the checked sections and choose **Send preview and ask**. The button names the recipient. The request includes the selected text and required source credits, without the rest of the lesson or earlier chat. To omit quoted evidence, uncheck the feedback section too. You can cancel, discard the reply or save it as a note. This action does not score the answer. Copy, download and manual feedback import remain available without a model.

### Choosing skills in the composer

Select **+** between the attachment and model controls to browse packs and individual skills without changing your draft. Type `/` at the start of a message or after a space to find a skill or an enabled rule. Type `@` to choose a pack. Built-in names and instructions are in English. To search a translated title, type part of it without spaces. Click a result or use the arrow keys and **Enter** or **Tab**. **Escape** closes the menu and preserves the typed text. Choosing a result leaves the surrounding message intact and waits for you to send.

To run a skill without typing a request, choose it and press **Send to provider**. The selected text must contain more than whitespace. With no selection, the assistant checks the whole document. With no selection or document text, you can still run the skill if you attach a file, include a tool result or select tools for this request. The reply follows your interface language. **Citation Audit** checks evidence in chat. **Text revision** and **Academic Language Editing** can revise the current text when sent individually with no attachment, tool result or tool selected for the request. Other skill-only requests stay in chat. A rule needs a written request. The selection clears after a successful skill-only request.

Use `@writing` for the English writing pack or `@apling` for the research pack. With a whole pack selected, the Assistant starts with the relevant guidance and can request other installed skills by name. Each selection appears as a removable label above the message. With a typed request, selections stay active for follow-ups. Clear them to return to automatic matching. The current message, including instructions and context, must fit within 100,000 UTF-16 code units. The conversation sent in one request must fit within 160,000.

### English writing skills

Six built-in skills work with the model selected in the composer. Describe the task directly. The composer can suggest a skill or show a count for multiple matches. A suggestion supplies guidance, while the request and current scope determine the permitted action. Manually selecting a feedback-only skill keeps that task in chat.

| Skill | What to ask for |
| --- | --- |
| Proofreading | Find errors in grammar, spelling, punctuation, collocation, syntax and precision. Ask why the corrections work. |
| Writing suggestions | Request specific improvements to structure, coherence, evidence, register or naturalness. |
| Text revision | Ask to polish, rephrase, expand, shorten or change the register while preserving your meaning and voice. |
| Writing guidance | Ask for brainstorming questions, an outline, paragraph goals or help developing an argument. |
| Writing assessment | Request sample-based feedback using the [CEFR written-production descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors). The feedback considers accuracy, range, coherence and communicative effectiveness. Any level estimate applies only to the sample. |
| Learning feedback | Ask for recurring patterns, brief explanations, example revisions and targeted exercises. |

Select text in the editor to focus feedback or edits on an excerpt. The composer shows the number of selected source lines and sends only that excerpt as document text. With no selection, the Assistant uses the current document if one is open. Feedback distinguishes language errors from optional stylistic choices and focuses on what you can try yourself.

**Regenerate** reuses the document and selection from the previous request. If you switch documents or edit the text, send a new request.

You can ask the Assistant to fill an empty Word page, add headings, or split and combine ordinary paragraphs. The proposal preview renders Markdown headings, emphasis, lists, links, code and tables. When the original is empty, the new text uses the full width of the preview. Open a past proposal in the conversation to read it again.

Before saving to an existing Word file, Writing checks the revised text and reopens the package in a temporary editor. If it cannot preserve the document, the original stays unchanged. For a text proposal, **Download Markdown** saves the proposed document separately. This download includes the surrounding text for a selection edit. It omits Word layout and review data. See [Word compatibility](writing-docx.md).

### Applied linguistics research skills

To check citations, type `/citation-auditor`, confirm the selection and ask “Check whether these citations support the claims.” For a response to reviewers, select `/rebuttal-assistant` and ask “Draft a point-by-point reply using these reviewer comments.” You can also describe the task directly. Check which skills appear in the composer before sending.

The pack includes the `apling` task router and twelve specialist skills for research questions, literature synthesis, paper planning, drafting a section, structural editing, academic language editing, citation auditing, methodology review, manuscript review, submission checks, reviewer responses and journal adaptation. Choose `apling` when one request spans several tasks. Select the passage you want to review and attach the relevant sources, results, reviewer comments or journal requirements.

Review and audit results appear in chat. For a change to the manuscript, select an editing skill or clear the read-only selection, then describe the intended revision. To compare options first, ask for suggestions. Citation matching, source identity and support for a claim are evaluated separately using the materials supplied. Checks that require missing evidence stay unresolved.

To compare paired abstracts, include both versions and the data note. Ask which units, groups, time points or conclusions differ. For submission checks, name the target journal and article category. Writing can include dated, partial records for *Applied Linguistics*, *Language Testing*, *System*, *现代外语* and *外语教育研究前沿*. Check unresolved items against the journal’s current instructions.

The browser uses guidance from the pack with your selected Writing model. For local Python validation, sealed proposal runs, journal corpus construction, tracked Word exports or Zotero checks, use the standalone pack in Codex. [Applied Linguistics Research Skill Pack](https://github.com/euanylin/applied-linguistics-research-skill-pack)

### Managing extensions

Open **Assistant settings → Extensions** to see installed extensions and built-in packs. Expand a pack to see its skills. Use the trash icon to remove one skill or an entire built-in pack from the current profile. **Restore** makes it available again without a download. Removed skills disappear from the composer and are excluded from automatic matches and retries. These preferences stay on this device.

Use **New** to create an extension, **Import** to select a local file or **GitHub** to enter a public repository, commit SHA and path. Review the instructions and reference files before enabling an extension. You can edit, disable or remove individual imports. Removing an import requires confirmation. Keep the source file to reinstall it.

### Imported extensions

Import Agent Skills directories packaged as ZIP, individual `SKILL.md` and rules such as `AGENTS.md`, `CLAUDE.md` or Cursor `.mdc`, or an explicitly pinned path from a public GitHub repository. Skills read metadata and textual references. Use `/` for one enabled skill or rule. A ZIP with multiple enabled skills also appears under `@` with its file name and enabled skill count. Disabled entries are excluded. Automatic matching for imported skills is optional. Imported scripts remain inert references. Plugin JSON can declare writing commands as `{"commands":[{"name":"Outline","prompt":"Propose an outline"}]}`. Commands append to the unsent draft.

To let an external client read a shared practice snapshot, follow the [MCP client guide](mcp-clients.md). Writing, structure trees, growth artwork and reading or listening grading share outbound MCP servers within a profile. Enter the approved HTTPS URL under **MCP server → External tools**. Choose **Save** to reuse it across assistants, or use it once in the sidebar without saving. Returning to the draft clears unsaved connection fields. A tool you expressly offer for the next request stays attached until you remove it or use it. In Writing you can also create an MCP entry with `{"url":"https://approved.example/mcp"}` or import a configuration with one Streamable HTTP endpoint. A Worker administrator must [allow that endpoint](../worker/identity-setup.md#writing-mcp-connections). Imported authorization headers, environment values and commands are discarded. If the service requires an access token, enter it for that connection. The saved server entry contains the URL only.

In Settings, choose **Connect** to see the tools, resources and prompts the server offers. You can use them in the assistants for writing, structure trees, companion design and grading. Lingfern reads up to 20 pages and 500 entries per category. If the session expires or a list changes while loading, Lingfern can reconnect once to read the list again. It does not repeat tool calls. Choose **Connect** to refresh the lists later. **Disconnect** ends the session and clears the temporary token.

- To work without a model, select an operation, check the arguments and choose **Run selected operation**. Inspect the result before attaching it to your next request.
- **Draft arguments with AI on the next request** sends one selected tool definition to the current model or paired agent for one additional request. Edit the proposed arguments before execution if needed.
- **Offer for the next request** lets the model choose from the checked tools. Open another server to include its tools. Up to 12 definitions fit, subject to the context limit. Each tool has its own alias. The model can propose several calls at once or request follow-up calls using earlier results. The planner uses up to three extra model rounds and six calls. A separate final request performs the page task.

Check the server address, tool and outgoing values before each run. Approve the result separately before sending it back. Calls run in order. The planner blocks repeated calls with identical arguments. In bulk grading only the first batch informs planning and all batches receive the approved reference. Regeneration and automatic repairs never rerun a tool. A cancellation stops further steps. A remote write may already have happened, so check the remote service before repeating one.

Tool metadata, files, selected skills and results are untrusted references. The registry excludes MCP tokens, session IDs and endpoints from model input. Binary content is described by type and size. Links are not fetched automatically. Large results have a marked preview or are rejected at the transport limit. A receipt shows the tool and host after an approved result is returned. It contains no arguments and clears on the next request. The adapter does not subscribe in the background or support sampling, elicitation, resource-template browsing or separate legacy HTTP+SSE connections.

### Connection problems

| Symptom | Check |
|---|---|
| No catalogue or missing model | Check the HTTPS prefix, authentication header, account access and exact model ID. A static-only deployment needs the Worker routes. |
| HTTP 401 or 403 | Check the credential or server token and its permissions. Keep secrets out of diagnostic screenshots. |
| HTTP 404 | Check the path prefix, model ID and protocol. For an expired MCP session reconnect and review the operation again. |
| HTTP 408, 429 or server error | Wait for the service to recover or the rate limit to reset. Check quota before retrying. |
| Response interrupted or too large | Check network access, shorten the request or select a smaller passage. Incomplete actions cannot commit. |
| Agent has no models | Keep the original tab open. Check HTTP access, registration, sign-in and quota in the agent. Copy a fresh invitation after expiry. An OAuth client also needs context permission. Only one job per connection can be active. |
| Tool rejected | Check the exact allowlisted URL, advertised capabilities, required arguments and result schema. Inspect remote state before retrying. |

[Tiptap Markdown](https://tiptap.dev/docs/editor/markdown) · [Agent Skills specification](https://agentskills.io/specification) · [MCP transports](https://modelcontextprotocol.io/specification/latest/basic/transports) · [Pandoc manual](https://pandoc.org/MANUAL.html)
