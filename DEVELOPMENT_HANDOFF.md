# Development handoff

Updated December 3, 2026. For feature ownership and supported data formats, see [implementation status](IMPLEMENTATION_STATUS.md). For outstanding work and acceptance criteria, see [open issues](Issues.md#open-issues).

<a id="last-recorded-production-release"></a>

## Production publication records

The December 3 release uses application version 0.2.6. Its Cloudflare and GitHub receipts are `accepted.json` and `github-accepted.json` under `private/verification/release-20261203-same-version/`. Each receipt is written after its corresponding verification succeeds. The December 2 receipts are under `private/verification/release-20261202-same-version/`.

| December 1, 2026 | Accepted value |
|---|---|
| Application and traffic | 0.2.6 at 100% |
| Cloudflare Worker | `2e146b20-3c0e-40e4-9f55-bb336a3efefb` |
| Deployment | `3dadc246-0838-43ec-871c-83300a2032ae` |
| GitHub main | `fb264e1ff87730d4c0499c9ca39cb80097230093` |

The deployment receipt verified 1,378 built assets. The GitHub receipt matched 2,244 source files and recorded restored branch protection and zero Actions runs. Both receipts are in `private/verification/release-github-review-20261201/` as `accepted.json` and `github-accepted.json`. Earlier deployments and dated checks are in the [history index](docs/history/README.md#release-records).

## December 2 local code audit

Changes reviewed for the December 2 publication cover practice recovery and scoring, dictionary bookmarks, repository confirmations and package updates. Backup, tree and feedback exports share one download path. [Reproductions and tests](Issues.md#december-2-repository-audit) · [Profile ZIP compatibility](IMPLEMENTATION_STATUS.md#data-compatibility)

Node 24.19.0 passed lint, the production build, 100 Node and 2,561 Vitest portable tests, and 32 Node and 197 Vitest source-evidence tests. The read-only source check reproduced 406 topic packages. Chrome passed eight interaction and eight offline cases and retained saved work across the upgrade. Local Worker routes, sync and five-minute MCP expiry passed. The 8787 preview rendered 今日 and served the compiled Service Worker byte for byte. The audit evidence is in `private/verification/code-audit-20261202/`.

## December 3 issue fixes

Listening downloads now draw by topic when local material is insufficient and no topic preference applies. Ordinary listening tries unfamiliar installed works before repeating a work. Two source holds discovered in the sample apply to new starts. The full-lock npm audit reports zero after the Terser and ws updates. [Selection measurements](Issues.md#december-3-listening-selection) · [Dependency and production PageSpeed follow-up](Issues.md#open-issues)

The follow-up adds two VOA listening ZIPs, enforces the same scored operation in both materials, and excludes two more contextually unsuitable excerpts from new sessions. The tree editor now measures its initial zoom label and handles passive quotation attribution. [Recordings and 5,328-start comparison](Issues.md#december-3-recordings-and-pairing) · [Tree comparisons](Issues.md#december-3-syntax-tree)

Both new recordings passed Practice and Test in Chrome 158 from Today, starting online and starting offline after installation. All eight cases played the expected audio bytes, sought and restored a saved answer offline. The tree passed the 412 px and 1,440 px fit checks and the offline quotation check. The local 8787 preview serves the compiled Service Worker and renders 今日. Receipts are under `private/verification/voa-topic-packs-20261203/` and `private/verification/issue-followup-20261203/`.

Refreshing the app restores page content, saved selections and scroll position. The reference tools, onboarding, Settings and saved work were checked at desktop and narrow widths. Practice, Test and completed results were also checked offline using synthetic records. [Refresh comparisons and regressions](Issues.md#refreshing-tools-onboarding-and-saved-work)

## Continuing work

The same publication includes the documentation review and repairs to the [tree export picker](Issues.md#tree-export-format-picker), [other menus, foldouts and the reading sheet](Issues.md#menus-and-foldouts). See the [workflow](AGENT_WORKFLOW.md) for test selection and the [release runbook](docs/release-runbook.md#authorization-and-order) for future authorized publication.
