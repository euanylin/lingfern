---
title: "AJ-BERT pour les arbres de constituants en anglais"
description: "Consultez la provenance du modèle pour ordinateur, sa conversion, les contrôles et les limites d’utilisation."
---

Ce modèle de bureau s'exécute dans un worker CPU local. Avec le choix automatique, l'éditeur l'essaie en premier pour les arbres de constituants en anglais sur des plateformes prises en charge, lorsque les deux outils AJ-BERT et UDPipe sont disponibles. Le choix d'un autre parser conserve vos ressources installées et les diagrammes existants. [Sélection du parser](../../../public/tree-parser/README.md#aj-bert)

## Sources et modifications {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · point de contrôle](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Code source](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · même licence. Conserver les [droits d'auteur, conditions et déclaration de non-responsabilité](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) et les [informations](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) avec le pack.
- Le [vocabulaire de BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) est inchangé. Le modèle contextuel est intégré dans le checkpoint finement ajusté. Voir la [Licence Apache 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- Lingfern a converti toutes les couches contextuelles 24 et le tableau d'embeddings de mot en indices à 3 bits avec des échelles de lignes. Les matrices de tâche et les embeddings de position utilisent des indices à 4 bits. Les biais et la normalisation des couches conservent des valeurs en point flottant. La conversion omet le pooler inutilisé et l'état de formation. L'ajustement en mode hors ligne utilise uniquement les phrases générées. L'approche de quantification s'appuie sur [GPTQ](https://arxiv.org/abs/2210.17323).
- L'implémentation dans le navigateur utilise [la tokenisation Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) conformément à NLTK, un encodeur WordPiece local, WebAssembly SIMD, des décisions de liaison/greedy et des projections de graphes en mémoire. Elle utilise [le modèle et le runtime UDPipe installés séparément](../../../public/resources/tree-parser-v1/README.md) pour les étiquettes de catégorie grammaticale affichées. Le [Charniak pack](../../../public/resources/tree-constituency-v1/README.md) est optionnel en tant que fallback. Ces packs conservent leurs propres termes.

## Intégrité et limites {#integrity-and-limitations}

Le checkpoint source SHA-256 est `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. Le vocabulaire SHA-256 est `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. Les paramètres empaquetés occupent 148,788,404 octets avec SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Le catalogue en cours de fonctionnement vérifie les fichiers individuellement. Le chargeur versionné consomme neuf fragments depuis le cache installé. Une validation échouée, une plateforme inadaptée ou une erreur de ressource permet un recours local. Une installation réussie ne garantit pas nécessairement une mémoire suffisante pour l'inférence.

Aucun données du Penn Treebank ni des phrases d'évaluation ne sont incluses avec ce modèle. Les conditions relatives aux corpus de [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) s'appliquent indépendamment de la licence du checkpoint. Une fiche de modèle ne peut établir l'historique de tous les accords relatifs aux données d'entraînement.
