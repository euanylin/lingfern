---
title: "Morphologie du malais et de l’indonésien"
description: "Examinez les données communes au malais et à l’indonésien et les limites propres à chaque langue."
---

Les contributeurs de Lingfern ont adapté le dictionnaire partagé dans `content/morphology-malindo.json` à partir des sources ci-dessous. Les données adaptées sont fournies sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) avec les [termes complets](../../../public/licenses/lingfern/CC-BY-4.0.txt) et la notice de copyright et de permission de Wordnet Bahasa. Conserve ces crédits, identifiez les modifications et incluez les avis applicables lors de la redistribution.

## Sources et modifications {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentation et déclaration de licence · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) de Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond et contributeurs. La [notification MIT originale](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) liste tous les titulaires de droits d'auteur. Les champs des lemmes en indonésien et en malais standard fournissent des preuves distinctes de la appartenance linguistique et des catégories grammaticales. Les définitions sont exclues.
- Lingfern sélectionne les lignes vérifiées MALINDO (`cc` et `ec`) provenant de Kamus, Leipzig, Frogstory-David et Melayu-Standard-Lisan. Il filtre l'orthographe et les analyses non prises en charge, compare les formes et les familles aux deux lexiques, applique des règles de grammaire et de catégorisation, vérifie chaque chemin en le reconstruisant à la surface, fusionne les chemins identiques et comprime le résultat. Les identifiants de source identifient les preuves associées à un chemin. Un ID peut faire référence à la forme active ou à l'hôte sous-jacent d'une forme générée.
- Un verbe transitif peut autoriser une forme nue et une forme passive. Certains suffixes productifs sont conservés avec un niveau de confiance réduit entre les deux langues. Des répétitions régulières de noms connus et de pronoms ou de particules attachés sont vérifiées contre un hôte autorisé au moment de la requête. Lingfern fournit les arbres résultants, l'ordre, les modifications d'orthographe, les préférences linguistiques et les interprétations. Des formes orthographiques superposées, des formes lexicales, des formulations colloquiales, des dictionnaires incomplets et des attaches incertaines peuvent nécessiter un choix manuel.

## Recompilation hors ligne {#offline-rebuild}

Utilisez la version Node du projet. Enregistrez les octets exacts de `malindo_dic_2024.tsv`, `wn-data-ind.tab` et `wn-data-zsm.tab` depuis les URLs verrouillées dans `scripts/morphology-malindo-sources.json` sous ces noms de fichiers. Exécutez `node scripts/morphology-malindo.mjs /path/to/files --check` au niveau du répertoire racine pour vérifier les hachages et reproduire les octets enregistrés. Omettez `--check` pour régénérer le paquet. Aucil réseau n'est utilisé pendant la compilation ou l'analyse.

Données annotées pour l’évaluation externe facultative · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Ces données sont exclues de la compilation et du dictionnaire distribué.
