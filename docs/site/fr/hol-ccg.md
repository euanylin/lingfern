---
title: "Dérivations en anglais avec Hol-CCG"
description: "Vérifier les catégories et les combinaisons dans une dérivation CCG en anglais et consulter les sources du modèle."
---

Hol-CCG propose localement des catégories et une dérivation pour une phrase en anglais. Vérifiez la catégorie de chaque mot et la combinaison des groupes voisins avant de reprendre le résultat.

L’analyseur utilise RoBERTa, des classifieurs de segments et de catégories, la corrélation circulaire et la recherche CKY. Les grandes matrices de l’encodeur ont des valeurs signées sur 8 bits avec une échelle par canal. Le paquet ne contient ni phrases de CCGbank, ni code de Boxer, ni moteur ou ressources non commerciales de C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Code source](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Mentions](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
