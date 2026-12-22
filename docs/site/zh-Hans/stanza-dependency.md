---
title: "Stanza 英语依存分析器"
description: "查阅英语依存句法模型及其训练数据的来源和许可。"
---

此可选包使用了来自Stanza资源v1.15.0中的[斯坦福NLP的英语检查点](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。[模型仓库](https://huggingface.co/stanfordnlp/stanza-en)则声明了使用Apache-2.0框架。 [Stanza 通知](../../../public/licenses/stanza/LICENSE) · [Apache 2.0 许可](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern 将 EWT 无字符-LM 标注器和图分析器转换为 ONNX，对部分参数进行量化，并在两个会话之间共享一个行量化 CoNLL 2017 英语向量表。独立的 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md) 提供词元边界和词形。本地工人会标注附着，并选择单根依存树，再由编辑器将其与原始句子进行比对验证。无需远程推理。

## 词向量与非商业用途 {#word-vectors-and-noncommercial-use}

菲利普·吉内特，扬·哈希奇，尤哈尼·鲁托拉hti，米兰·斯特拉卡和丹尼尔·泽曼（2017），[CoNLL 2017 共享任务 – 自动标注的原始文本和词嵌入](https://hdl.handle.net/11234/1-1989)，LINDAT/CLARIN。[原始记录](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) 为嵌入向量 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。

英文子集来自 [Stanza的预训练资源](https://stanfordnlp.github.io/stanza/word_vectors.html)。Lingfern将词汇表和100维行作为元数据存储，并以带符号的8位向量形式存储，每行配备相应的缩放因子。调整后的嵌入保持CC BY-NC-SA 4.0许可。保留署名，注明修改内容，仅用于非商业目的，并以相同条款分享衍生作品。可选的 Stanza 成分包也使用了 CoNLL 2017 英语向量。
