---
title: "English dictionary data from Open English WordNet"
description: "Find the source of dictionary definitions and examples, check the download and see what offline lookup includes."
---

The source archive `english-wordnet-2025-json.zip` is available under `2025-edition` at <https://en-word.net/downloads>.
The SHA-256 digest of the original archive is `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

The JSON entries are grouped by normalized headword and initial character. Each sense retains its ID, definition and first plain-text example, if available. Quoted examples and lexical relations are omitted. See `manifest.json` for counts. The dictionary text is available under CC BY 4.0. Read `LICENSE.md` and the upstream `WNDB_License.txt` before reuse. Credits go to [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) and [Lingfern](https://lingfern.com/). The shorter course definitions in `content/dictionary-course.json` are Lingfern’s own explanations, separate from Open English WordNet (OEWN).

The offline dictionary includes the word files, searchable forms and `headwords.json`. This index lists distinct OEWN headwords, forms and course terms without definitions. The app includes a small extra index for spellings such as `24/7` and `km/h`. After installation, lookup and suggestions work offline.
