---
title: "UDPipe 英语词性标注与依存分析"
description: "核对本机英语模型、依赖它的分析器，以及模型和运行时各自的许可。"
---

UDPipe 可以分词、还原词元、标注词性，也可以独立生成英语依存树。使用 AJ-BERT 或任一种 Stanza 分析器时，请保留 UDPipe。

`english.udpipe` 是 BNOSAC 提供的原始英语模型。模型与 WebAssembly 引擎分别适用各自的许可。下方校验值对应模型文件。

- [BNOSAC](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) · [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) · [train.R](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)
- [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) · [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)
- [UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) · [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt) · [选择分析器](../../../public/tree-parser/README.md)

SHA-256 `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`
