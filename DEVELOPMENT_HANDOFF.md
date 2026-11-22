# Current development handoff

Updated 2026-11-22. [Implementation status](IMPLEMENTATION_STATUS.md) lists the features and their source files. [Issues](Issues.md) records open observations and evidence limits.

## Current work and publication

The latest recorded production acceptance was 0.2.2 on 2026-11-20. It includes update recovery and bounded parallel precaching. The final receipts in `private/verification/release-0.2.2-update-reliability-20261120-final/` identify the accepted deployment and its immediate predecessor.

| Recorded state | Worker version | Deployment | GitHub main |
|---|---|---|---|
| Accepted at 100% | `823ba4aa-a00f-446a-9c9c-c4a9da4b0050` | `5d3ed449-01fe-42da-a034-39ea8121808a` | `9ee1567980b25bb6297f612987c04367949ce590` |
| Preceding deployment | `0d360537-a5cf-419e-849c-364ff8629672` | `67e0c4c7-bd0f-4e6c-b248-d6e39f9f8294` | `b7764e543663f8dd077c40289b52a14a1a964588` |

The accepted source manifest is `184506a6d303f0a3807e33ebbfae894cd6c485efd100d72a639a12858651a8d0`. GitHub verified 2,046 source files and exact branch-protection restoration with zero CI runs. Use the release journal to identify the correct recovery target for any future operation.

## Local changes since that release

- The syntax-tree editor displays movement with matching subscripts and highlights paired indices on the canvas. The November 22 evaluations cover built-in parsing, model-backed phrase structure, dependencies, fallback and remaining errors. See the [parser evidence and limitations](Issues.md#syntax-analysis-boundaries) and [editor interaction review](Issues.md#syntax-tree-editor-interactions).
- Project maintenance corrected wide-tree PDF export, refreshed reading-resource validation, backup argument handling and release utility startup in paths containing spaces. The maintenance record (`docs/history/2026-11-22-project-maintenance.md`) gives the checks and cleanup scope.

## Operations

Use the [workflow](AGENT_WORKFLOW.md) for local checks, preview and authorized release. Earlier launch, provider, device and network acceptance is indexed in the [release runbook](docs/release-runbook.md#acceptance-boundaries). The dated zone settings (`docs/history/2026-11-01-cloudflare-settings.md`) and www redirect (`docs/history/2026-11-01-www-redirect.md`) records retain the configuration evidence.
