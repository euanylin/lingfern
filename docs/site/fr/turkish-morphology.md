---
title: "Radicaux et suffixes en turc"
description: "Identifiez les classes de radicaux et les alternances phonétiques fournies par TRmorph et Turkish Morphology Lexicon pour reconstruire l’index local."
---

Lingfern construit l'index turc local à partir de deux ressources lexicales.

- [TRmorph à fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) par Çağrı Çöltekin fournit des classes de racines, des alternances sonores exceptionnelles, des classes de verbes, des expressions temporelles, des pronoms et des noms. [Avis MIT original](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Dictionnaire de morphologie turc à 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) par turkish-nlp-suite fournit des racines de nom, verbe, adjectif et pronom, des entrées de participe à un mot, des composés possessifs et des noms propres. [Avis MIT original](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Le compilateur sélectionne des entrées à une seule mot du type lexical supporté, normalise la casse selon l'orthographe turque, conserve les circonflexes et transforme les alternances de racine annotées en indicateurs. Il fusionne les paires de lemme et de catégorie identiques et conserve la source de chaque entrée. Le nom d'index attribue un stem de nom propre avant un apostrophe. Il peut également confirmer un nom entier listé de manière indépendante. Lingfern génère et classe localement des chaînes de suffixes. Une entrée dans un dictionnaire permet une analyse lexique et ne certifie pas chaque interprétation ou intermédiaire généré.

## Recompiler hors ligne {#rebuilding-offline}

Récupérez les fichiers listés dans `scripts/morphology-tr-sources.json` en utilisant leurs noms exacts. Conservez les originaux en dehors de l'application. À partir du répertoire racine avec Node 24,, exécutez `node scripts/morphology-tr.mjs /path/to/files` pour reconstruire ou ajouter `--check` afin de vérifier les hachages sources, les deux avis et le paquet fourni. Les builds ordinaires utilisent le paquet intégré. Les corpus d'évaluation et les analyteurs externes sont séparés de l'application.
