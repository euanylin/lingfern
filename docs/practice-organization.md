# Material-based reading and listening practice

This document describes current generation, persistence and workspace behavior. User steps are in [README](../README.md#readme-contents); layout rules are in [Interface_Design.md](../Interface_Design.md). Current release status belongs to [the handoff](../DEVELOPMENT_HANDOFF.md).

## Generation and source limits

`src/core/practiceOrganization.ts` saves eligible ordinary practice as an `organization: material-v1` snapshot. `asTestLesson` reuses its materials, questions and scoring. Existing lessons and strict independent checks retain their saved organization and restrictions.

Organization follows existing rights, exclusions, holds, source eligibility, history, seed, two-root and focus selection. Stable source-coordinate question IDs and final schema validation preserve exact evidence. Additional candidates use existing reviewed completion, choice, evidence, date-table and sequencing rules; unsupported inference templates are not invented.

`src/shared/practiceQuantity.ts` owns the current quantity bands and listening spacing. Counts are **answer points**, including gaps, rows and matching pairs, rather than question groups. Reading budgets derive from usable word count; listening budgets derive from actual recording duration. Session limits are 12 reading or 20 listening answer points. Selection distributes usable points, avoids repeated evidence, respects requested types and keeps whole groups intact. Unsupported types, sparse evidence, complexity, timing or the session budget can reduce the result; the snapshot's quantity report records those reasons. These are effort heuristics, not calibrated CEFR or examination scores.

Listening reuses installed, qualified audio and its exact hashes/duration. Matching clip transcripts and retained segments supply alignment when available. Other sentence ranges use bounded proportional estimates explicitly labelled `audioTiming: estimated`, with extra spacing allowance; they are not word-level timestamps. Overlapping groups, missing slot timing and insufficient response spacing are rejected. Aligned multi-gap extracts require valid source/audio segment bounds and reconstruct their source text when answers are substituted. No new recordings, padding or time-stretching are introduced to fill a question target.

## Answers, scoring and recovery

`gap-fill` stores source-preserving `{{g1}}` markers, stable gap IDs, accepted forms, word limits and exact text evidence with optional audio bounds. Validation checks marker uniqueness, reconstruction, answer/source references and bounded timing. Other question types retain their schemas and scoring rules. `scoreParts` reports individual gap/row/pair results; original whole-group correctness remains available to record consumers. Open responses are unscored. Feedback distinguishes question groups, blanks and answer points without converting them to proficiency scores.

`Session.workspace` stores per-question drafts, selection, skipped open responses and material-level assistance. Shared operations in `src/data/db.ts` validate question ownership and references. Queued writes and per-question revisions prevent late saves from replacing newer input. Navigation does not submit an answer; skipping retains drafts without creating a scored attempt. The final transaction validates responses and required listening exposure, writes deterministic attempts and local sync events, then marks completion. Failed writes retain recoverable drafts and retries do not duplicate records. Remote synchronization cannot roll back that local transaction.

Backup/import validates workspace shape and references and retains old snapshots. Record deletion removes associated drafts and annotations. Legacy sequential data APIs reject material-workspace sessions to prevent partial completion; their remaining compatibility and strict-check guards must not be removed as unused UI code.

## Shared responsive interaction

`src/app/Learning.tsx` opens `src/app/MaterialWorkspace.tsx` after the session ownership and strict-check entry guards. `QuestionInputs.tsx` reuses the shared controls. See the [learning workspace specification](../Interface_Design.md#5-learning-session) for breakpoints, reading-sheet behavior and keyboard access.

Numbered navigation locates a question. Selecting its answer area activates editing. Navigation preserves saved material position and the current recording's audio element. Playback requirements follow the saved session mode.

The [mode contract](../Product_Plan.md#34-generated-test-and-retained-independent-checks) governs assistance, feedback and recovery. Practice offers eligible guidance and supports post-completion self-assessment and AI handoff where available.

## Verification references

Use the [agent workflow](../AGENT_WORKFLOW.md) to select regressions for organization, quantity, scoring, persistence or interaction. The local `docs/history/2026-11-01-full-local-audit.md` records the environment and scope of the earlier full audit.
