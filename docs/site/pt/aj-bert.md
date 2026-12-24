---
title: "AJ-BERT para análise de constituintes em inglês"
description: "Saiba quando o navegador dá preferência ao AJ-BERT e consulte a origem do modelo, o processo de conversão, os testes e as limitações da execução local."
---

Este modelo executa em um worker de CPU local. Com seleção automática, o editor tenta primeiro o parser para árvores de constitução em inglês quando ambos o AJ-BERT e o UDPipe estão disponíveis. A escolha de outro parser mantém os recursos instalados e os diagramas existentes. [Seleção de parser](../../../public/tree-parser/README.md#aj-bert)

## Fontes e alterações {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · checkpoint](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Código-fonte](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · mesma licença. Mantenha os [direitos autorais, as condições e a isenção de responsabilidade](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) e os [avisos](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) junto ao pacote.
- O [vocabulário do BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) não foi modificado. O modelo contextual está incorporado no checkpoint finetuned. Veja a [Licença Apache 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- O Lingfern converteu todas as camadas contextuais 24 e a tabela de embeddings de palavra para índices de 3 bits com escalonamento de linhas. As matrizes de tarefas e os embeddings de posição utilizam índices de 4 bits. Os viés e a normalização por camada mantêm valores em ponto flutuante. A conversão omite o pooler não utilizado e o estado de treinamento. A calibração offline utiliza apenas sentenças geradas. A abordagem de quantização se baseia em [GPTQ](https://arxiv.org/abs/2210.17323).
- A implementação no navegador utiliza [tokenização Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) seguindo o NLTK, um codificador local WordPiece, WebAssembly SIMD, decisões greedy de anexação/juxtaposição e projeções de gráficos cacheadas. Utiliza o [modelo e runtime UDPipe instalados separadamente](../../../public/resources/tree-parser-v1/README.md) para as etiquetas de POS exibidas. O [Charniak pack](../../../public/resources/tree-constituency-v1/README.md) é opcional para fallback. Esses pacotes mantêm seus próprios termos.

## Integridade e limitações {#integrity-and-limitations}

O checkpoint de origem SHA-256 é `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. O vocabulário SHA-256 é `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. Os parâmetros compactados são 148,788,404 bytes com SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. O catálogo em tempo de execução verifica arquivos individuais. O carregador versificado consome nove shards do cache instalado. Uma validação falha, plataforma inadequada ou erro de recurso permite um fallback local. Uma instalação bem-sucedida sozinha não assegura memória suficiente para inferência.

Os dados do Penn Treebank ou as frases de avaliação não estão distribuídos com este modelo. Os termos para [corpos do LDC](https://www.ldc.upenn.edu/data-management/using/licensing) aplicam-se independentemente da licença do checkpoint. Um cartão de modelo não pode estabelecer a história de todos os acordos com os dados de treinamento.
