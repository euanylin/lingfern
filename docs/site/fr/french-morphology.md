---
title: "Création et évaluation de l’index morphologique français"
description: "Consultez les données françaises de MorphyNet, les filtres appliqués aux entrées et la méthode de reconstruction et d’évaluation de l’index local."
---

## Sources et conditions d’utilisation {#sources-and-terms}

Lingfern distribue l’index français adapté dans `content/morphology-fr.json` sous [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte de la licence](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible hors ligne. Citez les projets sources et les personnes ayant contribué à Wiktionary et à Lingfern. Indiquez les modifications et respectez les clauses de partage dans les mêmes conditions.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [version française v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licence source](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) couvre les paires, catégories, inflections et segmentations dérivées de Wiktionary.
- Khuyagbaatar Batsuren · [task partagé SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [split de formation des mots français](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Cette tâche s'appuie sur Wiktionary, MorphyNet, UniMorph et Universal Dependencies. Lingfern utilise ce découpage pour les frontières des composés, les mots entiers et la preuve de racines récurrentes.
- [Contributeurs de UniMorph, paradigmes en français](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern conserve les cellules manquantes pour les verbes figurant dans le lexique d'inflection.
- Lingfern partage une parcours par largeur des liens parents avec l'analyseur [English analyzer](../../../public/licenses/english-morphology/README.md), adapté à partir de [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) par Avinash Bhojanapalli. La [notice MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) s'applique à cette adaptation.

Lingfern normalise les caractères Unicode, mappe les caractéristiques grammaticales, filtre les entrées en conflit et les analyses opaques, compléte les formes irrégulières, enregistre les modifications orthographiques de surface et regroupe les réécritures autorisées par paradigme. L'analyseur reconstruit les arbres et classe les alternatives sur le dispositif. Les relations inférées et les interprétations ambigües nécessitent une revue. Le niveau de couverture varie selon le lemme, l'orthographe, le registre et l'analyse.

## Reproduire la compilation {#reproduction}

Placez ces quatre fichiers ensemble en dehors du dépôt. Le compilateur vérifie chaque SHA-256 avant utilisation.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

À partir du répertoire du projet, exécutez `node scripts/morphology-french.mjs /path/to/files --check` pour comparer l'index byte par byte. Omettez `--check` pour le régénérer. L'application et les compilations classiques utilisent les données compilées sans s'approcher des sources.

## Évaluation {#evaluation}

Exécutez `node scripts/morphology-french-benchmark.mjs` pour l'ensemble de régression local, ou ajoutez `--index` pour des vérifications de structure et d'orthographe sur l'index intégré. Pour un diagnostic de segmentation séparé, fournissez le chemin vers les [étiquettes françaises de test](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Le compilateur n'y lit jamais. Les étiquettes de segmentation ne couvrent que les séquences de feuilles. Elles partagent des sources sous-jacentes avec l'index et ne évaluent ni l'ordre d'attache ni le choix de lecture.
