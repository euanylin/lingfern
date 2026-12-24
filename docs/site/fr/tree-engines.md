---
title: "Analyseurs syntaxiques locaux pour l’anglais"
description: "Comparez les moteurs pour les constituants, les dépendances et les dérivations CCG, leurs fichiers requis et leur ordre de sélection automatique."
---

L'éditeur de dépendance en anglais peut utiliser UDPipe seul ou en combinant avec le [package de dépendance Stanza](../../../public/resources/tree-dependency-v1/README.md). Le [package de constituants Stanza](../../../public/resources/tree-stanza-v1/README.md) ainsi que le parser AJ-BERT utilisent également UDPipe. Gardez l'installation du package partagé activée lors du passage d'un outil à l'autre. Les règles intégrées restent disponibles sans téléchargement de modèle.

## AJ-BERT {#aj-bert}

Sur les appareils compatibles, le choix automatique accorde la priorité à l'installation complète de AJ-BERT pour les arbres de constituants en anglais. Pour utiliser un autre analyseur, sélectionnez-le dans l'éditeur. Le changement de ce paramètre conserve votre arbre existant. Les instructions d'installation précédentes dans le [répertoire d'origine](../../../public/resources/tree-aj-bert-v1/README.md) décrivent le choix manuel utilisé lors de la préparation du pack.

Le parser utilise le modèle de Kaiyu Yang et Jia Deng pour l’attachement et l’ajustement des éléments graphiques ([Kaiyu Yang and Jia Deng’s attach-juxtapose model](https://github.com/princeton-vl/attach-juxtapose-parser)), ainsi que l’encodage BERT de Google ([BERT encoder](https://huggingface.co/google-bert/bert-large-uncased)). [Notes de conversion](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licence du parser](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licence BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposition et modification des arbres {#tree-layout-and-editing}

Pour réordonner les nœuds frères ou changer le parent d’un nœud, l’éditeur s’inspire de [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). La mise en page adapte le [portage JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) par Michael Wong de l’[algorithme Java du domaine public](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) d’A.J. van der Ploeg. [Licence du portage](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilation d’UDPipe {#building-udpipe}

UDPipe 1.3.1 et le pont Embind sont distribués sous la [Licence publique de Mozilla 2.0](../../../public/tree-parser/LICENSE-engine.txt). Obtenez la source complète du moteur depuis [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). La liaison incluse est identique à [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern génère un module ES pour un Worker dédié et désactive l'évaluation dynamique du JavaScript.

Utilisation d'Emscripten 6.0.1, dans un répertoire contenant la source `udpipe-1.3.1` extraite et [binding.cpp](../../../public/tree-parser/binding.cpp) :

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Installez les deux sorties sous forme de `tree-parser/udpipe-v1.js` et `resources/tree-parser-v1/udpipe.wasm`. Le [modèle et son attribution](../../../public/resources/tree-parser-v1/README.md) sont distribués séparément.
