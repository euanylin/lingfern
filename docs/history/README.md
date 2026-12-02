# Historical decisions and verification

Use the [handoff](../../DEVELOPMENT_HANDOFF.md) for recorded production state and local work, the [implementation map](../../IMPLEMENTATION_STATUS.md) for current behavior, and [issues](../../Issues.md) for open observations. [Requirements](../../AGENTS.md) and the [workflow](../../AGENT_WORKFLOW.md) govern new work.

Only this index ships in the public source export. Paths listed as local evidence refer to dated records retained in the workspace. Test results, open items and approvals apply to their recorded date and scope. Historical snapshot names describe the original runs. For available recovery points, consult the complete manifests described in the [backup guide](../project-backups.md).

## Release records

| Recorded period | Where to find the evidence |
|---|---|
| December 1, 0.2.6 | `private/verification/release-github-review-20261201/` holds the accepted deployment and identical-source GitHub receipts. The [handoff](../../DEVELOPMENT_HANDOFF.md#last-recorded-production-release) identifies the latest recorded release. |
| November 29–December 1, 0.2.5 | `2026-12-01-maintenance.md` lists both December 1 updates, the earlier deployments and the corresponding local receipts. |
| November 24, 0.2.4 | See the all-topic expansion receipt under [corpus and teaching](#corpus-and-teaching). |
| November 10–11, 0.1.168–0.1.170 | `2026-11-10-acceptance-fixes.md`, `2026-11-10-release-0.1.168.md`, `2026-11-10-release-0.1.169.md`, `2026-11-11-release-0.1.170.md` record exact checks for loading, routes, SEO and upgrades. |
| November 1–2, 0.1.156–0.1.160 | `2026-11-01-history-empty-details.md`, `2026-11-01-maintenance-review.md`, `2026-11-01-foldout-feedback.md`, `2026-11-02-ipa-vowel-feedback.md`, `2026-11-02-release-0.1.159.md`, `2026-11-02-full-local-audit.md`, `2026-11-02-about-documents.md`, `2026-11-02-ipa-mobile.md`, `2026-11-02-related-feedback.md` and `2026-11-02-comprehensive-audit.md`. |

## Tree and appearance records

- November 30 integrated parser review: `2026-11-30-tree-system-audit.md`, including lexical evidence, clause boundaries, projection, installed model alignment and remaining limits.
- November 18–30 parser and editor issue evidence: `2026-11-30-maintenance-issue-records.md` preserves exact issue IDs, regressions and prior benchmark scopes. November 22 model and rule comparisons have separate `2026-11-22-tree-*.md` records.
- November 18 credits, layout and analysis: `2026-11-18-documentation-and-credits.md`, `2026-11-18-arabic-layout.md`, `2026-11-18-tree-editor-and-appearance-review.md`, `2026-11-18-tree-parser-cleanup.md`, `2026-11-18-tree-generation-audit.md` and `2026-11-18-tree-neural-browser-port.md`.
- November 15–17 tree semantics and editing: `2026-11-15-tree-movement-routing.md`, `2026-11-16-tree-boundary-polish.md`, `2026-11-17-tree-code-cleanup.md`, `2026-11-17-tree-theme-audit.md`, `2026-11-17-tree-form-semantics.md`, `2026-11-17-tree-adjunct-ccg.md`, `2026-11-17-tree-clause-frames.md`, `2026-11-17-tree-movement-mode.md`, `2026-11-17-tree-symbol-touch.md`, `2026-11-17-tree-autosave.md`, `2026-11-17-tree-clear-example.md` and `2026-11-17-tree-preset-review.md`.
- November 17 appearance and picker: `2026-11-17-theme-palettes.md`, `2026-11-17-basic-palette-rebuild.md` and `2026-11-17-tree-picker-review.md`.

## Corpus and teaching

- November 24 all-topic expansion: `2026-11-24-corpus-bulk-all-topics.md` records the source counts, Colab execution, installed acceptance and returning-profile sample. The November 23 priority plan and the November 24 execution and follow-up retain the earlier selection and exposure criteria separately.
- October 17 integrated teaching delivery: `2026-10-17-teaching-resource-delivery.md`. Use the [teaching matrix](../teaching-coverage-matrix.md) to locate objective-level evidence.
- October 25 locale review: `2026-10-25-locale-review.md`. Current package maintenance is described in the [language guide](../../src/locales/README.md).

## Authorization, release and security

- November 1 local-first policy, disabled hosted workflows, DNS zone settings and `www` redirect: `2026-11-01-local-first-release-policy.md`, `2026-11-01-disabled-github-workflows.md`, `2026-11-01-cloudflare-settings.md` and `2026-11-01-www-redirect.md`. Use the [current release runbook](../release-runbook.md) for execution.
- First public launch and acceptance: `2026-10-26-first-public-launch.md`, `2026-10-21-release-gates.md`, `2026-10-22-real-two-device-sync.md`, `2026-10-23-release-completion.md` and `2026-10-25-mcp-refresh.md`.
- Incident and compatibility evidence: `2026-10-25-static-assets-guard.md`, `2026-10-31-github-update-process.md`, `2026-11-01-full-local-audit.md` and `2026-10-24-bookmark-simplification.md`.

## Maintenance records

- December 2 unpublished code audit and local regression evidence are in the [current handoff](../../DEVELOPMENT_HANDOFF.md#december-2-local-code-audit) and [issue tracker](../../Issues.md#december-2-repository-audit).
- November 30–December 1 package, sync, update, interface and tree fixes, release identifiers and test evidence are collected in `2026-12-01-maintenance.md`. The [issue tracker groups the public regression tests by topic](../../Issues.md#november-30december-1-regressions).
- Earlier issue IDs and their regression evidence are in `2026-11-30-maintenance-issue-records.md`.

## Implementation and recovery references

- Recent maintenance: `2026-11-22-project-maintenance.md`, `2026-11-11-recent-changes-review.md` and `2026-11-10-coverage-review.md`.
- Reference controls and learning layout: `2026-10-17-material-workspace.md`, `2026-10-17-task-detail-pointer.md`, `2026-10-21-page-bottom-spacing.md`, `2026-10-17-reference-ui.md` and `2026-10-19-service-cards.md`.
- Platform and performance: `2026-11-01-trackpad-recording.md`, `2026-10-31-native-scrollbar-interaction.md`, `2026-10-31-safari-compatibility.md`, `2026-10-31-sync-review.md` and `2026-10-31-practical-performance.md`.
- Storage and recovery: `2026-10-28-local-storage-cleanup.md` and `2026-10-17-verification-storage.md`. These receipts cover prior recovery structures and exclusions.

Other dated source, teaching, licensing and incident records remain searchable by date and topic in the local archive.
