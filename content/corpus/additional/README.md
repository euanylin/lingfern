# Additional reading sources

[Reading index](../additional.json) · [Topic map](../additional-topics.json) · [Water cycle](../usgs-water-cycle.json) · [Journal review](../reading-expansion-source-review.json)

## Agency sources

Run `node scripts/additional-corpus.mjs --test` for local checks without collection. With the retained archive available, `node scripts/additional-corpus.mjs` rebuilds NASA, NOAA and USGS records from the project root. Missing NASA and NOAA inputs are fetched from approved official sites. For USGS alone use `node scripts/additional-corpus.mjs --usgs`.

Keep quotations and incomplete diagram-dependent passages out of the bank. Do not present extracts or generated tasks as official agency publications.

Verify the archived copies in `raw/` against [provenance](provenance.json) and the terms in `policies/`. Live URLs can change. Exclude navigation, third-party media and marks from extracts.

NASA permits factual/editorial reuse with acknowledgement and no implied endorsement; retain the official NASA policy and its separate restrictions for third-party media, identifiers and AI-output attribution. NOAA permits copying/distribution of its public information unless noted, requiring credit and no misleading government attribution or endorsement. Neither source is relicensed as Lingfern content, CC0 or a blanket worldwide government-public-domain claim. No third-party pictures, recordings, diagrams, videos or marks are distributed here.

Use the retained source review to verify included paragraphs, exclusions, credits and hashes. Use the corpus schema and generator checks to examine practice instances. Interpret source admission separately from learner levels, installed playback and deployment verification.
