# German, Russian, Polish, Hungarian and Finnish morphology in Lingfern

The adapted dictionaries in `content/morphology-{de,ru,pl,hu,fi}.json`, the character counts in `content/morphology-paradigm-profiles.json` and the source-derived test entries are shared under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The [full text](../../ipa/CC-BY-SA-3.0.txt) is available offline. Credit the projects and contributors below and Lingfern contributors, identify modifications and retain the share-alike terms on adaptations of these data.

## Sources

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern uses [these files](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) for derivation in German, Russian, Polish, Hungarian and Finnish, and for inflection in Russian, Hungarian and Finnish. Credit the contributing Wiktionary editors.
- Khuyagbaatar Batsuren and the [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). The [Russian and Hungarian word-level training sets](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) supply segmentation evidence and exact compound pairs. Development and test labels are used only by the optional comparison command.
- The [UniMorph project](https://unimorph.github.io/) and its contributors. [German](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) and [Hungarian](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) credit English Wiktionary. Hungarian conversion by Christo Kirov, Ryan Cotterell and Khuyagbaatar Batsuren, validation by Judit Ács and Gábor Bella. The [Russian](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) and [Finnish](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) releases credit Wikipedia contributors.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) supplies `pol.xz` from the [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Authors Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska and Zbigniew Bronk. UniMorph conversion by Witold Kieraś. See Saloni et al., *Słownik gramatyczny języka polskiego*, 3rd edition (2015) and Woliński and Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). The separate Wiktionary file `pol` is reserved for comparison.
- The traversal adapts Avinash Bhojanapalli’s [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). The original [MIT notice](../english-morphology/Crosstem-MIT.txt) accompanies the implementation.

## Modifications and limits

Lingfern normalizes spelling to NFC and retains single words, typed derivations, feature bundles and attested lemma-specific edits. It deduplicates rows, excludes unsupported multiword and negative paradigms, groups identical edits and compresses each dictionary separately. The character counts order possible Latin-script lookups. They never establish a derivation. Compound guesses, productive extensions and competing readings are marked uncertain.

- German lookup ignores case but uses capitalization to rank readings. The compiler restores missing prefixes from infinitives, omits participial ge- after inseparable prefixes, excludes truncated compounds and keeps both the unmarked dative and surviving forms in -e. The analyzer distinguishes linking elements from case endings and recognizes discontinuous participle markers. A noun in -en can have a separate derivation if both nouns and the link are attested. A following capitalized noun can guide agreement for adjectives in -er or -em. The editor lists up to six ranked readings. When a reading allows more than one structure, up to two additional trees appear at the end of the list.
- Russian lookup admits a missing ё mark as a fallback. The compiler modernizes final hard signs, fills gaps across sources and filters truncated tense labels that duplicate past participles. A reflexive postfix can follow a separately attested finite form. Linked nouns retain their full forms and the surface stems around о or е. Reviewed suppletive forms are listed separately.
- Polish tags for second-person forms in -sz and -cie are aligned to singular and plural. Synthetic non-past forms of perfective verbs receive future tense. Affirmative participles and verbal nouns retain their declension. The compiler also excludes negative active participles with a missing final NEG label.
- Hungarian case endings follow possessive markers and can assimilate to the stem. Explicit boundaries can recover attested stem changes and derivations in -ik. A noun with its own paradigm may rank above a compound if a short constituent changes stem in the plural. The compound remains selectable. Where a compound and a derivation from its verbal head are both supported, the full compound comes before the reading labeled MorphyNet. Both retain the modifier.
- Finnish permits case before possession and bounded clitic sequences. The compiler filters examples that cite possessed or declined words as new lemmas. It extends the selected Finnish inflection classes to käsi, vuosi, kieli, päivä and sade. Finnish agent nouns use separate classes for -aja/-äjä and -ija/-ijä.
- `scripts/morphology-supplements.mjs` lists additional paradigms, typed corrections and relations given lower priority. These analyses describe selected readings of isolated words. Lexicalized meanings, dialects, names, unusual compounds and highly productive forms can require manual analysis.

## Reproduction

Use the project’s Node.js environment and dependencies, plus `xz`. Save the files under their original names and check them against the URLs and SHA-256 digests in `scripts/morphology-paradigms-sources.json`. The compiler reads 16 files. MorphyNet supplies five derivation tables and three inflection tables for Russian, Hungarian and Finnish. The other inputs are two SIGMORPHON training files and six UniMorph files (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Keep the Russian ZIP and the Polish XZ intact.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omit `--check` from the compiler command to regenerate the dictionaries and lookup profile. Ordinary builds and local analysis need no access to the source repositories.

The benchmark applies the same limits to each set in each language with `--check`. At least 170 of 200 analyses must match on the first reading, and at most 3 of 100 controls may be split.

Within each language, the regression, review and unfiltered samples have separate annotated vocabularies. The review set excludes forms with competing case analyses and compounds without marked boundaries. The unfiltered sample keeps them for diagnosis. SIGMORPHON comparisons check leaf sequences only. They cannot verify attachment, part of speech or inflection. The separate German MorphyNet and Polish UniMorph files measure noun dictionary overlap by lemma, spelling, case and number. The upstream sources overlap.
