---
title: "UDPipe 英语词性标注与依存分析"
description: "核对本地英语 UD 模型的版本、训练语料和使用许可，了解 UDPipe 在分词、词性标注与依存分析中的作用。"
---

`english.udpipe` 是未经修改的 BNOSAC 英语 UD 2.1 模型 `english-ud-2.1-20180111.udpipe`，来自 [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306)。该模型的专用许可证为 [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt)。 SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

训练使用了 [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) 注解（CC BY-SA 4.0）和 [fastText Wikipedia 词向量](https://fasttext.cc/docs/en/pretrained-vectors.html)（CC BY-SA 3.0）。详情请参见 [原始训练配置](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)。

附带的 WebAssembly 可执行文件是 [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1)，[MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt)。[对应的源代码和构建信息](../../../public/tree-parser/README.md)。
