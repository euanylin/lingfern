# French morphology in Lingfern

## Sources and terms

Lingfern distributes its adapted French index in `content/morphology-fr.json` under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The [licence text](../../ipa/CC-BY-SA-3.0.txt) is available offline. Credit the source projects, Wiktionary contributors and Lingfern contributors, identify changes and retain the applicable share-alike terms for the adapted data.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [French data](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). The [source licence](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) covers word pairs, categories, inflections and segmentations derived from Wiktionary.
- Khuyagbaatar Batsuren, [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [French word training data](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). The task draws on Wiktionary, MorphyNet, UniMorph and Universal Dependencies. Lingfern uses the training data to identify compound boundaries, whole words and recurring stems.
- [UniMorph contributors, French paradigms](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern uses UniMorph to fill gaps in the paradigms of verbs already listed in the inflection lexicon.
- Lingfern shares a breadth-first traversal of parent links with the [English analyzer](../english-morphology/README.md), adapted from [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) by Avinash Bhojanapalli. The [MIT notice](../english-morphology/Crosstem-MIT.txt) applies to that adaptation.

Lingfern normalizes Unicode, maps grammatical features, filters conflicting entries and opaque analyses, supplements irregular forms, records surface spelling changes and groups licensed rewrites by paradigm. The analyzer reconstructs trees and ranks alternatives on the device. Inferred relations and ambiguous readings require review. Coverage varies by lemma, spelling, register and analysis.

## Reproduction

Place these four files together outside the repository. The compiler verifies each SHA-256 before use.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

From the project root run `node scripts/morphology-french.mjs /path/to/files --check` to compare the index byte for byte. Omit `--check` to regenerate it. The application and ordinary builds use the compiled data without contacting the sources.

## Evaluation

Run `node scripts/morphology-french-benchmark.mjs` for the local regression set, or add `--index` for structural and spelling checks across the bundled index. For a separate segmentation diagnostic, pass the path to the original [French test labels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). The compiler never reads that file. Segmentation labels only cover leaf sequences. They share underlying sources with the index and do not evaluate attachment order or the choice of reading.
