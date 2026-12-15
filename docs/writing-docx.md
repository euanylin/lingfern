# Word document compatibility

Writing uses a paginated editor for supported DOCX files and stores the Markdown projection used for text search, text exports and AI context. The saved Word package remains the source for Word layout and review data. [Writing guide](writing.md)

## Editing and export

| Content | Behaviour |
| --- | --- |
| Unchanged DOCX | Save as Word downloads the original bytes. |
| Editable DOCX | The paginated editor saves the current Word package. It supports paragraph and character formatting, page setup, tables, images and links. |
| Assistant text edits | Writing can fill blank pages, revise text, split or merge ordinary paragraphs, and insert headings, lists, links and simple tables. It retains the original package for recovery. Unchanged sections, headers, footers and media stay in the file. |
| Assistant limits | Protected documents, fields, revisions, ambiguous formatting boundaries and changes inside complex objects can prevent safe write-back. Writing checks the package before saving an assistant edit. If safe write-back fails, the original stays in place. Review the proposed text or download it as Markdown. |
| Charts | Writing creates common chart types with an embedded worksheet. Reopen the chart panel to edit the series, titles, legend or colours. External workbooks and complex imported charts have limited editing support. |
| Review and layout | The native editor retains untouched package parts and checks parts it writes. Document protection, unsupported edits and review markup can restrict write-back. |
| Read-only preview | If the editor cannot verify a conversion, the saved source stays unchanged. Retry opening it or download the Markdown text. Portable JSON retains any saved Word packages. |
| Other formats | HTML, RTF, ODT, DOC and print/PDF apply supported font and size choices. Available fonts and glyphs affect rendering. Markdown and plain text carry text without font or page layout. Use DOCX to preserve editable charts, review markup and complex layouts. |

Choose **Save as → Word (.docx) → Save** and retain the source file. Reopen the export in the receiving application. Compare page breaks, headers and footers, section orientation, fields, tracked changes and chart labels with the source. Verify the print layout with the intended fonts installed.

## Local storage and validation

Word files must fit within 24,000,000 compressed bytes and 32,000,000 expanded bytes. Checkpoints and Writing or profile backups can include both packages. Use single-document JSON or DOCX exports when a large workspace reaches its backup limit.

Opening, editing and exporting a document is local. An attached document or selected passage may leave the browser only through an explicit AI, tool, sharing or sync action. Use the [backup and sync guidance](writing.md#github-sync) before moving data between devices.
