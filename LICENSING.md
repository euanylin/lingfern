# Reusing Lingfern

Lingfern's code, documentation, learning materials and artwork do not all share one licence. The following terms apply only to rights controlled by the relevant Lingfern contributors. A file's presence in this repository does not establish ownership or override a more specific notice.

## What each licence covers

| Material | Terms |
|---|---|
| Lingfern-authored software, including program logic, build and preparation tools, tests, styles and functional configuration | [Apache License 2.0](LICENSE). Retain applicable copyright, licence and attribution notices. Incorporated third-party code keeps its own terms. |
| Lingfern-authored documentation and original non-code prose, including original interface, instructional and explanatory text | [CC BY 4.0](LICENSES/CC-BY-4.0.txt). Credit the contributors and project, link to the licence and indicate changes. The software containing a string is separately licensed as code. |
| Third-party code, dictionaries, passages, quotations, recordings, transcripts, fonts, models and outputs governed by separate terms | The applicable per-source or per-component terms. Lingfern's licences do not replace them or remove existing restrictions. Public-domain material gains no new restriction here. |
| Lingfern's name, symbol and derived brand icons | The separate [brand policy](BRAND.md). These artworks do not receive a general Apache or CC BY grant. |

Translations of third-party works and quoted text are not automatically Lingfern-owned content. Existing source, contributor, edition and territorial restrictions remain in effect. An included preparation record does not by itself mean a source is approved for distribution or use in a lesson.

## Attribution

Project: **Lingfern**  
Contributors: **Lingfern contributors**  
Project link: **https://lingfern.com**  
Source repository: **https://github.com/euanylin/lingfern**

Use the project link in attribution. See the [data and privacy guide](README.md#readme-privacy) for service boundaries.

For Apache-licensed software, preserve the notices required by the licence and the supplied [NOTICE](NOTICE). NOTICE includes the Lingfern name and project link as informational attribution. It does not require a badge, advertising or prior approval, and it adds no commercial-use restriction or other licence condition.

For CC BY-covered documentation and original non-code content, a practical credit is:

> Based on Lingfern by Lingfern contributors — https://lingfern.com — CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. Changes: describe your changes.

Use attribution appropriate to the medium under the actual licence. This example is not mandatory wording or an endorsement. It must not replace the credit due to a third-party author.

The copyright notice “2026 Lingfern contributors” identifies project-controlled contributions. It does not assert ownership of third-party work or identify a separate legal entity.

## Third-party material

Keep the original credits, licence files and source-specific notices with any material you redistribute. Start with the [content and runtime dependency notices](public/THIRD_PARTY_NOTICES.md) and [development dependency notices](Dependency_Notices.md), then check the notices beside the particular text, dictionary or recording.

The [credits catalogue](content/about-credits.json) records direct dependencies, bundled components, their roles, upstream repositories and licence identifiers. It feeds the About page and the generated component notices. The [parser package notes](public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) link the sources and retained notices for engines, models and runtimes.

The [indirect package index](content/about-packages.json) lists packages found in the application and worker builds. A package can have several entries under its name when different bundled copies carry separate notices. The [installed dependency notices](public/THIRD_PARTY_NOTICES.md) also keep the records for installed packages omitted from the running code.

| Component | Source and adaptation records |
| --- | --- |
| Word layout and editor controls | [HarfBuzz](public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) and [shadcn/ui](public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| DOT rendering | [HPCC WebAssembly](public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) includes Graphviz, Expat, zlib and Emscripten components. |
| Optional English parsers | [Stanza constituency](public/resources/tree-stanza-v1/README.md), [Stanza dependency](public/resources/tree-dependency-v1/README.md) and [Hol-CCG](public/resources/tree-hol-ccg-v1/README.md). Both Stanza packs refer to separate terms for their word vectors. |
| Built-in word formation dictionaries | [English](public/licenses/english-morphology/README.md), [French](public/licenses/french-morphology/README.md), [Italian, Spanish and Portuguese](public/licenses/romance-morphology/README.md), [German, Russian, Polish, Hungarian and Finnish](public/licenses/paradigm-morphology/README.md), [Malay and Indonesian](public/licenses/malindo-morphology/README.md), [Turkish](public/licenses/turkish-morphology/README.md) and [the other 13 languages](public/licenses/multilingual-morphology/README.md). |
| JSON Schema validation in the browser | [@cfworker/json-schema](public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), bundled with the MCP SDK. |

The optional [AJ-BERT pack](public/resources/tree-aj-bert-v1/README.md) carries the [BSD-2-Clause notice](public/resources/tree-aj-bert-v1/LICENSE-aj.txt), [Apache-2.0 terms for BERT](public/resources/tree-aj-bert-v1/LICENSE-bert.txt) and a [description of the conversion](public/resources/tree-aj-bert-v1/NOTICE.txt). It uses the separately installed [UDPipe files and model](public/resources/tree-parser-v1/README.md) and can fall back to [Charniak](public/resources/tree-constituency-v1/README.md). Preserve each component's terms. Before commercial distribution, review the actual distribution and training-data provenance separately. These notices do not grant access to Penn Treebank data.

The structure tree editor uses the extra-small model from [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) for on-device language detection. Its [Apache-2.0 licence](public/licenses/eld@2.1.1/LICENSE) ships with the application. PDF exports can embed Fern Tree Bold, a renamed subset of [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). See the [font copyright and licence](public/licenses/fern-tree/LICENSE).

LaTeX tree exports use renamed subsets of Noto Sans, Noto Sans CJK SC and Plangothic. [Font copyrights and SIL Open Font License](public/licenses/fern-tree-latex/OFL.txt).

The [original Java tidy-tree algorithm](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) declares its code public domain in the source header. The [JavaScript port used by Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) declares MIT, and its [original MIT notice](public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) is retained.

<a id="pending-provenance-checks"></a>

### Phrase-head rule provenance

Lingfern uses first-party phrase-head heuristics based on grammatical categories and constituent position. The Penn Treebank II bracketing guidelines describe the label vocabulary. [Phrase-head implementation](src/shared/tree-forms.ts) · [Penn Treebank II guidelines](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Private learning data, credentials and private evidence are not licensed for publication by these terms. The public source contains no grant to access a user's learning records or connected services.

## Licence texts

The standard texts are preserved unchanged in [LICENSE](LICENSE) and [LICENSES/CC-BY-4.0.txt](LICENSES/CC-BY-4.0.txt). Their terms, together with applicable specific notices, are authoritative. No additional project condition overrides them.
