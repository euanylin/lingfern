---
title: "Analisadores sintáticos locais para inglês"
description: "Compare os recursos para análise de constituintes, dependências e derivações CCG. Verifique os arquivos exigidos e a ordem de seleção automática."
---

O editor de dependência em inglês pode utilizar UDPipe sozinho ou em conjunto com o [pacote de dependência do Stanza](../../../public/resources/tree-dependency-v1/README.md). O [pacote de constitução do Stanza](../../../public/resources/tree-stanza-v1/README.md) e o analisador AJ-BERT também utilizam UDPipe. Mantenha o pacote compartilhado instalado ao alternar entre eles. As regras integradas permanecem disponíveis sem a necessidade de downloads do modelo.

## AJ-BERT {#aj-bert}

Em dispositivos compatíveis, a seleção automática concede prioridade total à instalação AJ-BERT completa para árvores de constitução em inglês. Para usar outro analisador, selecione-o no editor. Alterar esta configuração mantém sua árvore existente. As instruções de instalação anteriores no [registro original do pacote](../../../public/resources/tree-aj-bert-v1/README.md) descrevem a seleção manual utilizada quando o pacote foi preparado.

O analisador adapta o [modelo attach-juxtapose de Kaiyu Yang e Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) e o [codificador BERT do Google](https://huggingface.co/google-bert/bert-large-uncased) para inferência local na CPU. [Notas da conversão](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licença do analisador](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licença do BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposição e edição de árvores {#tree-layout-and-editing}

O editor de árvores segue [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) para reordenação de nós irmãos e mudança do pai de um nó. A disposição é adaptada do [JavaScript port](https://github.com/stetrevor/non-layered-tidy-tree-layout) de A.J. van der Ploeg, [algoritmo em domínio público em Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Licença para port](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilação do UDPipe {#building-udpipe}

UDPipe 1.3.1 e o bridge Embind são distribuídos sob a [Licença Pública Mozilla 2.0](../../../public/tree-parser/LICENSE-engine.txt). Obtenha a fonte completa do motor em [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). A ligação incluída é idêntica à [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). O Lingfern compila um módulo ES para um Worker dedicado e desativa a avaliação dinâmica do JavaScript.

Usando o Emscripten 6.0.1, em um diretório contendo a fonte extraída `udpipe-1.3.1` e [binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Instale os dois saídos como `tree-parser/udpipe-v1.js` e `resources/tree-parser-v1/udpipe.wasm`. O [modelo e sua atribuição](../../../public/resources/tree-parser-v1/README.md) são distribuídos separadamente.
