---
title: "AJ-BERT pour l’analyse en constituants de l’anglais"
description: "Ressources nécessaires à AJ-BERT et solutions en cas de mémoire insuffisante."
---

Sur les téléphones, tablettes et ordinateurs compatibles équipés d’AJ-BERT et d’[UDPipe](../../../public/resources/tree-parser-v1/README.md), la sélection automatique essaie d’abord AJ-BERT pour les arbres de constituants en anglais. UDPipe fournit les étiquettes grammaticales affichées. [Charniak](../../../public/resources/tree-constituency-v1/README.md) peut servir de solution de repli. Changer d’analyseur préserve l’arbre en cours. [Choisir un analyseur](../../../public/tree-parser/README.md#aj-bert)

## Modèle et sources {#sources-and-changes}

Un processus local utilise le processeur de l’appareil, la segmentation Treebank et WordPiece, WebAssembly SIMD et l’algorithme d’attachement et de juxtaposition. Les 24 couches contextuelles et les plongements lexicaux utilisent des indices sur 3 bits. Les matrices de tâche et les plongements de position utilisent 4 bits. Les biais et la normalisation des couches restent en virgule flottante.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Code source](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Mentions](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Vérification des fichiers et limites {#integrity-and-limitations}

Le navigateur vérifie les neuf fichiers de paramètres, qui occupent 148 788 404 octets sur disque. L’inférence peut demander plus de mémoire vive. Si la vérification échoue ou que l’appareil ne peut pas exécuter le modèle, l’éditeur peut utiliser un autre analyseur local.

- Point de contrôle initial · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Vocabulaire · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Paramètres du paquet · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Conservez la mention de droit d’auteur, les conditions et la clause de non-responsabilité avec le paquet. Celui-ci ne contient ni données de la Penn Treebank ni phrases d’évaluation. Les corpus du [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) ont leurs propres conditions.
