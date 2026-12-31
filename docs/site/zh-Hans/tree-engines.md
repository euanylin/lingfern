---
title: "本地英语句法分析器与模型依赖"
description: "按成分树、依存树和 CCG 推导比较可用的分析器，列出各模型所需的资源、自动选择顺序和回退条件。"
---

自动选择时，英语依存树优先使用 [Stanza 依存模型](../../../public/resources/tree-dependency-v1/README.md)，其次是 UDPipe。两种 Stanza 模型和 AJ-BERT 都需要 UDPipe，切换模型时请保留它。CCG 推导使用 [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md)。未下载模型时仍可使用内置规则。

## AJ-BERT {#aj-bert}

自动分析英语成分树时，若设备兼容且 [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) 和 UDPipe 均已就绪，编辑器会首选 AJ-BERT，否则按顺序检查 [Stanza 成分模型](../../../public/resources/tree-stanza-v1/README.md) 和 [Charniak](../../../public/resources/tree-constituency-v1/README.md) 是否可用。若已选用 AJ-BERT 但解析失败，本次会跳过 Stanza，尝试可用的 Charniak，最后回退到内置规则。切换分析器会保留当前树。

分析器使用 [Kaiyu Yang 和 Jia Deng 的 attach-juxtapose 模型](https://github.com/princeton-vl/attach-juxtapose-parser)及 [Google 的 BERT 编码器](https://huggingface.co/google-bert/bert-large-uncased)，在本机 CPU 上推理。[模型声明](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [分析器许可证](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT 许可证](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## 树的布局与编辑 {#tree-layout-and-editing}

调整同级节点顺序和更换父节点的交互参考了 [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0)。树布局采用 Michael Wong 的 [JavaScript 实现](https://github.com/stetrevor/non-layered-tidy-tree-layout)，原算法来自 A.J. van der Ploeg 的[公有领域 Java 实现](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8)。[移植代码许可](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## 构建 UDPipe {#building-udpipe}

[UDPipe 引擎](https://github.com/ufal/udpipe/tree/v1.3.1) 以及取自 [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) 的[Embind 桥接代码](../../../public/tree-parser/binding.cpp)均按 [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt) 授权。工作线程以 ES 模块加载引擎，禁用动态代码求值。

从项目根目录运行[编译脚本](../../../scripts/build-udpipe.mjs)，传入解压后的源码目录。脚本会输出存放两个文件的临时目录路径。[模型和署名信息](../../../public/resources/tree-parser-v1/README.md)单独提供。

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
