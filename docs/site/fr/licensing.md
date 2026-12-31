---
title: "Licences du code, des guides et des supports de cours"
description: "Vérifiez les conditions des créations de Lingfern et des ressources externes, dont les crédits à conserver pour les textes, modèles et enregistrements."
---

Le code, la documentation, les supports pédagogiques et les œuvres graphiques de Lingfern ne sont pas soumis à une même licence. Les termes suivants s'appliquent uniquement aux droits contrôlés par les contributeurs concernés de Lingfern. La présence d'un fichier dans ce dépôt ne prouve pas la propriété ni ne remplace une notice plus précise.

## Champ d’application de chaque licence {#what-each-licence-covers}

| Contenu | Conditions d’utilisation |
|---|---|
| Logiciel développé par Lingfern, y compris les logiques de programme, les outils de construction et de préparation, les tests, les styles et les configurations fonctionnelles | [Licence Apache 2.0](../../../LICENSE). Conservez les mentions applicables de droit d’auteur, de licence et d’attribution. Le code tiers intégré conserve ses propres conditions. |
| Documentation rédigée par Lingfern et textes originaux hors code, notamment les libellés de l’interface, les consignes et les explications | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Mentionnez les contributeurs et le projet, fournissez un lien vers la licence et indiquez les modifications. Le logiciel contenant une chaîne de caractères est soumis à une licence distincte en tant que code. |
| Code tiers, dictionnaires, extraits, citations, enregistrements, transcriptions, polices, modèles et résultats soumis à des conditions distinctes | Les conditions de chaque source ou composant s’appliquent. Les licences de Lingfern ne les remplacent pas et ne lèvent aucune restriction existante. Aucune nouvelle restriction ne s’applique ici aux œuvres du domaine public. |
| Le nom, le symbole et les icônes dérivées de la marque Lingfern | La [politique de marque](../../../BRAND.md) s’applique séparément. Ces créations ne font pas l’objet d’une autorisation générale sous licence Apache ou CC BY. |

Les traductions d’œuvres de tiers et les textes cités n’appartiennent pas automatiquement à Lingfern. Les restrictions existantes concernant la source, les contributeurs, l'édition et les territoires restent en vigueur. Le simple fait d'inclure un registre de préparation ne signifie pas que la source est approuvée pour une distribution ou une utilisation dans un cours.

## Attribution {#attribution}

Projet : **Lingfern**  
Contributeurs : **Lingfern contributors**\
Lien du projet : **https://lingfern.com**  
Dépôt du code source : **https://github.com/euanylin/lingfern**

Utilisez le lien du projet dans l'attribution. Consultez le [guide sur les données et la confidentialité](../../../README.md#readme-privacy) pour les limites du service.

Pour les logiciels sous licence Apache, conservez les mentions exigées par la licence et le fichier [NOTICE](../../../NOTICE) fourni. Le nom de Lingfern et le lien du projet y figurent à titre informatif. NOTICE n’impose ni badge, ni publicité, ni autorisation préalable. Il n’ajoute aucune restriction à l’usage commercial ni aucune autre condition de licence.

Voici un exemple d’attribution pour la documentation et les textes originaux hors code sous licence CC BY.

> D’après Lingfern, œuvre des contributeurs de Lingfern — <https://lingfern.com> — CC BY 4.0 : <https://creativecommons.org/licenses/by/4.0/>. Modifications : décrivez vos modifications.

Adaptez l’attribution au support et à la licence applicable. La formulation de cet exemple est facultative et n’implique aucune approbation. Elle ne remplace pas la mention due à un auteur tiers.

La mention de copyright « 2026 Lingfern contributors » identifie des contributions contrôlées par le projet. Elle ne revendique aucun droit de propriété sur les œuvres de tiers et ne désigne pas d’entité juridique distincte.

## Contenus de tiers {#third-party-material}

Conservez les crédits d’origine, les fichiers de licence et les avis propres à chaque source avec tout contenu que vous redistribuez. Consultez d’abord les [avis relatifs aux contenus et aux dépendances d’exécution](../../../public/THIRD_PARTY_NOTICES.md) et les [avis relatifs aux dépendances de développement](../../../Dependency_Notices.md), puis ceux qui accompagnent le texte, le dictionnaire ou l’enregistrement concerné.

Le [catalogue des crédits](../../../content/about-credits.json) indique les dépendances directes, les composants intégrés, leurs rôles, les dépôts d’origine et les identifiants des licences. Il alimente la page « À propos » et les avis générés pour les composants. Les [notes sur les modules d’analyse syntaxique](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) renvoient aux sources et aux avis conservés pour les moteurs, les modèles et les environnements d’exécution.

L’[index des dépendances indirectes](../../../content/about-packages.json) répertorie les paquets inclus dans les versions compilées de l’application et du Worker. Un même nom peut apparaître plusieurs fois si différentes copies intégrées ont des avis distincts. Les [avis relatifs aux dépendances installées](../../../public/THIRD_PARTY_NOTICES.md) recensent aussi les paquets installés qui ne font pas partie du code exécuté.

| Composant | Sources et adaptations |
| --- | --- |
| Mise en page des documents Word et commandes de l’éditeur | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) et [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Affichage DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) inclut les composants Graphviz, Expat, zlib et Emscripten. |
| Analyseurs facultatifs pour l’anglais | [Analyse en constituants avec Stanza](../../../public/resources/tree-stanza-v1/README.md), [analyse en dépendances avec Stanza](../../../public/resources/tree-dependency-v1/README.md) et [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Les vecteurs de mots des deux packs Stanza ont leurs propres conditions d’utilisation. |
| Dictionnaires de formation des mots intégrés | [Anglais](../../../public/licenses/english-morphology/README.md), [français](../../../public/licenses/french-morphology/README.md), [italien, espagnol et portugais](../../../public/licenses/romance-morphology/README.md), [allemand, russe, polonais, hongrois et finnois](../../../public/licenses/paradigm-morphology/README.md), [malais et indonésien](../../../public/licenses/malindo-morphology/README.md), [turc](../../../public/licenses/turkish-morphology/README.md) et [13 autres langues](../../../public/licenses/multilingual-morphology/README.md). |
| Validation du schéma JSON dans le navigateur | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), intégré dans le SDK MCP. |

Le [module facultatif AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) comprend la [notice BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), les [conditions Apache-2.0 de BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) et une [description de la conversion](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Il utilise les [fichiers et le modèle UDPipe](../../../public/resources/tree-parser-v1/README.md) installés séparément et peut se rabattre sur [Charniak](../../../public/resources/tree-constituency-v1/README.md). Conservez les conditions de chaque composant. Avant toute diffusion commerciale, examinez séparément le contenu effectivement distribué et la provenance des données d’entraînement. Ces avis ne donnent pas accès aux données du Penn Treebank.

L’éditeur d’arbres de structure utilise le modèle extra-small d’[Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) pour détecter la langue sur l’appareil. Sa [licence Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) est fournie avec l’application. Les fichiers PDF exportés peuvent intégrer Fern Tree Bold, un sous-ensemble renommé de [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Voir les [droits d’auteur et la licence de la police](../../../public/licenses/fern-tree/LICENSE).

L’export des arbres au format LaTeX utilise des sous-ensembles renommés de Noto Sans, Noto Sans CJK SC et Plangothic. [Droits d’auteur des polices et licence SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

L’en-tête du fichier source de l’[algorithme tidy-tree d’origine en Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) indique que le code relève du domaine public. Le [portage en JavaScript utilisé par Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) mentionne la licence MIT. L’[avis MIT d’origine](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) est conservé.

<a id="pending-provenance-checks"></a>

### Origine des règles de choix de la tête d’un syntagme {#phrase-head-rule-provenance}

Lingfern détermine la tête de chaque syntagme à l’aide de ses propres heuristiques, fondées sur les catégories grammaticales et la position des constituants. Les consignes de parenthésage du Penn Treebank II décrivent les étiquettes utilisées. [Implémentation du choix de la tête](../../../src/shared/tree-forms.ts) · [Directives du Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Ces conditions n’autorisent pas la publication des données privées d’apprentissage, des identifiants de connexion ni des justificatifs privés. Le code source public ne donne aucun droit d’accès aux dossiers d’apprentissage ni aux services connectés d’un utilisateur.

## Textes des licences {#licence-texts}

Les textes de référence sont conservés sans modification dans [LICENSE](../../../LICENSE) et [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Leurs conditions et les avis spécifiques applicables font foi. Aucune condition supplémentaire du projet ne les remplace.
