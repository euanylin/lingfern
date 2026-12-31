# Italian, Spanish and Portuguese morphology in Lingfern

Lingfern distributes the adapted dictionaries `content/morphology-{it,es,pt}.json` and the character counts in `content/morphology-profiles.json` under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The [full licence](../../ipa/CC-BY-SA-3.0.txt) is available offline. Credit the source projects, their contributors, Wiktionary and Wikipedia contributors and Lingfern contributors, identify changes and retain the applicable share-alike terms for the adapted data.

## Sources and changes

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). The derivation and inflection files for [Italian](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spanish](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) and [Portuguese](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) supply Wiktionary-derived parent pairs, categories, affixes and inflected forms. [Source licence](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) contributors. Lingfern fills missing verb cells from the paradigms for [Italian](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spanish](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) and [Portuguese](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Each linked release lists its attribution and CC BY-SA 3.0 terms.
- Khuyagbaatar Batsuren and the [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). The [Italian](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) and [Spanish](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) word training splits provide whole-word and boundary evidence, including Italian compound candidates. [Source licence and upstream attribution](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Portuguese uses no SIGMORPHON split.
- The shared breadth-first parent search adapts [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) by Avinash Bhojanapalli. Its [MIT notice](../english-morphology/Crosstem-MIT.txt) accompanies the implementation.

Lingfern normalizes Unicode, maps feature bundles, filters conflicting categories and opaque pairs, adds selected spelling alternations and irregular forms, and compiles reversible rewrites grouped by lemma. It derives quantized character trigram counts from these dictionaries to order local lookups. Inferred or competing readings may need correction. Reading order is a heuristic.

The following grammar references informed individual rules. No additional tables or recordings are bundled.

- Italian participles follow the [Treccani description of agreement](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Auxiliary forms and combined pronouns follow [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) and [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Spanish enclitic stress follows the [RAE spelling guide](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Portuguese irregular forms were cross-checked against [Infopédia for morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) and Priberam for [repor](https://dicionario.priberam.org/conjugar/reposto) and [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- Portuguese spelling and enclitics are based on Ciberdúvidas discussions of [the past ending -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [pronoun attachment](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) and [the forms -lo and -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Reproduction

Use the pinned URLs and SHA-256 values in `scripts/morphology-romance-sources.json`. Place the twelve build inputs under their manifest names in a single local directory. Include both Spanish inflection parts, the Portuguese file named `pt.inflectional.v1.tsv` and the extensionless UniMorph files `ita`, `spa` and `por`. The four development and test files are optional and excluded from compilation.

Run these commands from the repository root using the project’s Node.js environment. Omit `--check` from the compiler command to regenerate the indexes. Validation uses public data and synthetic regression cases locally.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

The optional SIGMORPHON checks measure exact leaf sequences for the supported lowercase alphabet. Source data overlaps with other dictionaries. These comparisons cannot validate parent order, category or grammatical features.
