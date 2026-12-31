---
title: "Les données du dictionnaire et Open English WordNet"
description: "Retrouvez la source des définitions et des exemples, vérifiez l’archive et découvrez le contenu du dictionnaire hors ligne."
---

L’archive d’origine `english-wordnet-2025-json.zip` figure sous `2025-edition` sur <https://en-word.net/downloads>.
L’empreinte SHA-256 de l’archive d’origine est `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Les entrées JSON sont regroupées par mot-vedette normalisé et par initiale. Pour chaque sens, le dictionnaire conserve son identifiant, sa définition et, s’il existe, le premier exemple en texte brut. Les exemples cités et les relations lexicales sont exclus. Les décomptes figurent dans `manifest.json`. Le texte du dictionnaire relève de la licence CC BY 4.0. Avant de le réutiliser, consultez `LICENSE.md` et le fichier `WNDB_License.txt` fourni avec les données d’origine. Les crédits reviennent à [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) et [Lingfern](https://lingfern.com/). Les définitions simplifiées des cours dans `content/dictionary-course.json` sont propres à Lingfern et ne font pas partie d’Open English WordNet (OEWN).

Le dictionnaire hors ligne comprend les fichiers de mots et de formes ainsi que l’index `headwords.json`. Cet index réunit les entrées d’OEWN, les formes consultables et le vocabulaire des cours, sans doublons ni définitions. L’application intègre un index complémentaire pour les graphies comme `24/7` et `km/h`. Après installation, la recherche et les suggestions fonctionnent hors ligne.
