# Turkish word formation

Lingfern builds the local Turkish index from two lexical resources.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) by Çağrı Çöltekin supplies stem classes, exceptional sound alternations, verb classes, time expressions, pronouns and names. [Original MIT notice](TRmorph-LICENSE.txt)
- [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) by turkish-nlp-suite supplies noun, verb, adjective and pronoun roots, single-word adverb entries, possessive compounds and proper names. [Original MIT notice](TMorph-LICENSE.txt)

The compiler selects single-word entries from supported lexical classes, folds case using Turkish spelling, preserves circumflexes and converts annotated stem alternations to flags. It merges identical lemma and category pairs and preserves the source of each entry. The name index licenses a proper-name stem before an apostrophe. It can also corroborate an independently listed whole noun. Lingfern generates and ranks suffix chains locally. A dictionary entry supports a lexical analysis and does not certify every generated intermediate or interpretation.

## Rebuilding offline

Keep the files listed in `scripts/morphology-tr-sources.json` outside the application, with their original names. From the repository root, run `node scripts/morphology-tr.mjs /path/to/files` in the project’s Node.js environment to rebuild the pack. Add `--check` to verify the source hashes, both notices and the distributed pack. Ordinary builds use the bundled pack. Evaluation corpora and external analyzers are separate from the application.
