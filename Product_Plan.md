# Lingfern product decisions

Lingfern is a free reading and listening course for ages 16 and up. Learners can work offline without a native-language declaration, sign-in, sync or AI. Donations never affect access. Ads, compulsory streaks, leaderboards, certificates, exam-score prediction and default research collection are outside the product. [Writing](docs/writing.md) has a separate consent boundary.

## Teaching and measurement

CEFR levels describe target materials. Task performance depends on the actual evidence, assistance and playback conditions. An ability estimate would require an applicable calibrated bank, representative response data, algorithm comparisons and evidence supporting the interpretation. Synthetic values and convergence alone cannot establish it. Research tools such as [mirt](https://www.jstatsoft.org/article/view/v048i06) and [catsim](https://github.com/douglasrizzo/catsim) belong in isolated analysis environments. Any browser implementation needs independent mathematics and licensing review. [Licensing](LICENSING.md)

### Teaching units at each level

The [teaching record](docs/teaching-coverage-matrix.md) identifies six goals per level across both skills. A learner can work at different levels for different goals. New-context application matters more than repeated success on one item. Early guidance should be concrete and understandable without assuming a native language. Advanced work should distinguish qualification, attribution, stance and unresolved disagreement. Where multiple readings are defensible, accept them under explicit criteria or leave the response open.

### Starting ranges for passage and audio length

These are editorial starting points for individual materials, not official CEFR length standards. A unit can combine multiple short materials. Length alone must not determine level.

| Level | Starting reading length | Starting audio length | Difficulty-control focus |
|---|---:|---:|---|
| A1 | 10–80 words | 5–35 seconds | Explicit information, short sentences, familiar situations |
| A2 | 50–180 words | 20–75 seconds | Limited sequence changes, explicit reasons and needs |
| B1 | 150–400 words | 45–150 seconds | Connected information, conditions, familiar inference |
| B2 | 300–750 words | 90–240 seconds | Argument, viewpoints, natural speech |
| C1 | 500–1,200 words | 120–360 seconds | Dispersed clues, implicit organisation, complex positions |
| C2 | 700–1,800 words or multiple sources | 180–480 seconds or multiple segments | Precise meaning, rhetoric, and relationships across sources |

A short text can demand complex inference. A long passage can repeat familiar information. Keep these ranges out of item scoring.

## Evidence and access

A generated Test asks how the learner performed with the same material unaided. A saved strict check has its own unfamiliarity, playback and original-device conditions. Neither establishes an exam result. The fern represents retained activity only. [Mode tests](tests/practice-organization.test.ts) · [Growth tests](tests/fern.test.ts)

A mainland access report is specific to its device, network, time and build. External identity and AI availability are separate from access to core learning. [Release evidence](docs/release-runbook.md#acceptance-boundaries) · [Corpus review](content/corpus/README.md#review-scope)

## Language tools

The nine syntax-tree views present the same editable analysis. [Interpretation limits](Issues.md#syntax-analysis-boundaries) · [View regressions](tests/tree-nine-form-audit.test.ts) · [Draft recovery](tests/tree-draft.test.ts)

### Editorial annotation

Editors use [spaCy during source preparation](content/corpus/nlp-tools/README.md). POS tags alone cannot validate a distractor or classify a passage.

## References

Use the Council of Europe’s [level descriptions](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions) and [descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) for teaching targets. Relating an examination to the framework requires [separate evidence](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr).

For implementation and attribution, see the [architecture](DEVELOPMENT_HANDOFF.md), [installed dependencies](package-lock.json), [source references](content/corpus/README.md#source-references) and [third-party terms](LICENSING.md#third-party-material). The [identity guide](worker/identity-setup.md) and [MCP client guide](docs/mcp-clients.md) cover optional services.
