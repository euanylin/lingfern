---
title: "Recursos do Stanza para dependências em inglês"
description: "Consulte as fontes do etiquetador EWT, do analisador e dos vetores compartilhados, a função do UDPipe e as licenças de cada componente."
---

Este pacote opcional usa os [modelos de inglês do Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) incluídos nos recursos do Stanza v1.15.0. O [repositório dos modelos](https://huggingface.co/stanfordnlp/stanza-en) indica a licença Apache-2.0. Consulte o [aviso do Stanza](../../../public/licenses/stanza/LICENSE), a [licença Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) e o [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

O Lingfern converte para ONNX o etiquetador do EWT e o analisador de dependências baseado em grafos, ambos sem modelo de linguagem em nível de caractere. Alguns parâmetros são quantizados. Os dois modelos compartilham uma tabela de vetores de palavras em inglês do CoNLL 2017, quantizada por linha. O [pacote UDPipe](../../../public/resources/tree-parser-v1/README.md), instalado à parte, fornece os limites dos tokens e os lemas. Um Web Worker avalia as possíveis relações de dependência no navegador e seleciona uma árvore com uma única raiz. O editor compara a árvore com a frase original. Não é necessário usar inferência remota.

## Vetores de palavras e uso não comercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. Segundo o [registro original](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989), os vetores estão sob a licença [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Os vetores de inglês vêm dos [recursos de pré-treinamento do Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). O Lingfern armazena o vocabulário como metadados e cada vetor de 100 dimensões como números inteiros de 8 bits com sinal, com um fator de escala por linha. Os vetores adaptados mantêm a licença CC BY-NC-SA 4.0. É preciso dar crédito aos autores, indicar as alterações, limitar o uso a fins não comerciais e compartilhar adaptações sob as mesmas condições. O pacote opcional de análise de constituintes do Stanza também usa os vetores de inglês do CoNLL 2017.
