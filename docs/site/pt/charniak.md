---
title: "Analisador Charniak e modelo WSJ de inglês"
description: "Identifique o analisador de primeira etapa do BLLIP, os parâmetros incluídos, as adaptações para o navegador e os termos de uso."
---

O Lingfern utiliza o parser de primeira etapa Charniak e o modelo em inglês WSJ incluído na distribuição [Apache-2.0 BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). Os arquivos do modelo em `first-stage/DATA/EN` correspondem exatamente aos presentes no [porta de navegador](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). Veja [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) e [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Este pacote contém o modelo embutido e omite o reranker e os modelos publicados separadamente.

A versão para navegador foi desenvolvida por Kevin Kwok. O [binding modificado](../../../public/tree-parser/charniak-binding.cpp) corrige a referência nula do exemplo antigo e libera os objetos de entrada. O arquivo comprimido com gzip `model.bin` contém os arquivos do modelo em inglês na estrutura de pré-carregamento do Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Notificações em tempo de execução: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

O pacote opcional executa em um Web Worker de mesma origem. O editor compara as palavras originais com a árvore do modelo e traduz as etiquetas auxiliares reconhecidas para rótulos de POS no estilo Penn. Etiquetas auxiliares ambíguas ou texto malformado ou alterado são tratados pelas regras. Quando as regras detectam traços de movimento, o editor mantém essa análise. Outras apresentações de árvores têm suas próprias rotinas de geração.

Com Emscripten 6.0.1, desempacote a versão para navegador ligada e defina `port` com o caminho absoluto. A partir da raiz do Lingfern:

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

Instale o `parser.mjs` como `/tree-parser/charniak-v1.js` e coloque `parser.wasm` e `model.bin` nesse diretório de recursos.
