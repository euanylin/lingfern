---
name: citation-auditor
description: Audit in-text citations, BibTeX reference identity, and claim support in Chinese or English research manuscripts using local sources and available publication records. Use when references or evidence need verification, keeping citation matching separate from source existence and actual support.
---

# Citation and evidence audit

Read the [workflow](https://github.com/euanylin/applied-linguistics-research-skill-pack/blob/578c2c74ece463a99575aa89ad6c3d2e68d8845c/references/workflow.md) and [protocol](../../references/protocol.md) first. Produce a report by default; do not revise the manuscript or invent references.

Use the task ID `citation-auditor` in the run context for a citation-led audit. Describe a narrower request, such as matching keys only, in the checked scope.

A general citation audit covers matching, identity and support with the evidence available. For supplied PDF, Markdown or TXT evidence, use the [local source workflow](https://github.com/euanylin/applied-linguistics-research-skill-pack/blob/578c2c74ece463a99575aa89ad6c3d2e68d8845c/references/workflow.md#local-sources-for-a-claim-audit) to bind the quoted passage to the run. Split compound claims when their support differs, for example an immediate performance difference and its persistence at follow-up. A request explicitly limited to matching or formatting stays within that layer.

1. Compare in-text citations against BibTeX/the reference list, locating missing entries, duplicates, and author/year mismatches separately. Optionally run `python3 <pack-root>/scripts/citation_check.py --input <manuscript> --bib <bibliography>`. The script matches explicit Pandoc citekeys only; check printed author–year citations directly against the entries. Match Chinese full names and Latin-script names as printed, accounting for punctuation and year suffixes. For translations or transliterations, require evidence of the correspondence and preserve the source spelling. Do not automatically delete uncited entries. Repeated citations to one source are not duplicate bibliography entries.
2. For sources the user requests to verify, consult DOI or stable publication records and check authors, title, year, and available corrections/retractions. With no network or no located record, retain `unverified`; do not call a source fabricated. A user-supplied full text does not independently establish publication identity.
3. Locate substantive claims in source paragraphs, pages, or tables actually read. Consider participants/objects, design, measures, and conditions when assigning `supports/partial/unsupported/contradicts/unverified`. Judge distinct constructs separately. A related construct such as comprehensibility supplies no partial support for an asserted preference. When the available excerpt covers a different construct and the relevant text is unavailable, record `unverified` in the ledger. Explain what the excerpt supports and what would be needed to judge the actual claim. Abstracts support only what they explicitly report; metadata cannot support research findings. Record an excerpt as `excerpt`, not `full_text`.
4. Distinguish `evidence` from `exemplar`. Manuscript Methods/Results may support an interpretation but do not constitute recalculated data. Use `unsupported` when sufficient content was read but does not support the claim, `unverified` when necessary content is missing, and `contradicts` for evidence against the claim.

Distinguish specific original and proposed claims in the ledger. Recheck changed claims instead of inheriting their earlier support status. Report the verified scope, established discrepancies, and information gaps. Citation matching does not establish evidential support. State coverage when only some sources were audited.

For requested Word proposals or selected Zotero items, use the [Word and Zotero procedure](https://github.com/euanylin/applied-linguistics-research-skill-pack/blob/578c2c74ece463a99575aa89ad6c3d2e68d8845c/references/word-and-zotero.md).

Use the screening result's `mentions` to locate bracketed and narrative citekeys by line and column. In linguistic examples, distinguish a numbered example label from a bibliographic citation. Check grouped author–year citations one work at a time, pairing each printed author with that work's year.

In a BibLaTeX export, `xdata_keys` lists records that supply shared fields to works such as books and chapters. If a manuscript key occurs only there, flag the missing citable work and ask the author to identify it before proposing a replacement. Retain the shared record for works that inherit its fields.

For a model-only audit, record `reviewer_type: model` in the audit. Name Codex as the reader in the report and any supplementary notes, for example, “Codex checked each mention against the original.” Before sealing, read back these artifacts and replace wording that describes model work as manual or human, including translated wording. Attribute a human check only when a person actually performed it. List uncited entries for author review. Mark them as a failed requirement only when the user or a verified applicable submission rule requires every entry to be cited.
