---
title: "Modèles Stanza pour les arbres de constituants en anglais"
description: "Comment Stanza regroupe les mots en syntagmes et quel modèle fournit les étiquettes grammaticales."
---

Installez également [UDPipe](../../../public/resources/tree-parser-v1/README.md) pour la segmentation en mots et les étiquettes grammaticales de la Penn Treebank. Stanza regroupe les mots en syntagmes. L’éditeur compare les mots à la phrase d’origine et peut ajouter des traces de mouvement à l’arbre produit par le modèle. Si l’arbre échoue à la validation, l’éditeur essaie l’analyseur disponible suivant ou applique ses règles internes.

Le calcul local sur processeur utilise le modèle PTB3-revised, les deux modèles de caractères 1billion et 250 000 entrées des vecteurs anglais CoNLL. Certains poids ONNX sont des entiers signés sur 8 bits. L’analyse respecte les contraintes de transition de Stanza en parcours infixe.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Vecteurs de mots CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Mentions](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
