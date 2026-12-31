---
title: "Dictionnaires morphologiques du malais et de l’indonésien"
description: "Examinez l’intégration de MALINDO Morph et de Wordnet Bahasa et les limites de l’analyse des affixes, des redoublements et des formes ambiguës."
---

Les contributeurs de Lingfern ont adapté le dictionnaire partagé dans `content/morphology-malindo.json` à partir des sources ci-dessous. Les données adaptées sont fournies sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) avec les [termes complets](../../../public/licenses/lingfern/CC-BY-4.0.txt) et la notice de copyright et de permission de Wordnet Bahasa. Conservez ces crédits, identifiez les modifications et incluez les avis applicables lors de la redistribution.

## Sources et modifications {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentation et déclaration de licence · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) de Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond et contributeurs. La [notice MIT d’origine](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) liste tous les titulaires de droits d'auteur. Les champs des lemmes en indonésien et en malais standard fournissent des preuves distinctes de l’appartenance linguistique et des catégories grammaticales. Les définitions sont exclues.
- Lingfern sélectionne les lignes vérifiées de MALINDO (`cc` et `ec`) dans Kamus, Leipzig, Frogstory-David et Melayu-Standard-Lisan. Il filtre les graphies et les analyses non prises en charge, rapproche les formes et les familles des deux lexiques et applique les règles orthographiques et catégorielles. Chaque chemin est vérifié par reconstruction de la forme de surface. Les chemins identiques sont fusionnés puis compressés. L’identifiant de source peut désigner la forme active ou la base d’une forme produite.
- Un radical transitif peut admettre une forme nue et un passif. Certaines terminaisons productives des deux langues sont retenues avec une confiance moindre. Lors de la recherche, la réduplication régulière de noms connus et le rattachement de pronoms ou de particules sont vérifiés par rapport à une base admise. Lingfern détermine les arbres, le classement, la graphie, les préférences linguistiques et les interprétations. L’homographie, la lexicalisation, les usages familiers, les lacunes et les rattachements ambigus peuvent exiger un choix manuel.

## Recompilation hors ligne {#offline-rebuild}

Utilisez la version de Node.js prévue pour le projet. Téléchargez `malindo_dic_2024.tsv`, `wn-data-ind.tab` et `wn-data-zsm.tab` aux adresses indiquées dans `scripts/morphology-malindo-sources.json`. Conservez les trois fichiers dans un même dossier sans modifier leur nom ni leur contenu. À la racine du dépôt, exécutez `node scripts/morphology-malindo.mjs /path/to/files --check` en indiquant ce dossier pour vérifier les empreintes et comparer le résultat aux fichiers du dépôt, octet par octet. Omettez `--check` pour régénérer le module. La compilation et l’analyse se font hors ligne.

Données annotées pour l’évaluation externe facultative · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Ces données sont exclues de la compilation et du dictionnaire distribué.
