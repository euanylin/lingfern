---
title: "Données du dictionnaire et Open English WordNet"
description: "Suivez le traitement des définitions et des exemples de l’édition 2025 d’Open English WordNet pour la recherche hors ligne et retrouvez les mentions d’attribution."
---

Source : <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
SHA-256 de l'archive originale : `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Ceci est une adaptation pour Lingfern : les entrées JSON sont regroupées par mot principal normalisé et premier caractère ; les identifiants de sens, les définitions et les premiers exemples texte sont conservés ; les exemples entre guillemets sont omis. Les relations lexicales sont omises. Voir `manifest.json` pour les comptages. Le texte du dictionnaire est soumis à la licence CC BY 4.0 ; lisez `LICENSE.md` et la version héritée `WNDB_License.txt` avant sa réutilisation. Attribution : [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) et [Lingfern](https://lingfern.com/). Les définitions simples spécifiques au cours dans `content/dictionary-course.json` sont des brouillons de développement de Lingfern, rédigés de manière indépendante et ne font pas partie de OEWN.

Ces fichiers sont servis depuis l'origine Lingfern. `headwords.json` est un index de suggestions de recherche déduplicé généré à partir des racines des mots, des formes requises et des termes des cours Lingfern ; il ne contient pas de définitions. Le package de dictionnaire en mode hors ligne est composé de cet index, des conteneurs de mots et du fichier des formes, afin que la recherche et les suggestions fonctionnent sans service de dictionnaire en temps réel.
