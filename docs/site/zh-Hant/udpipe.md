---
title: "UDPipe 英語詞性標記與依存分析"
description: "核對本機英語模型、依賴它的分析器，以及模型與執行環境各自的授權。"
---

UDPipe 可以斷詞、還原詞元、標記詞性，也可以獨立產生英語依存樹。使用 AJ-BERT 或任一種 Stanza 分析器時，請保留 UDPipe。

`english.udpipe` 是 BNOSAC 提供的原始英語模型。模型與 WebAssembly 引擎各有授權條款。下方驗證值對應模型檔案。

- [BNOSAC](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) · [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) · [train.R](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)
- [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) · [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)
- [UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) · [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt) · [選擇分析器](../../../public/tree-parser/README.md)

SHA-256 `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`
