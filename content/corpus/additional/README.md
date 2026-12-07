# Additional reading sources

[Lingfern](https://lingfern.com)

The [additional reading index](../additional.json) and [topic map](../additional-topics.json) share 352 source roots. Each topic entry identifies the source by root and hash. These records contain reading material and its provenance. Questions are generated separately.

| Sources | Records | Preparation |
| --- | ---: | --- |
| NASA Glenn Research Center and NOAA National Ocean Service | 20 each | The agency collector below assigns science and nature respectively. |
| USGS Water Science School | 1 | The [Water cycle record](../usgs-water-cycle.json) defines three separate prose selections. |
| Frontiers and PLOS | 260 and 51 | [Reading expansion](../../../scripts/reading-expansion.mjs) checks frozen inputs and [review decisions](../reading-expansion-source-review.json) during packaging. |

## Agency sources

Run `node scripts/additional-corpus.mjs --test` for local checks without collection. With the retained archive available, `node scripts/additional-corpus.mjs` rebuilds NASA, NOAA and USGS records from the project root. Missing NASA and NOAA inputs are fetched from approved official sites. The collector preserves separately prepared journal records and stops before replacing the indexes if a previously collected agency source is missing. For USGS alone use `node scripts/additional-corpus.mjs --usgs`.

The collector restricts hosts/paths, maximum sizes and article boundaries; it removes complete paragraphs dependent on missing NASA diagrams/formulas/simulator controls, NOAA video transcripts and external Rachel Carson quotations. It skips seasickness advice. It preserves raw HTML and paragraph wording. Rejected paragraphs are hard boundaries: passages are generated within each consecutive retained paragraph block. Fragmented sources omit originalText; their selected text and blocks remain in provenance, preventing joined long-window generation. Do not label extracted text or generated Lingfern tasks as an official agency publication.

`raw/` retains exact official HTML and selected text. `provenance.json` records original/download URLs, acquisition time, author, source and text hashes, official updated-page markers and policy hashes. Raw hashes identify the archived copies. Official pages can change at the same URLs. `policies/` preserves the official reuse terms. The local archive contains navigation/media references that do not enter the reading bank.

NASA permits factual/editorial reuse with acknowledgement and no implied endorsement; retain the official NASA policy and its separate restrictions for third-party media, identifiers and AI-output attribution. NOAA permits copying/distribution of its public information unless noted, requiring credit and no misleading government attribution or endorsement. Neither source is relicensed as Lingfern content, CC0 or a blanket worldwide government-public-domain claim. No third-party pictures, recordings, diagrams, videos or marks are distributed here.

Use the retained source review to verify included paragraphs, exclusions, credits and hashes. Use the corpus schema and generator checks to examine practice instances. Interpret source admission separately from learner levels, installed playback and deployment verification.
