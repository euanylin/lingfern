# English morphology in Lingfern

The [French](../french-morphology/README.md), [Italian, Spanish and Portuguese](../romance-morphology/README.md) and [German, Russian, Polish, Hungarian and Finnish](../paradigm-morphology/README.md) analyzers use the same graph traversal. Each linked notice documents the data, filtering, licences and rebuild steps.

## Algorithm

Lingfern adapts the [Crosstem traversal](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) by Avinash Bhojanapalli. The [original MIT notice](Crosstem-MIT.txt) accompanies the implementation. Lingfern retains the breadth-first search over parent links and uses English family size as a ranking signal. It tracks the category and attachment history of each path, allows competing paths to reach the same base, and reconstructs intermediate constituents, compounds and inflections in TypeScript. The browser runs without a Python or Rust service.

## Data

The adapted English morphology index in `content/morphology-en.json` and its dictionary lookup table in `src/shared/dictionary-inflections.json` are distributed under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The [full licence](../../ipa/CC-BY-SA-3.0.txt) is available offline. Source materials retain their own terms.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). The [English data](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) from MorphyNet and Wiktionary contributors are licensed under [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filters spelling changes, checks category transitions, groups eligible bases by affix and retains inflectional exceptions.
- Khuyagbaatar Batsuren and the [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [English word-level training data](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). The task integrates Wiktionary contributors' work, UniMorph, MorphyNet and Universal Dependencies. Lingfern extracts compound boundaries and checks the members against the lexicon. Additional joined forms use recurring components and dictionary evidence. Tree structure and candidate ranking are Lingfern adaptations.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) and Princeton WordNet. Lingfern extracts word classes, inflections and lexical relations to validate and supplement the index. See the [dictionary credits](../../dictionary/oewn-2025/README.md), [CC BY 4.0](../../dictionary/oewn-2025/LICENSE.md) and [Princeton WordNet licence](../../dictionary/oewn-2025/WNDB_License.txt).

## Reproduction

Place the following four public files together in a local directory outside the source tree. The compiler checks their SHA-256 digests before use.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

From the project root, run `node scripts/morphology-lexicon.mjs /path/to/files --check` to compare the compiled index byte for byte. Omit `--check` to regenerate it. The normal build and the app use the committed index. Both work without these downloads.

## Evaluation

Run `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` for constituent structure, attachment, spelling, category and editor checks. Run `node scripts/morphology-benchmark.mjs --index` to check spelling reconstruction and attachment links across the bundled derivations, compounds and irregular forms. This includes single-node results and does not assess linguistic accuracy.

For a separate segmentation diagnostic, save the [SIGMORPHON English test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) outside the source tree and run `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. The compiler never reads this file. The diagnostic checks exact sequences of leaf labels for lowercase ASCII words. It reports first-choice and any-candidate matches separately. The sources overlap with MorphyNet. The labels do not evaluate attachment order, word classes or alternative interpretations. In particular, an irregular form can have a single surface segment and a different underlying lemma.
