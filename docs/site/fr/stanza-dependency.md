---
title: "Ressources Stanza pour les dépendances en anglais"
description: "Retrouvez les sources de l’étiqueteur EWT, de l’analyseur et des vecteurs partagés, le rôle d’UDPipe et les licences des différents composants."
---

Ce module facultatif utilise les [modèles anglais de Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) fournis avec Stanza v1.15.0. Le [dépôt des modèles](https://huggingface.co/stanfordnlp/stanza-en) indique la licence Apache-2.0. Voir la [notice de Stanza](../../../public/licenses/stanza/LICENSE), la [licence Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) et [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern convertit au format ONNX l’étiqueteur EWT et l’analyseur de dépendances à base de graphes, tous deux sans modèle de langue au niveau des caractères. Une partie des paramètres est quantifiée. Les deux modèles partagent une table de vecteurs anglais de CoNLL 2017 quantifiée ligne par ligne. Le [module UDPipe](../../../public/resources/tree-parser-v1/README.md), installé séparément, fournit les limites des unités lexicales et leurs lemmes. Dans le navigateur, un Web Worker évalue les liens possibles et choisit un arbre de dépendances à racine unique. L’éditeur le compare ensuite à la phrase d’origine. L’inférence s’effectue entièrement en local.

## Vecteurs de mots et usage non commercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. La [notice d’origine](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) place les vecteurs sous licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Les vecteurs anglais proviennent des [ressources de préentraînement de Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern conserve le vocabulaire dans les métadonnées et représente chaque vecteur de dimension 100 par des entiers signés sur 8 bits et un facteur d’échelle propre à la ligne. Les vecteurs adaptés restent sous licence CC BY-NC-SA 4.0. Il faut citer les auteurs, signaler les modifications, réserver l’usage à des fins non commerciales et diffuser toute adaptation aux mêmes conditions. Le module facultatif d’analyse en constituants de Stanza utilise aussi les vecteurs anglais de CoNLL 2017.
