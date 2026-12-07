# Word document compatibility

Writing uses a paginated editor for supported DOCX files and stores the Markdown projection used for text search, text exports and AI context. The saved Word package remains the source for Word layout and review data. [Writing guide](writing.md)

## Editing and export

| Content | Behaviour |
| --- | --- |
| Unchanged DOCX | Save as Word downloads the original bytes. |
| Editable DOCX | The paginated editor saves the current Word package. It supports paragraph and character formatting, page setup, tables, images and links. |
| Charts | Writing creates common chart types with an embedded worksheet. Reopen the chart panel to edit the series, titles, legend or colours. External workbooks and complex imported charts have limited editing support. |
| Review and layout | Original sections, fields, relationships and review parts can be retained in the package. Document protection, unsupported edits and review markup can restrict write-back. Check complex layouts in the target Word application. |
| Draft fallback | Text-only edits can be applied to supported passages in the original package. Save as Word reports an error when it cannot verify the requested changes. Other formats can export the draft text. |
| Other formats | HTML, RTF, ODT, DOC and print/PDF apply supported font and size choices. Available fonts and glyphs affect rendering. Markdown and plain text carry text without font or page layout. Use DOCX to preserve editable charts, review markup and complex layouts. |

Choose **Save as → Word (.docx) → Save**. Keep the source file when exchanging documents that contain protected content, fields, tracked edits or embedded objects. Compare the exported file in the application that will open it.

Before sharing a file, reopen the exported DOCX in the receiving application. Compare page breaks, headers and footers, section orientation, fields, tracked changes and chart labels with the source. Verify the final print layout with the intended fonts installed. A matching text preview alone cannot establish layout fidelity.

## Local storage and validation

The document row stores its body and revision together. A paginated save retains the original import when available. Word files must fit within 24,000,000 compressed bytes and 32,000,000 expanded bytes. Checkpoints and Writing or profile backups can include both packages. Use single-document JSON or DOCX exports when a large workspace reaches its backup limit.

Opening, editing and exporting a document is local. An attached document or selected passage may leave the browser only through an explicit AI, tool, sharing or sync action. Use the [backup and sync guidance](writing.md#github-sync) before moving data between devices.

The [Word browser tests](../tests/browser/writing-formats.spec.ts) exercise package relationships, document content and layout properties. Use representative files and the receiving application for document-specific acceptance.
