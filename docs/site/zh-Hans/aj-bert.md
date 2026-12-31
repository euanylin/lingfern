---
title: "AJ-BERT 英语成分分析模型"
description: "了解 AJ-BERT 需要哪些资源，以及设备内存不足时如何继续分析。"
---

在兼容的手机、平板或电脑上安装 AJ-BERT 和 [UDPipe](../../../public/resources/tree-parser-v1/README.md) 后，自动选择会优先用 AJ-BERT 生成英语成分树。树中显示的词性由 UDPipe 提供。也可以安装 [Charniak](../../../public/resources/tree-constituency-v1/README.md) 作为备用。切换分析器会保留当前的树。 [选择分析器](../../../public/tree-parser/README.md#aj-bert)

## 模型与来源 {#sources-and-changes}

分析在本机 CPU 工作线程中进行，使用 Treebank 和 WordPiece 分词、WebAssembly SIMD 以及附加与并置算法。24 个上下文层和词嵌入使用 3 位索引，任务矩阵和位置嵌入使用 4 位索引，偏置和层归一化参数保留浮点数值。

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [源代码](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [声明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## 文件校验与使用限制 {#integrity-and-limitations}

浏览器会逐一校验 9 个参数文件。参数占用 148,788,404 字节的存储空间，推理时可能需要更多内存。校验失败或设备无法运行模型时，编辑器可改用其他本机分析器。

- 原始模型 · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- 词表 · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- 打包参数 · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

请随包保留版权声明、许可条件和免责声明。包内不含 Penn Treebank 数据或评测例句。[LDC](https://www.ldc.upenn.edu/data-management/using/licensing) 语料库另有使用条款。
