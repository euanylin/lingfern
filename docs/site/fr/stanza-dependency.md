---
title: "Analyse des dépendances en anglais avec Stanza"
description: "Vérifiez les sources et les licences du modèle de dépendances en anglais et de ses données d’entraînement."
---

Ce package facultatif utilise les checkpoints anglais de [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) des ressources Stanza v1.15.0. Le [répertoire du modèle](https://huggingface.co/stanfordnlp/stanza-en) indique Apache-2.0. [Stanza notice](../../../public/licenses/stanza/LICENSE) · [Licence Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern convertit le taggeur EWT sans caractère LM et le parser graphique en ONNX, quantifie certains paramètres et partage une table de vecteurs anglaise row-quantisée CoNLL 2017 entre les deux sessions. Le package [UDPipe](../../../public/resources/tree-parser-v1/README.md) fournit des limites de tokens et des lemmes. Un Worker local attribue des annotations et sélectionne un arbre de dépendance à racine unique avant que l'éditeur ne le valide par rapport à la phrase d'origine. Aucune inférence distante n'est requise.

## Vecteurs de mots et usage non commercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka et Daniel Zeman (2017), [CoNLL 2017 Shared Task – Texts non annotés automatiquement et embeddings de mots](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. Le [document d'origine](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) attribue les embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

L'ensemble anglais provient des ressources de préentraînement de [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern stocke le vocabulaire et les lignes de dimension 100 comme métadonnées et des vecteurs binaires signés de 8 bits avec des échelles par ligne. Les embeddings adaptés conservent la licence CC BY-NC-SA 4.0. Conserve l'attribution, indiquez les modifications, utilisez-les uniquement à des fins non commerciales et partagez les adaptations sous les mêmes conditions. Le package de constituants optionnel Stanza utilise également les vecteurs anglais CoNLL 2017.
