---
title: "Recursos do Stanza para dependências em inglês"
description: "Veja como o Stanza identifica o núcleo de cada dependência e consulte os termos de uso dos vetores."
---

A seleção automática tenta primeiro o Stanza para árvores de dependências em inglês. O [UDPipe](../../../public/resources/tree-parser-v1/README.md) fornece os limites das palavras e os lemas. O etiquetador EWT e o analisador de grafos avaliam as possíveis ligações no dispositivo. O editor compara a árvore de raiz única com a frase original.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Avisos](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Vetores de palavras e uso não comercial {#word-vectors-and-noncommercial-use}

Os dois analisadores Stanza usam os vetores de inglês do CoNLL. Cada linha de 100 dimensões usa valores de 8 bits com sinal e uma escala própria. Os vetores adaptados mantêm a licença [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Dê crédito à fonte, indique as alterações, limite o uso a fins não comerciais e compartilhe adaptações nos mesmos termos.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
