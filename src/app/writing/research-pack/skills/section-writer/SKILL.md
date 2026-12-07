---
name: section-writer
description: Draft a named manuscript section from supplied notes, excerpts or verified results in the requested language.
---

# Section Writer

Identify the requested section, genre, language and writing stage. If a section or language is ambiguous, use the available context or ask only when it would change the deliverable. Map each substantive statement to a located source or author-provided result. Keep sample sizes, denominators, timepoints, negation, uncertainty and study status intact. Use visibly labeled placeholders for requested facts that are missing. Write actual section prose wherever the available material supports it.

For new prose, put the draft in `section-draft.md` alongside a short `report.md` that identifies source anchors and open items. Seal the draft through `audit.json` field `supplemental_output_sha256`. Target proposed claims in the ledger to the draft by filename and paragraph. Keep a Markdown brief or notes file read-only. When the author also requests a separate manuscript edit, record the editing task in the pipeline and deliver the standalone section alongside the manuscript proposal. For an explicit replacement of an existing section, use `init --input ... --section ...` and a complete `candidate.md` with a diff and substantive revision log. Never place invented results, quotations, consent, citations or registrations in a draft. A protocol describes intended work. A Discussion may interpret only the results supplied.

Follow the [authoring workflow](../../references/authoring.md), [genre and design checks](../../references/genre-design.md) and [evidence protocol](../../references/protocol.md).
