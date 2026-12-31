---
title: "Création et évaluation de l’index morphologique français"
description: "Consultez les données françaises de MorphyNet, les filtres appliqués aux entrées et la méthode de reconstruction et d’évaluation de l’index local."
---

## Sources et conditions d’utilisation {#sources-and-terms}

Lingfern distribue l’index adapté du français dans `content/morphology-fr.json` sous licence [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Le [texte intégral de la licence](../../../public/ipa/CC-BY-SA-3.0.txt) est disponible hors ligne. Citez les projets sources et les personnes qui contribuent au Wiktionnaire et à Lingfern. Indiquez les modifications et respectez les clauses de partage dans les mêmes conditions applicables aux adaptations de ces données.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [données françaises](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licence de la source](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) couvre les paires de mots, les catégories, les flexions et les segmentations issues de Wiktionary.
- Khuyagbaatar Batsuren, [équipe de la tâche partagée SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [données d’entraînement pour la segmentation des mots français](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). La tâche s’appuie sur Wiktionary, MorphyNet, UniMorph et Universal Dependencies. Lingfern repère les limites entre les éléments des mots composés, les mots entiers et les radicaux récurrents.
- [Paradigmes du français fournis par les contributeurs d’UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern ne complète les conjugaisons lacunaires que pour les verbes déjà répertoriés dans le lexique flexionnel.
- L’analyse du français partage avec [l’analyseur de l’anglais](../../../public/licenses/english-morphology/README.md) un parcours en largeur des liens vers les nœuds parents. Cette adaptation de [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) d’Avinash Bhojanapalli relève de la [licence MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normalise les chaînes Unicode, met en correspondance les traits grammaticaux et écarte les entrées contradictoires ou les analyses opaques. Il complète les formes irrégulières, relève les changements de graphie et regroupe les réécritures admises par paradigme. L’analyseur reconstruit les arbres et classe les possibilités sur l’appareil. Les relations déduites et les lectures ambiguës sont à vérifier. La couverture varie selon le lemme, la graphie, le registre et l’analyse.

## Reproduire la compilation {#reproduction}

Placez ces quatre fichiers ensemble en dehors du dépôt. Le compilateur vérifie chaque SHA-256 avant utilisation.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

À partir du répertoire du projet, exécutez `node scripts/morphology-french.mjs /path/to/files --check` pour comparer l’index octet par octet. Omettez `--check` pour le régénérer. L’application et les compilations ordinaires utilisent les données compilées sans accéder aux sources.

## Évaluation {#evaluation}

Exécutez `node scripts/morphology-french-benchmark.mjs` pour lancer les tests de régression locaux ou ajoutez `--index` pour vérifier la structure et l’orthographe dans tout l’index fourni. Pour tester la segmentation séparément, indiquez le chemin du fichier d’origine des [annotations du jeu de test français](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Le compilateur ne lit jamais ce fichier. Les annotations de segmentation ne portent que sur les séquences de feuilles. Elles ont des sources communes avec l’index et n’évaluent ni l’ordre de rattachement ni le choix de la lecture.
