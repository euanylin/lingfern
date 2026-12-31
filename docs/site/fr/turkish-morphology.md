---
title: "Radicaux et suffixes en turc"
description: "Identifiez les classes de radicaux et les alternances phonétiques fournies par TRmorph et Turkish Morphology Lexicon pour reconstruire l’index local."
---

Lingfern construit l’index local du turc à partir de deux ressources lexicales.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) de Çağrı Çöltekin fournit les classes de radicaux et de verbes, les alternances phonétiques exceptionnelles, les expressions temporelles, les pronoms et les noms. [Notice MIT d’origine](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- Le [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) de turkish-nlp-suite fournit les racines des noms, verbes, adjectifs et pronoms, des adverbes en un seul mot, des composés possessifs et des noms propres. [Notice MIT d’origine](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Le compilateur sélectionne les entrées d’un seul mot dans les catégories prises en charge, harmonise la casse selon l’orthographe turque, conserve les accents circonflexes et code les alternances de radical annotées par des indicateurs. Il regroupe les couples lemme-catégorie identiques en conservant leurs sources. L’index des noms propres reconnaît le radical avant une apostrophe et peut confirmer un nom complet répertorié séparément. Lingfern génère et classe localement les suites de suffixes. Une entrée lexicale étaye une lecture sans garantir chaque forme intermédiaire ni chaque interprétation.

## Recompiler hors ligne {#rebuilding-offline}

Conservez les originaux hors de l’application, sous les noms indiqués dans `scripts/morphology-tr-sources.json`. À la racine du dépôt, exécutez `node scripts/morphology-tr.mjs /path/to/files` dans l’environnement Node.js du projet pour recréer le paquet. Ajoutez `--check` pour vérifier les empreintes des sources, les deux notices et le paquet distribué. La compilation habituelle utilise le paquet fourni. Les corpus d’évaluation et les analyseurs externes restent distincts de l’application.
