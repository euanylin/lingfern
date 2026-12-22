# Malay and Indonesian morphology in Lingfern

Lingfern contributors adapted the shared dictionary in `content/morphology-malindo.json` from the sources below. The adapted data are provided under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with the [full terms](../lingfern/CC-BY-4.0.txt) and the accompanying Wordnet Bahasa copyright and permission notice. Preserve these credits, identify modifications and include the applicable notices when redistributing.

## Sources and changes

- [MALINDO Morph, 2024 edition](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi and Francis Bond. [Project documentation and CC BY 4.0 statement](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). See their 2018 *MALINDO Morph* paper and Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) from Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond and contributors. The [original MIT notice](Wordnet-Bahasa-MIT.txt) lists all copyright holders. The Indonesian and Standard Malay lemma fields supply separate evidence for language membership and parts of speech. Definitions are excluded.
- Lingfern selects checked MALINDO rows (`cc` and `ec`) from Kamus, Leipzig, Frogstory-David and Melayu-Standard-Lisan. It filters orthography and unsupported analyses, matches forms and families to the two lexicons, applies spelling and category rules, checks each path by reconstructing its surface, merges identical paths and compresses the result. Source IDs identify evidence for a path. An ID can refer to the active form or the underlying host of a generated form.
- A transitive stem may license a bare form and a passive. Some productive endings are retained with lower confidence across the two languages. Regular repetitions of known nouns and attached pronouns or particles are checked against a licensed host at query time. Lingfern supplies the resulting trees, ordering, spelling changes, language preferences and interpretations. Overlapping spelling, lexicalized forms, colloquial language, incomplete dictionaries and uncertain attachment can require a manual choice.

## Offline rebuild

Use the project Node version. Save the exact bytes of `malindo_dic_2024.tsv`, `wn-data-ind.tab` and `wn-data-zsm.tab` from the pinned URLs in `scripts/morphology-malindo-sources.json` under those file names. Run `node scripts/morphology-malindo.mjs /path/to/files --check` at the repository root to verify hashes and reproduce the checked-in bytes. Omit `--check` to regenerate the pack. No network is used during compilation or analysis.

The optional external evaluation additionally reads [UniMorph Indonesian](https://github.com/unimorph/ind), annotated by Clara Vania, Totok Suhardijanto and Zahroh Nuriah. This reference is outside the build and is not part of the distributed dictionary.
