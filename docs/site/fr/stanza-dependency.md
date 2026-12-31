---
title: "Ressources Stanza pour les dépendances en anglais"
description: "Comment Stanza détermine le gouverneur de chaque mot et quelles conditions régissent les vecteurs de mots."
---

La sélection automatique essaie d’abord Stanza pour les arbres de dépendances en anglais. [UDPipe](../../../public/resources/tree-parser-v1/README.md) fournit les limites des mots et les lemmes. L’étiqueteur EWT et l’analyseur de graphes évaluent les rattachements possibles sur l’appareil. L’éditeur compare l’arbre à racine unique à la phrase d’origine.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Mentions](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Vecteurs de mots et usage non commercial {#word-vectors-and-noncommercial-use}

Les deux analyseurs Stanza utilisent les vecteurs anglais CoNLL. Chaque ligne de 100 dimensions a des valeurs signées sur 8 bits et sa propre échelle. Les vecteurs adaptés restent sous licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Citez la source, indiquez les modifications, réservez l’usage aux fins non commerciales et partagez les adaptations aux mêmes conditions.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
