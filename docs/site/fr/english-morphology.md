---
title: "Racines, affixes et flexion en anglais"
description: "Suivez le parcours des familles de mots et le classement des analyses possibles à partir de la catégorie grammaticale et des variations orthographiques."
---

Les analyseurs [Français](../../../public/licenses/french-morphology/README.md), [italien, espagnol et portugais](../../../public/licenses/romance-morphology/README.md) et [allemand, russe, polonais, hongrois et finlandais](../../../public/licenses/paradigm-morphology/README.md) utilisent le même parcours de graphe. Chaque notice liée décrit les données, les filtres, les licences et les étapes de reconstruction.

## Algorithme {#algorithm}

Lingfern adapte la [traversée Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) d'Avinash Bhojanapalli. Le [notice MIT originale](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagne l'implémentation. Lingfern conserve la recherche en largeur sur les liens parents et utilise la taille de la famille anglaise comme signal de classement. Il suit l'historique de catégorie et d'attachement de chaque chemin, permet aux chemins concurrents d'atteindre la même base, et reconstruit des constituants, des composés et des inflections intermédiaires en TypeScript. Le navigateur fonctionne sans service Python ni Rust.

## Données {#data}

L'indice de morphologie anglaise adapté dans `content/morphology-en.json` est distribué sous [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). La [licence complète](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible en mode hors ligne. Les matériels source conservent leurs termes respectifs.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utilise [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) de MorphyNet et les contributeurs de Wiktionary, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtre les modifications orthographiques, vérifie les transitions de catégories, regroupe les bases licenciées par affixe et conserve les exceptions inflectionnelles.
- Khuyagbaatar Batsuren · [task partagé SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [données d'entraînement au niveau du mot en anglais](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Cette tâche intègre les travaux des contributeurs de Wiktionary, UniMorph, MorphyNet et Universal Dependencies. Lingfern extrait les limites des composés et vérifie les membres contre le lexique. Des formes composées supplémentaires utilisent des composantes récurrentes et des preuves sémantiques. La structure arborescente et le classement des candidats sont des adaptations Lingfern.
- [Open English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) et Princeton WordNet. Lingfern extrait les classes de mots, les inflections et les relations lexicales afin de valider et compléter l'index. Voir les [credits du dictionnaire](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) et la [licence de Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Reproduire la compilation {#reproduction}

Placez les quatre fichiers publics suivants dans un répertoire local en dehors de l'arbre source. Le compilateur vérifie leurs digests SHA-256 avant utilisation.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

À partir du répertoire du projet, exécutez `node scripts/morphology-lexicon.mjs /path/to/files --check` pour comparer l'index compilé byte par byte. Omettez `--check` pour le régénérer. La compilation normale et l'application utilisent l'index commité. Les deux fonctionnent sans ces téléchargements.

## Évaluation {#evaluation}

Exécutez `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` pour vérifier la structure constituante, les liens d'attache, l'orthographe, la catégorie et le correcteur. Exécutez `node scripts/morphology-benchmark.mjs --index` pour vérifier la reconstruction de l'orthographe et les liens d'attache sur les dérivations, composés et formes irrégulières incluses. Cela inclut les résultats à un nœud seul et ne juge pas l'exactitude linguistique.

Pour un diagnostic de segmentation séparé, enregistrez les [étiquettes de test Lingfern English](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) en dehors de l'arborescence source et exécutez `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Le compilateur n'lit jamais ce fichier. Le diagnostic vérifie des séquences exactes d'étiquettes de feuilles correspondant à des mots en minuscules ASCII. Il rapporte les correspondances de première choix et les correspondances de candidat quelconque séparément. Les sources se chevauchent avec MorphyNet. Les étiquettes ne permettent pas d'évaluer l'ordre d'attachement, les classes lexicales ou les interprétations alternatives. En particulier, une forme irrégulière peut avoir un seul segment superficiel et un lemme sous-jacent différent.
