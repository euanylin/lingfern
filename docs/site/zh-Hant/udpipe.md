---
title: "UDPipe 英語詞性標記與依存分析"
description: "核對本機英語 UD 模型的版本、訓練語料和授權條款，瞭解 UDPipe 在斷詞、詞性標記與依存分析中的作用。"
---

`english.udpipe` 是未經修改的 BNOSAC 英語 UD 2.1 模型 `english-ud-2.1-20180111.udpipe`，來自 [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306)。該模型的專用許可證為 [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt)。 SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

訓練使用了 [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) 註解（CC BY-SA 4.0）和 [fastText Wikipedia 詞向量](https://fasttext.cc/docs/en/pretrained-vectors.html)（CC BY-SA 3.0）。詳情請參見 [原始訓練配置](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)。

附帶的 WebAssembly 可執行檔案是 [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1)，[MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt)。[對應的原始碼和構建資訊](../../../public/tree-parser/README.md)。
