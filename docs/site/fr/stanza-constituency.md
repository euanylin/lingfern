---
title: "Analyse en constituants de l’anglais avec Stanza"
description: "Découvrez le modèle d’analyse en constituants et les fichiers nécessaires à son exécution locale."
---

L'engine de navigateur facultatif utilise le checkpoint de modèle English PTB3-revised de Stanford NLP, composé de deux modèles de 1 milliard de caractères, ainsi que les vecteurs de mots du checkpoint ConLL17 limités à 250,000 entrées configurées. Le [répertoire de modèles de Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) indique Apache-2.0. [Licence Stanza](../../../public/licenses/stanza/LICENSE).

Le port Lingfern convertit les opérations neuronales en ONNX et quantifie certains poids vers une sauvegarde à 8 bits signés. Le navigateur conserve les contraintes de transition gloutonne dans l'ordre de Stanza. Le package UDPipe installé de manière séparée fournit les mots et les étiquettes de grammaire POS de Penn Treebank. Le parser ne génère ni des liens de mouvement ni des traces. L'éditeur vérifie la préservation des mots et conserve l'arbre de règles existant lorsqu'il contient des mouvements.

Le modèle s'exécute localement avec la version WebAssembly du CPU de [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [Licence MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) et [mentions relatives aux tiers](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
