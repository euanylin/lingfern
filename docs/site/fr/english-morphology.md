---
title: "Racines, affixes et flexion en anglais"
description: "Suivez le parcours des familles de mots et le classement des analyses possibles à partir de la catégorie grammaticale et des variations orthographiques."
---

Les analyseurs du [français](../../../public/licenses/french-morphology/README.md), de [l’italien, de l’espagnol et du portugais](../../../public/licenses/romance-morphology/README.md) et de [l’allemand, du russe, du polonais, du hongrois et du finnois](../../../public/licenses/paradigm-morphology/README.md) parcourent le graphe de la même façon. Chaque notice précise les sources, le filtrage, les licences et la méthode de reconstruction.

## Algorithme {#algorithm}

Lingfern adapte le [parcours de Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) d’Avinash Bhojanapalli et fournit la [notice MIT d’origine](../../../public/licenses/english-morphology/Crosstem-MIT.txt). La recherche en largeur suit les liens vers les nœuds parents. La taille de la famille lexicale anglaise influe sur le classement. Chaque chemin conserve la catégorie et l’ordre de rattachement. Plusieurs chemins peuvent aboutir à la même base. Le code TypeScript reconstitue les constituants intermédiaires, les composés et les formes fléchies. Le navigateur fonctionne sans service Python ou Rust.

## Données {#data}

L’index de morphologie anglaise adapté dans `content/morphology-en.json` et la table de recherche du dictionnaire qui en dérive dans `src/shared/dictionary-inflections.json` sont distribués sous licence [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte intégral de la licence](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible hors ligne. Les conditions propres à chaque source restent applicables.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Les [données anglaises](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) de MorphyNet et des contributeurs de Wiktionary sont sous licence [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtre les variations orthographiques, vérifie les changements de catégorie, regroupe les bases admises par affixe et conserve les flexions irrégulières.
- Khuyagbaatar Batsuren et l’[équipe de la tâche commune SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [données d’entraînement au niveau du mot en anglais](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Cette tâche associe les travaux des contributeurs de Wiktionary, UniMorph, MorphyNet et Universal Dependencies. Lingfern extrait les frontières internes des composés et vérifie leurs éléments dans le lexique. D’autres formes soudées s’appuient sur des éléments récurrents et des attestations dans le dictionnaire. La structure des arbres et le classement des analyses sont des adaptations de Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) et Princeton WordNet. Lingfern extrait les catégories grammaticales, les formes fléchies et les relations lexicales pour vérifier et compléter l’index. Voir les [crédits du dictionnaire](../../../public/dictionary/oewn-2025/README.md), la [licence CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) et la [licence de Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproduire la compilation {#reproduction}

Placez les quatre fichiers publics suivants dans un même répertoire local hors de l’arborescence des sources. Le compilateur vérifie leurs empreintes SHA-256 avant utilisation.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

À la racine du projet, exécutez `node scripts/morphology-lexicon.mjs /path/to/files --check` pour comparer l’index compilé octet par octet. Omettez `--check` pour le régénérer. La compilation ordinaire et l’application utilisent l’index fourni dans le dépôt et ne nécessitent pas ces téléchargements.

## Évaluation {#evaluation}

Exécutez `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` pour vérifier la structure des constituants, le rattachement, l’orthographe, la catégorie et le fonctionnement de l’éditeur. Exécutez `node scripts/morphology-benchmark.mjs --index` pour vérifier la reconstruction orthographique et les liens de rattachement des dérivés, composés et formes irrégulières fournis. Ce contrôle inclut les arbres à un seul nœud et ne mesure pas l’exactitude linguistique.

Pour un diagnostic de segmentation distinct, enregistrez les [annotations du jeu de test anglais de SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) hors de l’arborescence des sources et exécutez `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Le compilateur ne lit jamais ce fichier. Le diagnostic vérifie la séquence exacte des étiquettes des feuilles pour les mots formés de lettres ASCII minuscules. Il compte séparément les correspondances avec la première analyse et avec au moins une analyse. Les sources recoupent celles de MorphyNet. Les annotations ne permettent pas d’évaluer l’ordre de rattachement, les catégories grammaticales ni les autres lectures. Une forme irrégulière peut avoir un seul segment de surface et un lemme sous-jacent différent.
