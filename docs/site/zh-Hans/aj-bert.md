---
title: "AJ-BERT 英语成分分析模型"
description: "说明浏览器在什么条件下优先使用 AJ-BERT 生成成分树，以及模型来源、转换方式、本机验证和使用限制。"
---

AJ-BERT 在本机的 CPU 工作线程中运行。兼容的手机、平板和电脑安装好 AJ-BERT 和 UDPipe 后，自动选择会优先使用 AJ-BERT 解析英语成分树。选择另一个分析器将保留您已安装的资源和现有图示。[分析器选择](../../../public/tree-parser/README.md#aj-bert)

## 来源与改动 {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · 模型检查点](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [源代码](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · 同一许可证. 保留 [版权、条件和免责声明](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) 和 [通知](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) 与包一起。
- [BERT-large-uncased词汇表](https://huggingface.co/google-bert/bert-large-uncased) 保持不变。上下文模型包含在微调检查点中。详见 [Apache许可证2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)。
- Lingfern 将所有 24 上下文层和词嵌入表转换为 3 位索引并带有行缩放。任务矩阵和位置嵌入使用 4 位索引。偏置和层归一化保留浮点值。转换省略了未使用的池化层和训练状态。离线校准仅使用生成的句子。量化方法参考了 [GPTQ](https://arxiv.org/abs/2210.17323)。
- 浏览器实现采用遵循NLTK的[树库分词](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)，本地WordPiece编码器，WebAssembly SIMD，贪心附着/并置决策以及缓存的图投影。它使用[单独安装的UDPipe模型和运行时](../../../public/resources/tree-parser-v1/README.md)来显示词性标注。 [Charniak 包](../../../public/resources/tree-constituency-v1/README.md) 作为备用选项是可选的。这些包会保留自己的术语。

## 完整性与局限 {#integrity-and-limitations}

源检查点 SHA-256 为 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`。词汇表 SHA-256 为 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`。打包参数为 148,788,404 字节，SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`。运行时目录会验证单个文件。版本化加载器从已安装的缓存中消耗九个分片。验证失败、不兼容的平台或资源错误将允许本地回退。仅成功安装并不能保证有足够的内存用于推理。

此模型不包含普特树银行（Penn Treebank）数据或评估句子。[LDC语料库](https://www.ldc.upenn.edu/data-management/using/licensing)中的术语适用范围独立于检查点许可。模型卡片无法确立所有训练数据协议的历史记录。
