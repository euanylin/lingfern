# Turkish word formation

Lingfern builds the local Turkish index from two lexical resources.

- [TRmorph at fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) by Çağrı Çöltekin supplies stem classes, exceptional sound alternations, verb classes, time expressions, pronouns and names. [Original MIT notice](TRmorph-LICENSE.txt)
- [Turkish Morphology Lexicon at 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) by turkish-nlp-suite supplies noun, verb, adjective and pronoun roots, single-word adverb entries, possessive compounds and proper names. [Original MIT notice](TMorph-LICENSE.txt)

The compiler selects single-word entries from supported lexical classes, folds case using Turkish spelling, preserves circumflexes and converts annotated stem alternations to flags. It merges identical lemma and category pairs and preserves the source of each entry. The name index licenses a proper-name stem before an apostrophe. It can also corroborate an independently listed whole noun. Lingfern generates and ranks suffix chains locally. A dictionary entry supports a lexical analysis and does not certify every generated intermediate or interpretation.

## Rebuilding offline

Retrieve the files listed in `scripts/morphology-tr-sources.json` using its exact file names. Keep the originals outside the application. From the repository root with Node 24, run `node scripts/morphology-tr.mjs /path/to/files` to rebuild or append `--check` to verify the source hashes, both notices and the shipped pack. Ordinary builds use the checked-in pack. Evaluation corpora and external analyzers are separate from the application.
