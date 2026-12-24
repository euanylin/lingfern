---
title: "Licences du code, des guides et des supports de cours"
description: "Vérifiez les conditions des créations de Lingfern et des ressources externes, dont les crédits à conserver pour les textes, modèles et enregistrements."
---

Le code, la documentation, les supports pédagogiques et les œuvres graphiques de Lingfern ne sont pas soumis à une même licence. Les termes suivants s'appliquent uniquement aux droits contrôlés par les contributeurs concernés de Lingfern. La présence d'un fichier dans ce dépôt ne prouve pas la propriété ni ne remplace une notice plus précise.

## Champ d’application de chaque licence {#what-each-licence-covers}

| Matériel | Termes |
|---|---|
| Logiciel développé par Lingfern, y compris les logiques de programme, les outils de construction et de préparation, les tests, les styles et les configurations fonctionnelles | [Licence Apache 2.0](../../../LICENSE). Conserver les mentions légales, copyright et attribution applicables. Le code tiers intégré conserve ses propres conditions. |
| Documentation réalisée par Lingfern et texte original non codé, y compris l'interface, les instructions et les explications | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Mentionnez les contributeurs et le projet, fournissez un lien vers la licence et indiquez les modifications. Le logiciel contenant une chaîne est soumis à une licence distincte en tant que code. |
| Du code tiers, des dictionnaires, des passages, des citations, des enregistrements, des transcriptions, des polices, des modèles et des sorties soumis à des termes distincts | Les conditions applicables par source ou par composant. Les licences de Lingfern ne les remplacent pas et ne retournent pas les restrictions existantes. Les éléments du domaine public n'acquieren pas de nouvelle restriction ici. |
| Le nom, le symbole et les icônes de marque dérivées de Lingfern | Il s’agit d’une politique de marque distincte ([brand policy](../../../BRAND.md)). Ces œuvres d’art ne bénéficient pas de la licence générale Apache ou CC BY. |

Les traductions de travaux tiers et les textes cités ne sont pas automatiquement considérés comme du contenu propriétaire de Lingfern. Les restrictions existantes concernant la source, les contributeurs, l'édition et les territoires restent en vigueur. Le simple fait d'inclure un registre de préparation ne signifie pas que la source est approuvée pour une distribution ou une utilisation dans un cours.

## Attribution {#attribution}

Projet : **Lingfern**  
Contributeurs : **Contributeurs de Lingfern**  
Lien du projet : **https://lingfern.com**  
Répository source : **https://github.com/euanylin/lingfern**

Utilisez le lien du projet dans l'attribution. Consultez le [guide sur les données et la confidentialité](../../../README.md#readme-privacy) pour les limites du service.

Pour logiciel soumis à la licence Apache, conservez les avis requis par la licence et le document fourni [NOTICE](../../../NOTICE). L'AVIS inclut le nom Lingfern et le lien du projet comme attribution informative. Il n’est pas nécessaire d’avoir un badge, ni de disposer d’une autorisation ou d’une approbation préalable. De plus, cela ne supprime aucune restriction liée à l’utilisation commerciale, ni aucune condition liée à la licence.

Pour les documents et contenu non-code couverts par la licence CC BY, un crédit pratique est :

> Sous licence Lingfern par les contributeurs de Lingfern — <https://lingfern.com> — CC BY 4.0 : <https://creativecommons.org/licenses/by/4.0/>. Modifications : décrivez vos modifications.

Utiliser une attribution adaptée au support en fonction de la licence effective. Ce texte n'est pas du langage obligatoire ni une endorsement. Il ne doit pas remplacer la reconnaissance due à un auteur tiers.

La mention de copyright « 2026 Lingfern contributors » identifie des contributions contrôlées par le projet. Elle ne prétend pas à la propriété des œuvres tierces ni à l'identification d'une entité juridique distincte.

## Contenus de tiers {#third-party-material}

Conserve les crédits, les fichiers de licence et les avis spécifiques à la source avec tout matériel que vous rédigez. Commencez par les [avis relatifs aux dépendances de contenu et de fonctionnement](../../../public/THIRD_PARTY_NOTICES.md) et [avis relatifs aux dépendances de développement](../../../Dependency_Notices.md), puis vérifiez les avis associés au texte particulier, au dictionnaire ou à l'enregistrement.

Le [catalogue des crédits](../../../content/about-credits.json) indique les dépendances directes, les composants inclus dans le logiciel, leurs rôles, les dépôts de source correspondants, ainsi que les identifiants des licences. Ce catalogue sert de base pour la page d’information sur le produit, ainsi que pour les informations générées concernant les composants du logiciel. Le [package notes](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) relie les sources source et les informations relatives aux composants du logiciel.

L'index [du package indirect](../../../content/about-packages.json) liste les packages présents dans les builds d'application et de worker. Un package peut avoir plusieurs entrées sous son nom lorsque différentes copies intégrées contiennent des mentions distinctes. Les [notifications sur les dépendances installées](../../../public/THIRD_PARTY_NOTICES.md) conservent également les enregistrements des packages omis du code en cours d'exécution.

| Composant | Origine et enregistrements d'adaptation |
| --- | --- |
| Les paramètres de mise en page et les outils de l'éditeur de Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) et [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Affichage DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) inclut les composants Graphviz, Expat, zlib et Emscripten. |
| Interprètes anglais facultatifs | [Constituance Stanza](../../../public/resources/tree-stanza-v1/README.md), [dépendance Stanza](../../../public/resources/tree-dependency-v1/README.md) et [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Les deux paquets Stanza utilisent des termes distincts pour leurs vecteurs de mots. |
| Des dictionnaires intégrés de formation de mots | [Anglais](../../../public/licenses/english-morphology/README.md), [Français](../../../public/licenses/french-morphology/README.md), [italien, espagnol et portugais](../../../public/licenses/romance-morphology/README.md), [allemand, russe, polonais, hongrois et finlandais](../../../public/licenses/paradigm-morphology/README.md), [malais et indonésien](../../../public/licenses/malindo-morphology/README.md), [turc](../../../public/licenses/turkish-morphology/README.md) et [les 13 autres langues](../../../public/licenses/multilingual-morphology/README.md). |
| Validation du schéma JSON dans le navigateur | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), intégré dans le SDK MCP. |

Le pack optionnel [AJ-BERT pack](../../../public/resources/tree-aj-bert-v1/README.md) inclut la [notification BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), les [conditions Apache-2.0 pour BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) et une [description de la conversion](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Il utilise les fichiers et le modèle [UDPipe](../../../public/resources/tree-parser-v1/README.md) installés séparément et peut recourir à [Charniak](../../../public/resources/tree-constituency-v1/README.md). Conserver les termes propres à chaque composant. Avant une distribution commerciale, vérifiez séparément la provenance de la distribution et des données d'entraînement. Ces avis ne confèrent pas accès aux données du Penn Treebank.

L'éditeur d'arbre de structure utilise le modèle extra-small issu de [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) pour la détection de langue sur appareil. Son [licence Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) est fournie avec l'application. Les exports au format PDF peuvent intégrer Fern Tree Bold, une version rénommée d'un sous-ensemble de [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Voir la [licence et le droit d'auteur de la police](../../../public/licenses/fern-tree/LICENSE).

L’export des arbres au format LaTeX utilise des sous-ensembles renommés de Noto Sans, Noto Sans CJK SC et Plangothic. [Droits d’auteur des polices et licence SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

L'algorithme [original en Java tidy-tree](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) déclare son code en domaine public dans l'en-tête de la source. La [version JavaScript utilisée par Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) indique MIT, et son [avis MIT original](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) est conservé.

<a id="pending-provenance-checks"></a>

### Origine des règles de choix de la tête d’un syntagme {#phrase-head-rule-provenance}

Lingfern utilise des heuristiques basées sur des têtes de phrases, issues de catégories grammaticales et de positions de constituants. Les directives de balisage du Penn Treebank II définissent le vocabulaire des étiquettes. [Implémentation de la tête de phrase](../../../src/shared/tree-forms.ts) · [Directives du Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Les données de formation, les identifiants et les preuves privées ne sont pas licenciées pour une publication conformément à ces termes. La source publique ne confère pas un accès aux enregistrements de formation ou aux services connectés d'un utilisateur.

## Textes des licences {#licence-texts}

Les textes standards sont conservés inchangés dans [LICENSE](../../../LICENSE) et [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Leurs conditions, accompagnées des avis spécifiques applicables, sont officiels. Aucune condition de projet supplémentaire n'y remplace.
