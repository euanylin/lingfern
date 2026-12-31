---
title: "AJ-BERT para análise de constituintes em inglês"
description: "Veja quais recursos o AJ-BERT exige e o que acontece quando falta memória no dispositivo."
---

Com o AJ-BERT e o [UDPipe](../../../public/resources/tree-parser-v1/README.md) instalados em um celular, tablet ou computador compatível, a seleção automática tenta primeiro o AJ-BERT para árvores de constituintes em inglês. O UDPipe fornece as etiquetas gramaticais exibidas. O [Charniak](../../../public/resources/tree-constituency-v1/README.md) é uma alternativa opcional. A troca de analisador preserva a árvore atual. [Escolher o analisador](../../../public/tree-parser/README.md#aj-bert)

## Modelo e fontes {#sources-and-changes}

O processamento usa a CPU local, a tokenização do Treebank e do WordPiece, WebAssembly SIMD e o algoritmo de anexação e justaposição. As 24 camadas contextuais e os vetores de palavras usam índices de 3 bits. As matrizes de tarefa e os vetores de posição usam índices de 4 bits. Os vieses e a normalização de camadas mantêm valores de ponto flutuante.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Código-fonte](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Avisos](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Verificação de arquivos e limitações {#integrity-and-limitations}

O navegador verifica os nove arquivos de parâmetros, que ocupam 148.788.404 bytes em disco. A inferência pode exigir mais memória. Se a verificação falhar ou o dispositivo não executar o modelo, o editor pode recorrer a outro analisador local.

- Modelo original · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Vocabulário · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Parâmetros do pacote · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Mantenha com o pacote o aviso de direitos autorais, as condições e a isenção de responsabilidade. O pacote não inclui dados do Penn Treebank nem frases de avaliação. Os corpora do [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) têm termos próprios.
