# Word document compatibility

Use **Files → Open** or drag a Word document into [Writing](writing.md). The paginated editor reads the Word package directly. Search and text exports use a local Markdown copy that can include notes. Filtering the text for the Assistant leaves both copies unchanged. Writing won’t send a selection that overlaps hidden text or cannot be matched to the body.

## Editing and export

Use **Insert → Image**, drop a picture on a page or paste it at the cursor. Writing embeds PNG, JPEG, GIF, WebP, BMP and static SVG files in their original formats. For a structure tree, choose **SVG** in the tree export dialog. SVG files must be self-contained and no larger than 2 MiB. Scripts, animation and external resources are unsupported.

Choose **DOCX** to retain the original media. Use a reader with native support for the embedded format. Older readers may not display SVG or WebP. **Print / Save as PDF** uses the browser’s print renderer.

HTML, RTF and ODT exports convert BMP and static SVG pictures to PNG and may reduce their size.

| Content | Behaviour |
| --- | --- |
| Unchanged DOCX | Save as Word downloads the original bytes. |
| Strict Open XML | Writing maps supported Strict namespaces to Transitional Open XML in the working copy. The first edit retains the original package for recovery. |
| Word (.doc) | The browser converts supported binary files to DOCX. It can carry over formatted text, tables, sections, headers, footers and inline pictures. Keep the original DOC separately. Complex fields, drawing objects, review history and page layout can change. Encrypted or write-protected files may fail to import. |
| Editable DOCX | The paginated editor saves the current Word package. It supports paragraph and character formatting, page setup, tables, images and links. |
| Pictures | Large images can be omitted from the Markdown copy. Embedded pictures stay in the DOCX. Opening the file does not download linked pictures. |
| Text extraction | If HTML conversion fails but the Word engine can read the document, Writing uses accepted body text for search and Markdown export. This fallback omits formatting, headers, footers and notes. Any damage in the source, such as a missing footnote part, can still prevent another application from opening the export. Use **Edit a copy of the text** to make a fresh DOCX from the recovered text. |
| Assistant text edits | Writing can fill blank pages, revise text, split or merge ordinary paragraphs, and insert headings, lists, links and simple tables. It retains the original package for recovery. Unchanged sections, headers, footers and media stay in the file. |
| Selected text | If the Assistant can locate the selection precisely, it can edit link text, text beside a picture or a passage spanning several styles. It leaves the passage unchanged if the selection includes a picture or its alt text, or if the font or size to keep is unclear. |
| Assistant formatting | The Assistant can format headings, paragraphs and phrases separately. It can change font, size, emphasis, color, highlighting, subscript or superscript, alignment, direction, spacing, indents and pagination. Page setup requires a single section and no selection. |
| Word text outside the body | Open the file in Writing, clear the selection and name the header, footer, footnote, endnote or comment in your request. Distinguish “the document header” from “the table header” in your request. The Assistant can receive safely located plain text and replace a phrase that occurs once in a paragraph if the formatting is clear. Hidden text, fields and revision history are excluded. |
| Assistant limits | Protected documents, fields, revisions, ambiguous formatting boundaries and changes inside complex objects can prevent safe write-back. Writing checks the package before saving an assistant edit. If safe write-back fails, the original stays in place. Review the proposed text or download it as Markdown. |
| Charts | Writing creates common chart types with an embedded worksheet. Reopen the chart panel to edit the series, titles, legend or colours. External workbooks and complex imported charts have limited editing support. |
| Review and layout | Protected DOCX files and documents with Track Changes enabled open for reading with pagination and zoom when the renderer supports them. To edit, change the restrictions in the authoring application if you have permission. |
| Recovery | If the editor fails to load, try again. Save any unsent text before choosing **Reload page**. In the read-only preview you can download the saved DOCX and Markdown separately. **Edit a copy of the text**, when available, creates a separate document from the extracted text. Layout and review data stay in the original. |
| Other formats | HTML, RTF, ODT, DOC and print/PDF apply supported font and size choices. Available fonts and glyphs affect rendering. Markdown and plain text carry text without font or page layout. Use DOCX to preserve editable charts, review markup and complex layouts. |

Choose **Save as → Word (.docx) → Save** and retain the source file. Reopen the export in the receiving application. Compare page breaks, headers and footers, section orientation, fields, tracked changes and chart labels with the source. Verify the print layout with the intended fonts installed.

## Local storage and validation

**Save** commits the current draft in this browser. **Save as** creates a separate file. To move an editable Word document, export DOCX. To keep the saved document together with its original package when available, use single-document JSON. To retain local checkpoints as well, use a [Writing or profile backup](writing.md#storage-and-exchange).

The [sync limit](writing.md#github-sync) applies to the encoded revision, including Word packages and embedded images. A document can open and save locally even if that revision exceeds 220,000 UTF-8 bytes. Keep an exported copy when the editor reports a local-only revision.

Word files must fit within 24,000,000 bytes. A DOCX package can contain up to 350 entries and expand to 32,000,000 bytes. Checkpoints and Writing or profile backups can include both the original and edited packages. Use single-document JSON or DOCX exports when a large workspace reaches its backup limit.

Writing compares [EigenPal’s OOXML trees](https://github.com/eigenpal/docx-editor) before editing. Equivalent namespace lists and run property order can differ across applications. The editor checks text, formatting and structure, and copies untouched package parts from the source. Binary DOC import uses [documents.js](https://github.com/ExaDev/documents.js).

Opening and editing a file works locally. With automatic sync enabled, eligible revisions can upload after a save. Check the selected text, attachments and destination before sending a request to an assistant or external tool.
