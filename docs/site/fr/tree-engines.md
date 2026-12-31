---
title: "Analyseurs syntaxiques locaux pour l’anglais"
description: "Comparez les moteurs pour les constituants, les dépendances et les dérivations CCG, leurs fichiers requis et leur ordre de sélection automatique."
---

Pour les arbres de dépendance en anglais, l’éditeur essaie [le modèle de dépendance Stanza](../../../public/resources/tree-dependency-v1/README.md), puis UDPipe. Conservez UDPipe pour les deux modèles Stanza et pour AJ-BERT. Les dérivations CCG utilisent [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Les règles intégrées fonctionnent sans téléchargement.

## AJ-BERT {#aj-bert}

Pour les arbres de constituants en anglais, la sélection automatique privilégie [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) sur les appareils compatibles si AJ-BERT et UDPipe sont prêts. Sinon, elle essaie [le modèle de constituants Stanza](../../../public/resources/tree-stanza-v1/README.md), puis [Charniak](../../../public/resources/tree-constituency-v1/README.md). Si AJ-BERT a déjà démarré et échoue, l’éditeur saute Stanza pour cette phrase et passe directement à Charniak s’il est installé. Changer d’analyseur conserve l’arbre affiché.

Pour l’inférence locale sur processeur, l’analyseur utilise le [modèle attach-juxtapose de Kaiyu Yang et Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) et l’[encodeur BERT de Google](https://huggingface.co/google-bert/bert-large-uncased). [Mentions relatives au modèle](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licence de l’analyseur](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licence de BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposition et modification des arbres {#tree-layout-and-editing}

Le réordonnancement des nœuds frères et le changement de parent s’inspirent de [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). La mise en page adapte le [portage JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) de Michael Wong, fondé sur l’[algorithme Java du domaine public](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) d’A.J. van der Ploeg. [Licence du portage](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilation d’UDPipe {#building-udpipe}

Le [moteur UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) et la [passerelle Embind](../../../public/tree-parser/binding.cpp) de [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) sont soumis à la [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). Le Worker charge un module ES dont l’évaluation dynamique du code est désactivée.

À la racine du projet, lancez le [script de compilation](../../../scripts/build-udpipe.mjs) en indiquant le chemin des sources décompressées. Il affiche le chemin du dossier temporaire contenant les deux fichiers. Le [modèle avec ses mentions d’attribution](../../../public/resources/tree-parser-v1/README.md) est fourni séparément.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
