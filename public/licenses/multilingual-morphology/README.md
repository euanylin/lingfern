# Local morphology dictionaries

Lingfern distributes the compiled data for these thirteen languages under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [licence text](../../ipa/CC-BY-SA-4.0.txt) is available offline. The component credits below retain the terms of their respective originals. The data packs are separate from application code and from the evaluation materials.

## English Wiktionary

© [English Wiktionary contributors](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), used under CC BY-SA 4.0. For attribution by entry use the headword on [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search), the language section, and its **View history** tab. The address is `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` with a URL-encoded headword and spaces replaced by underscores. For inflected and alternate spellings consult the linked lemma and the entry for its full spelling as well. [Example entry](https://en.wiktionary.org/wiki/学校#Japanese) and [edit history](https://en.wiktionary.org/w/index.php?title=学校&action=history).

The language files are postprocessed [kaikki.org](https://kaikki.org/dictionary/) extractions of the 2026-10-01 English Wiktionary dump, extracted on 2026-10-30 using [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) and [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Credit to Tatu Ylonen and the extraction tool contributors. The source URLs below may serve a newer snapshot.

- [Tagalog](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [Swahili](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [Vietnamese](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [Thai](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [Persian](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [Urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [Tamil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [Hebrew](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Korean](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Japanese](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [Chinese](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Arabic](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern filters entries by language, script and usable lexical classes, normalizes spelling, selects inflections and structured compound, affix and reduplication information, merges duplicate records, and compresses the data. The Chinese pack also includes character position counts and variant correspondences. The Urdu pack incorporates explicit Urdu spellings from Hindi headwords. The Arabic pack uses supplementary function word readings. The indexes omit definitions and examples. Proposed structures and rankings are produced by Lingfern.

## Japanese

This application uses [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright James William Breen and the Electronic Dictionary Research and Development Group, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See the [EDRDG licence statement](https://www.edrdg.org/edrdg/licence.html), [local copy in HTML source format](EDRDG-licence.txt) and [local project documentation in wiki format](JMdict-documentation.txt).

The English edition was converted to JSON by [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) in [release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern selects written forms, readings, word classes, common forms and verb and adjective classes, then combines them with the Japanese Wiktionary data. It does not distribute JMdict glosses.

## Modern Standard Arabic

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 by [New York University Abu Dhabi](https://nyuad.nyu.edu) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Local licence text](../lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern selects and compresses stems, lemma spellings, roots, validated patterns, grammatical features, clitic records, compatibility tables and lexical weights from the [official database](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). It omits proper-name classes, backoff entries and glosses. The application supplies its own matching, realization and ranking code. The combined data pack includes the additional Wiktionary readings credited above.

## Reproduction

The original file names, source addresses and SHA-256 digests are in `scripts/morphology-dictionaries-sources.json` in the Lingfern source distribution. Keep the originals outside the application. Unzip the pinned JMdict English file as `jmdict-eng.json`. From the repository root, Node 24 can reproduce and check the packed data offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

The ordinary application build and the local analyzers make no request to the source services.
