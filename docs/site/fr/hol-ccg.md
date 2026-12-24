---
title: "Dérivations en anglais avec Hol-CCG"
description: "Consultez les sources de l’encodeur RoBERTa et des classifieurs de catégories utilisés pour les dérivations CCG, ainsi que les crédits de la version web."
---

Point de contrôle du moteur facultatif du navigateur · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Code source · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Licence](../../../public/licenses/hol-ccg/LICENSE).

Lingfern exporte l'encodeur et les classificateurs de type segment/ catégorie vers ONNX et utilise un stockage en bits signés par canal 8 pour les grands matrices d'encodeur. La version pour navigateur implémente la corrélation circulaire et CKY avec les statistiques de catégorie et de grammaire extraites par le checkpoint. Le package ne contient pas de phrases CCGbank, de code Boxer, de moteur de grammaire C&C ou de ressources C&C non commerciales. Toutes les catégories et dérivations générées sont des propositions à examiner.

Le découpage en mots adapte le segmenteur Treebank de NLTK (Copyright 2001–2026 NLTK Project, Edward Loper, Michael Heilman et Tom Aarsen). [Licence Apache-2.0 de NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). La segmentation de RoBERTa en sous-mots utilise [Tokenizers.js](https://github.com/huggingface/tokenizers.js) de Hugging Face, [licence Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). L'inférence CPU en WebAssembly utilise [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [licence MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) et [les avis relatifs à des composants tiers](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
