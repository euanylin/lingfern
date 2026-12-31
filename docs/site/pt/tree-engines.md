---
title: "Analisadores sintáticos locais para inglês"
description: "Compare os recursos para análise de constituintes, dependências e derivações CCG. Verifique os arquivos exigidos e a ordem de seleção automática."
---

Para árvores de dependências em inglês, o editor tenta primeiro [o modelo de dependências do Stanza](../../../public/resources/tree-dependency-v1/README.md) e depois UDPipe. Mantenha o UDPipe instalado para os dois modelos Stanza e para o AJ-BERT. As derivações CCG usam [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). As regras integradas funcionam sem baixar modelos.

## AJ-BERT {#aj-bert}

Para árvores de constituintes em inglês, a seleção automática prioriza o [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) em dispositivos compatíveis se o AJ-BERT e o UDPipe estiverem prontos. Caso contrário, tenta o [modelo de constituintes do Stanza](../../../public/resources/tree-stanza-v1/README.md) e depois o [Charniak](../../../public/resources/tree-constituency-v1/README.md). Se o AJ-BERT já tiver iniciado a análise e falhar, o editor ignora o Stanza para essa frase e tenta diretamente o Charniak, se estiver instalado. A troca de analisador preserva a árvore atual.

O analisador usa o [modelo attach-juxtapose de Kaiyu Yang e Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) e o [codificador BERT do Google](https://huggingface.co/google-bert/bert-large-uncased) para inferência local na CPU. [Avisos do modelo](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licença do analisador](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licença do BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposição e edição de árvores {#tree-layout-and-editing}

A reordenação de nós irmãos e a troca do nó pai seguem o exemplo do [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). A disposição dos nós adapta a [implementação em JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) de Michael Wong do [algoritmo em Java de domínio público](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) de A.J. van der Ploeg. [Licença da implementação](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilação do UDPipe {#building-udpipe}

O [mecanismo UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) e a [interface Embind](../../../public/tree-parser/binding.cpp) de [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) são distribuídos sob a [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). O Worker carrega um módulo ES com a avaliação dinâmica de código desativada.

Na raiz do projeto, execute o [script de compilação](../../../scripts/build-udpipe.mjs) passando o caminho do código-fonte descompactado. Ele mostra o caminho do diretório temporário com os dois arquivos. O [modelo com os créditos](../../../public/resources/tree-parser-v1/README.md) é fornecido separadamente.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
