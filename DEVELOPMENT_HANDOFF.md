# Development handoff

Updated December 3, 2026. For feature ownership and supported data formats, see [implementation status](IMPLEMENTATION_STATUS.md). For outstanding work and acceptance criteria, see [open issues](Issues.md#open-issues).

<a id="last-recorded-production-release"></a>

## Production publication records

The December 4 selection release uses application version 0.2.6. Ordinary traffic is 100% on the new Worker. Receipts are `accepted.json` and `github-accepted.json` under `private/verification/release-20261203-selection/`. The earlier December 3 receipts are under `private/verification/release-20261203-same-version/`. The December 2 receipts are under `private/verification/release-20261202-same-version/`.

| December 4, 2026 | Accepted value |
|---|---|
| Application and traffic | 0.2.6 at 100% |
| Cloudflare Worker | `f82004c8-d4ef-4b36-9229-949899173ad5` |
| Deployment | `3fd6569b-7b32-4b08-8267-dfa6f0a28a68` |
| Previous Worker | `0ea75e40-21f2-474a-ba50-d3d844158018` |
| GitHub main | `4e8530d3bea2ebf7593bee6b134e66056405d1c8` |

The live receipt matched 1,380 built assets. The GitHub receipt matched 2,248 source files, restored branch protection, and recorded zero Actions runs. Production Today showed 今日, with navigation and the Practice heading unselectable and the daily quote selectable. The December 3 receipt verified the same asset count under `private/verification/release-20261203-same-version/`. Earlier deployments and dated checks are in the [history index](docs/history/README.md#release-records).

## December 2 local code audit

Changes reviewed for the December 2 publication cover practice recovery and scoring, dictionary bookmarks, repository confirmations and package updates. Backup, tree and feedback exports share one download path. [Reproductions and tests](Issues.md#december-2-repository-audit) · [Profile ZIP compatibility](IMPLEMENTATION_STATUS.md#data-compatibility)

Node 24.19.0 passed lint, the production build, 100 Node and 2,561 Vitest portable tests, and 32 Node and 197 Vitest source-evidence tests. The read-only source check reproduced 406 topic packages. Chrome passed eight interaction and eight offline cases and retained saved work across the upgrade. Local Worker routes, sync and five-minute MCP expiry passed. The 8787 preview rendered 今日 and served the compiled Service Worker byte for byte. The audit evidence is in `private/verification/code-audit-20261202/`.

## December 3 issue fixes

Listening downloads now draw by topic when local material is insufficient and no topic preference applies. Ordinary listening tries unfamiliar installed works before repeating a work. Two source holds discovered in the sample apply to new starts. The full-lock npm audit reports zero after the Terser and ws updates. [Selection measurements](Issues.md#december-3-listening-selection) · [Dependency and production PageSpeed follow-up](Issues.md#open-issues)

The follow-up adds two VOA listening ZIPs, enforces the same scored operation in both materials, and excludes two more contextually unsuitable excerpts from new sessions. The tree editor now measures its initial zoom label and handles passive quotation attribution. [Recordings and 5,328-start comparison](Issues.md#december-3-recordings-and-pairing) · [Tree comparisons](Issues.md#december-3-syntax-tree)

Both new recordings passed Practice and Test in Chrome 158 from Today, starting online and starting offline after installation. All eight cases played the expected audio bytes, sought and restored a saved answer offline. The tree passed the 412 px and 1,440 px fit checks and the offline quotation check. The local 8787 preview serves the compiled Service Worker and renders 今日. Receipts are under `private/verification/voa-topic-packs-20261203/` and `private/verification/issue-followup-20261203/`.

Refreshing the app restores page content, saved selections and scroll position. The reference tools, onboarding, Settings and saved work were checked at desktop and narrow widths. Practice, Test and completed results were also checked offline using synthetic records. [Refresh comparisons and regressions](Issues.md#refreshing-tools-onboarding-and-saved-work)

## Continuing work

The published source includes the documentation review and repairs to the [tree export picker](Issues.md#tree-export-format-picker), [other menus, foldouts and the reading sheet](Issues.md#menus-and-foldouts). The handoff identifiers above were recorded after that commit. See the [workflow](AGENT_WORKFLOW.md) for test selection and the [release runbook](docs/release-runbook.md#authorization-and-order) for future authorized publication.
