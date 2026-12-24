---
title: "Analyseur Charniak et modèle anglais WSJ"
description: "Retrouvez l’analyseur de première passe de BLLIP, les paramètres fournis, les modifications apportées pour le navigateur et les conditions d’utilisation."
---

Lingfern utilise le parser de première étape Charniak et le modèle anglais WSJ intégré dans la [distribution BLLIP Apache-2.0](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). Les fichiers de modèle situés sous `first-stage/DATA/EN` correspondent exactement à ceux du [port pour navigateur](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). Voir [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) et [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Ce package contient le modèle intégré et omet le reranker ainsi que les modèles publiés séparément.

Le port pour le navigateur est développé par Kevin Kwok. La [modification du binding](../../../public/tree-parser/charniak-binding.cpp) corrige la déréférencement nul de l'exemple précédent et libère les objets d'entrée. Le fichier `model.bin` comprimé avec gzip contient les fichiers de modèle anglais d'origine, organisés selon le layout de préchargement d'Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Notifications en temps réel : [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

Le package facultatif s'exécute dans un Web Worker de même origine. L'éditeur compare les mots originaux à l'arbre du modèle et traduit les étiquettes auxiliaires reconnues en étiquettes de POS selon le style Penn. Les étiquettes auxiliaires ambigües ou le texte mal formé ou modifié sont traités selon les règles. Lorsque les règles détectent des traces de mouvement, l'éditeur conserve cette analyse. Les autres présentations d'arbres suivent des chemins de génération spécifiques.

Avec Emscripten 6.0.1,, décompressez le port pour navigateur lié et définissez `port` sur son chemin absolu. À partir du répertoire racine de Lingfern :

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

Installez `parser.mjs` en tant que `/tree-parser/charniak-v1.js` et placez `parser.wasm` et `model.bin` dans ce répertoire de ressources.
