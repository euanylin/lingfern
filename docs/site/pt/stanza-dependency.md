---
title: "Análise de dependências do inglês com Stanza"
description: "Verifique as fontes e licenças do modelo de dependências para inglês e dos respetivos dados de treino."
---

Este pacote opcional utiliza os [pontos de verificação de inglês do Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models), extraídos dos recursos da versão v1.15.0 do Stanza. O [repositorio do modelo](https://huggingface.co/stanfordnlp/stanza-en) declara que utiliza o Apache-2.0. [Notificação do Stanza](../../../public/licenses/stanza/LICENSE) · [Licença Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

O Lingfern converte o tagger e o analisador de grafos do EWT com tag de sem caractere LM para ONNX, quantiza parâmetros selecionados e compartilha uma tabela vetorial de inglês row-quantizada CoNLL 2017 entre as duas sessões. O pacote separado [UDPipe](../../../public/resources/tree-parser-v1/README.md) fornece limites de token e lemas. Um Worker local scoreia anexos e escolhe uma árvore de dependência com único nó raiz antes do editor validá-la contra a frase original. Nenhum inferência remota é necessário.

## Vetores de palavras e uso não comercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka e Daniel Zeman (2017), [CoNLL 2017 Shared Task – Textos Brutos Automaticamente Anotados e Embeddings de Palavras](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. O [registo original](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) atribui os embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

O subconjunto em inglês provém dos recursos de pré-treinamento do [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). O Lingfern armazena o vocabulário e as linhas 100-dimensionais como metadados e vetores com bits assinados 8 com escalas por linha. Os embeddings adaptados mantêm a licença CC BY-NC-SA 4.0. Preserve atribuição, indique modificações, use-as apenas para fins não comerciais e compartilhe adaptações sob as mesmas condições. O pacote de constitução opcional Stanza também utiliza os vetores de inglês CoNLL 2017.
