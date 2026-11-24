# Current development handoff

Updated 2026-11-24. [Implementation status](IMPLEMENTATION_STATUS.md) lists the features and their source files. [Issues](Issues.md) records open observations and evidence limits.

## Current work and publication

The November 24 all-topic Colab run adds 5,627 reading passages and 138 listening clips across all 18 topics. The local catalogue now contains 406 topic ZIPs. Every new item passed local question generation. The browser verified installed offline reading in Test and listening playback, seeking and answer recovery in Practice. Returning profiles with only older listening packs still encountered zero new clips in the default sample. [All-topic execution and acceptance](docs/history/2026-11-24-corpus-bulk-all-topics.md)

The all-topic resource release uses version **0.2.4**. Its local publication and acceptance receipts are in `private/verification/release-corpus-20261124/`. The production baseline for this release was **0.2.3**, accepted at 100% on 2026-11-22 with the syntax-tree parser, editor and maintenance updates.

| Recorded state | Worker version | Deployment | GitHub main |
|---|---|---|---|
| Accepted at 100% | `bc45df20-df9e-4576-85a4-2de9db820e5c` | `87d6390d-5b87-474d-bb1a-4242215c2d5f` | `783a56eebf4d6ca7e15c69c82de81cafae6e86b5` |
| Previous Worker at 100% | `823ba4aa-a00f-446a-9c9c-c4a9da4b0050` | `b946e54c-4f62-465e-a507-54a29bc7cd61` | `9ee1567980b25bb6297f612987c04367949ce590` |

The release verified 1,240 assets, public routes, key editor actions, wide-tree PDF export, and synthetic upgrade and offline recovery from 0.2.2. GitHub verified the same source tree and exact branch-protection restoration with zero CI runs. The accepted source manifest is `213d9843405c89ea96c0d7aa18c48f29e888655cf976e690a1fc846a4ba3a91a`.

## Operations

Use the [workflow](AGENT_WORKFLOW.md) for local checks, preview and authorized release. Earlier launch, provider, device and network acceptance is indexed in the [release runbook](docs/release-runbook.md#acceptance-boundaries). The dated zone settings (`docs/history/2026-11-01-cloudflare-settings.md`) and www redirect (`docs/history/2026-11-01-www-redirect.md`) records retain the configuration evidence.
